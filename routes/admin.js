const express = require('express');
const Request = require('../models/Request');
const C = require('../models/constants');
const { requireAdmin } = require('../middleware/auth');
const { updateRequestSchema, validate } = require('./validation');
const { openPhoto, deletePhotos } = require('../services/photos');
const mailer = require('../services/mailer');

const router = express.Router();
router.use(requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildFilter(query) {
    const filter = {};
    if (C.STATUSES.includes(query.status)) filter.status = query.status;
    else if (query.status === 'open') filter.status = { $nin: ['done', 'cancelled'] };
    if (C.URGENCIES.includes(query.urgency)) filter.urgency = query.urgency;
    if (C.MACHINE_CATEGORIES.includes(query.machine)) filter.machineCategory = query.machine;
    const q = String(query.q || '').trim();
    if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = ['trackingCode', 'company', 'contactName', 'phone', 'email', 'city', 'machineBrand', 'machineModel', 'description']
            .map((field) => ({ [field]: rx }));
    }
    return filter;
}

// GET /api/admin/requests?status=&urgency=&machine=&q=&page=1&limit=20
router.get('/requests', async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const filter = buildFilter(req.query);
        const [items, total] = await Promise.all([
            Request.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .select('-history -adminNotes')
                .lean(),
            Request.countDocuments(filter),
        ]);
        res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
    } catch (error) {
        next(error);
    }
});

// GET /api/admin/requests/export.csv — every request matching the filters, for Excel
router.get('/requests/export.csv', async (req, res, next) => {
    try {
        const items = await Request.find(buildFilter(req.query)).sort({ createdAt: -1 }).lean();
        const cols = ['trackingCode', 'createdAt', 'status', 'urgency', 'type', 'machineCategory', 'machineBrand', 'machineModel',
            'controller', 'errorCode', 'company', 'contactName', 'phone', 'email', 'city', 'address', 'description'];
        const cell = (v) => {
            const s = v instanceof Date ? v.toISOString() : String(v ?? '');
            return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const csv = [cols.join(';'), ...items.map((r) => cols.map((c) => cell(r[c])).join(';'))].join('\r\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="demandes-${new Date().toISOString().slice(0, 10)}.csv"`);
        res.send('﻿' + csv); // BOM so Excel reads accents correctly
    } catch (error) {
        next(error);
    }
});

// GET /api/admin/requests/:id
router.get('/requests/:id', async (req, res, next) => {
    try {
        const request = await Request.findById(req.params.id).lean();
        if (!request) return res.status(404).json({ error: 'Request not found' });
        res.json(request);
    } catch (error) {
        next(error);
    }
});

// PATCH /api/admin/requests/:id { status?, scheduledAt?, note?, adminNotes?, notifyCustomer? }
router.patch('/requests/:id', validate(updateRequestSchema), async (req, res, next) => {
    try {
        const request = await Request.findById(req.params.id);
        if (!request) return res.status(404).json({ error: 'Request not found' });
        const { status, scheduledAt, note, adminNotes, notifyCustomer } = req.body;

        if (scheduledAt !== undefined) request.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
        if (adminNotes !== undefined) request.adminNotes = adminNotes;
        const statusChanged = status && status !== request.status;
        if (statusChanged || note) {
            if (status) request.status = status;
            request.history.push({ status: request.status, note: note || '' });
        }
        await request.save();

        if (notifyCustomer && (statusChanged || note)) await mailer.notifyStatusChange(request, note);
        res.json(request.toObject());
    } catch (error) {
        next(error);
    }
});

// DELETE /api/admin/requests/:id (also deletes its photos)
router.delete('/requests/:id', async (req, res, next) => {
    try {
        const request = await Request.findByIdAndDelete(req.params.id);
        if (!request) return res.status(404).json({ error: 'Request not found' });
        await deletePhotos(request.photos);
        res.status(204).end();
    } catch (error) {
        next(error);
    }
});

// GET /api/admin/photos/:fileId — streams a photo (the front-end fetches it with the token)
router.get('/photos/:fileId', async (req, res, next) => {
    try {
        const owner = await Request.findOne({ 'photos.fileId': req.params.fileId }, { 'photos.$': 1 }).lean();
        if (!owner) return res.status(404).json({ error: 'Photo not found' });
        res.setHeader('Content-Type', owner.photos[0].contentType || 'application/octet-stream');
        res.setHeader('Cache-Control', 'private, max-age=86400');
        openPhoto(req.params.fileId).on('error', next).pipe(res);
    } catch (error) {
        next(error);
    }
});

// GET /api/admin/stats — numbers for the dashboard
router.get('/stats', async (req, res, next) => {
    try {
        const since = new Date();
        since.setDate(since.getDate() - 29);
        since.setHours(0, 0, 0, 0);

        const [byStatus, byMachine, byDay, urgentOpen, resolution] = await Promise.all([
            Request.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
            Request.aggregate([{ $group: { _id: '$machineCategory', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
            Request.aggregate([
                { $match: { createdAt: { $gte: since } } },
                { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Africa/Tunis' } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
            Request.countDocuments({ urgency: { $ne: 'normal' }, status: { $nin: ['done', 'cancelled'] } }),
            Request.aggregate([
                { $match: { status: 'done' } },
                { $project: { done: { $filter: { input: '$history', cond: { $eq: ['$$this.status', 'done'] } } }, createdAt: 1 } },
                { $project: { hours: { $divide: [{ $subtract: [{ $max: '$done.at' }, '$createdAt'] }, 3600000] } } },
                { $group: { _id: null, avgHours: { $avg: '$hours' } } },
            ]),
        ]);

        const statusCounts = Object.fromEntries(C.STATUSES.map((s) => [s, 0]));
        for (const s of byStatus) statusCounts[s._id] = s.count;
        const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

        // Fill days without requests with 0 so the chart has 30 points
        const counts = Object.fromEntries(byDay.map((d) => [d._id, d.count]));
        const last30Days = [];
        for (let i = 0; i < 30; i++) {
            const d = new Date(since);
            d.setDate(since.getDate() + i);
            const key = d.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
            last30Days.push({ date: key, count: counts[key] || 0 });
        }

        res.json({
            total,
            open: total - statusCounts.done - statusCounts.cancelled,
            urgentOpen,
            byStatus: statusCounts,
            byMachine: byMachine.map((m) => ({ machine: m._id, count: m.count })),
            last30Days,
            avgResolutionHours: resolution[0]?.avgHours ?? null,
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
