const geo = require('../services/geo');
const express = require('express');
const Request = require('../models/Request');
const { visitsOf } = Request;
const Review = require('../models/Review');
const Visit = require('../models/Visit');
const C = require('../models/constants');
const { requireAdmin } = require('../middleware/auth');
const { updateRequestSchema, validate } = require('./validation');
const { openPhoto, deletePhotos } = require('../services/photos');
const mailer = require('../services/mailer');

const router = express.Router();
router.use(requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DAY = 24 * 3600 * 1000;
/** Calendar day in Tunisia, e.g. "2026-12-03" */
const tunisDay = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
/** Date and time in Tunisia in a form Excel reads as a date, e.g. "2026-12-03 14:05" */
const tunisDateTime = (d) => d.toLocaleString('sv-SE', { timeZone: 'Africa/Tunis' }).slice(0, 16);

const PHONE_CHARS = /^\+?[0-9 ().-]+$/;

/**
 * One CSV cell, safe to open in Excel:
 * - phone numbers are written as ="..." so Excel keeps them as text (no 2.17E+10, no formula error on "+216 …");
 * - any other text starting with = + - @ gets a leading ' so Excel never runs it as a formula (CSV injection).
 */
function csvCell(value, key) {
    let s = value instanceof Date ? tunisDateTime(value) : String(value ?? '');
    if (key === 'phone' && PHONE_CHARS.test(s)) s = `="${s}"`;
    else if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildFilter(query) {
    const filter = {};
    if (C.STATUSES.includes(query.status)) filter.status = query.status;
    else if (query.status === 'open') filter.status = { $nin: ['done', 'cancelled'] };
    if (C.URGENCIES.includes(query.urgency)) filter.urgency = query.urgency;
    if (C.MACHINE_CATEGORIES.includes(query.machine)) filter.machineCategory = query.machine;
    const q = String(query.q || '').trim();
    if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = ['trackingCode', 'company', 'contactName', 'phone', 'email', 'city', 'address', 'machineBrand', 'machineModel', 'description']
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
        const cols = ['trackingCode', 'createdAt', 'status', 'visits', 'urgency', 'type', 'machineCategory', 'machineBrand',
            'machineModel', 'controller', 'errorCode', 'company', 'contactName', 'phone', 'email', 'preferredContact', 'city',
            'address', 'googleMaps', 'location', 'description', 'adminNotes'];
        const row = (r) => {
            const place = geo.bestPlace(r);
            const visits = visitsOf(r).map((v) => `${tunisDateTime(v.at)}${v.label ? ` (${v.label})` : ''}`).join(' | ');
            return { ...r, visits, googleMaps: place ? geo.mapsUrl(place) : '', location: geo.placeNote(place) };
        };
        const csv = [cols.join(';'), ...items.map(row).map((r) => cols.map((c) => csvCell(r[c], c)).join(';'))].join('\r\n');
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
        res.json(forAdmin(request));
    } catch (error) {
        next(error);
    }
});

/** A request as the admin page reads it: the visits always in "visits", the old single date folded in. */
function forAdmin(request) {
    const { scheduledAt, ...rest } = request;
    return { ...rest, visits: visitsOf(request) };
}

// PATCH /api/admin/requests/:id { status?, visits?, note?, adminNotes?, notifyCustomer? }
router.patch('/requests/:id', validate(updateRequestSchema), async (req, res, next) => {
    try {
        const request = await Request.findById(req.params.id);
        if (!request) return res.status(404).json({ error: 'Request not found' });
        const { status, visits, note, adminNotes, notifyCustomer } = req.body;

        // Visits: the customer hears about a new or moved one, or one still to come that was taken off
        const now = Date.now();
        const before = new Set(visitsOf(request).map((v) => v.at.getTime()));
        if (visits !== undefined) {
            // Sorted by date; two visits at the same time are one
            request.visits = visits
                .map((v) => ({ at: new Date(v.at), label: v.label }))
                .sort((a, b) => a.at - b.at)
                .filter((v, i, list) => i === 0 || v.at.getTime() !== list[i - 1].at.getTime());
            request.scheduledAt = null;
        }
        const after = visitsOf(request);
        const afterTimes = new Set(after.map((v) => v.at.getTime()));
        const addedVisits = after.filter((v) => !before.has(v.at.getTime()) && v.at.getTime() > now);
        const visitsChanged = addedVisits.length > 0 || [...before].some((t) => t > now && !afterTimes.has(t));

        const statusChanged = Boolean(status) && status !== request.status;
        // "Planifiée" means a visit is coming (from 12 h ago, for a visit entered late): refuse a request that becomes
        // "Planifiée" without one, or that stays so while its visit to come is taken off. One whose visit is simply over
        // can still be saved (a message, a label).
        const coming = (list) => list.some((v) => v.at.getTime() > now - 12 * 3600e3);
        const plannedAfter = (statusChanged ? status : request.status) === 'scheduled';
        const hadComing = coming([...before].map((t) => ({ at: new Date(t) })));
        if (plannedAfter && !coming(after) && (statusChanged || hadComing)) {
            return res.status(400).json({ error: 'A scheduled request needs a visit date' });
        }
        if (adminNotes !== undefined) request.adminNotes = adminNotes;
        if (statusChanged) request.status = status;
        if (statusChanged || note) request.history.push({ status: request.status, note: note || '' });
        await request.save();

        // The customer hears about a new status, a change in the visits, or a message
        const newsForCustomer = statusChanged || Boolean(note) || visitsChanged;
        // 'none' (nothing to send), 'sent', 'disabled' (e-mail not set up on the server) or 'failed'
        let notification = 'none';
        if (notifyCustomer && newsForCustomer) {
            notification = (await mailer.notifyStatusChange(request, { note, statusChanged, addedVisits, visitsChanged })).status;
        }
        res.json({ ...forAdmin(request.toObject()), notification });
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
        openPhoto(req.params.fileId)
            .on('error', (error) => (res.headersSent ? res.destroy(error) : next(error)))
            .pipe(res);
    } catch (error) {
        next(error);
    }
});

// GET /api/admin/stats — numbers for the dashboard
router.get('/stats', async (req, res, next) => {
    try {
        // Midnight in Tunisia 29 days ago (Tunisia is UTC+1 all year, no daylight saving time)
        const since = new Date(new Date(`${tunisDay(new Date())}T00:00:00+01:00`).getTime() - 29 * DAY);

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
            const key = tunisDay(new Date(since.getTime() + i * DAY + 12 * 3600 * 1000)); // noon of day i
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

// ---------- Reviews ----------

// GET /api/admin/reviews?status=pending|approved|hidden — newest first, with the count of each status
router.get('/reviews', async (req, res, next) => {
    try {
        const filter = C.REVIEW_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
        const [items, byStatus] = await Promise.all([
            Review.find(filter).sort({ createdAt: -1 }).limit(200).populate('request', 'company contactName phone city'),
            Review.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        ]);
        const counts = Object.fromEntries(C.REVIEW_STATUSES.map((st) => [st, 0]));
        for (const b of byStatus) counts[b._id] = b.count;
        res.json({ items, counts });
    } catch (error) {
        next(error);
    }
});

// PATCH /api/admin/reviews/:id { status: "approved" | "hidden" | "pending" }
router.patch('/reviews/:id', async (req, res, next) => {
    try {
        const status = req.body?.status;
        if (!C.REVIEW_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const review = await Review.findByIdAndUpdate(req.params.id, { status }, { new: true }).populate('request', 'company contactName phone city');
        if (!review) return res.status(404).json({ error: 'Not found' });
        res.json(review);
    } catch (error) {
        next(error);
    }
});

// DELETE /api/admin/reviews/:id (the customer may then leave a new one)
router.delete('/reviews/:id', async (req, res, next) => {
    try {
        const review = await Review.findByIdAndDelete(req.params.id);
        if (!review) return res.status(404).json({ error: 'Not found' });
        res.status(204).end();
    } catch (error) {
        next(error);
    }
});

// ---------- Website traffic ----------

/** Counts per value of one field, biggest first: [{ key, count }] */
const countBy = (match, field, limit = 10) =>
    Visit.aggregate([
        { $match: match },
        { $group: { _id: `$${field}`, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: limit },
    ]).then((rows) => rows.map((r) => ({ key: r._id ?? '', count: r.count })));

/** Visitors of the hits matching: distinct per day, added up over the days */
const visitorDays = (match) =>
    Visit.aggregate([{ $match: match }, { $group: { _id: { d: '$day', v: '$visitor' } } }, { $count: 'n' }]).then((r) => r[0]?.n ?? 0);

// GET /api/admin/traffic?days=7|30|90 — who visits the website, from where, and what they do
router.get('/traffic', async (req, res, next) => {
    try {
        const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
        // Midnight in Tunisia (UTC+1 all year) at the start of the period, and of the period before it
        const todayStart = new Date(`${tunisDay(new Date())}T00:00:00+01:00`).getTime();
        const since = new Date(todayStart - (days - 1) * DAY);
        const prevSince = new Date(since.getTime() - days * DAY);
        const keys = (start) => Array.from({ length: days }, (_, i) => tunisDay(new Date(start.getTime() + i * DAY + 12 * 3600 * 1000)));
        const dayKeys = keys(since);
        const views = { day: { $in: dayKeys }, kind: 'view' };
        const entries = { ...views, entry: true };
        const prevViews = { day: { $in: keys(prevSince) }, kind: 'view' };

        const [
            daily, visitors, prevVisitors, pageViews, prevPageViews, visits, prevVisits,
            pages, sources, countries, devices, languages, hours, events, formVisitors, requests, prevRequests, prevSent,
        ] = await Promise.all([
            Visit.aggregate([
                { $match: views },
                { $group: { _id: '$day', views: { $sum: 1 }, people: { $addToSet: '$visitor' } } },
                { $project: { views: 1, visitors: { $size: '$people' } } },
            ]),
            visitorDays(views),
            visitorDays(prevViews),
            Visit.countDocuments(views),
            Visit.countDocuments(prevViews),
            Visit.countDocuments(entries),
            Visit.countDocuments({ ...prevViews, entry: true }),
            Visit.aggregate([
                { $match: views },
                { $group: { _id: '$path', views: { $sum: 1 }, people: { $addToSet: { d: '$day', v: '$visitor' } } } },
                { $project: { views: 1, visitors: { $size: '$people' } } },
                { $sort: { views: -1, _id: 1 } },
                { $limit: 10 },
            ]),
            countBy(entries, 'source', 8),
            countBy(entries, 'country', 8),
            countBy(entries, 'device', 3),
            countBy(entries, 'lang', 3),
            Visit.aggregate([
                { $match: views },
                { $group: { _id: { $hour: { date: '$at', timezone: 'Africa/Tunis' } }, count: { $sum: 1 } } },
            ]),
            // Actions: distinct visitors (per day) who did each one, and the total number of times
            Visit.aggregate([
                { $match: { day: { $in: dayKeys }, kind: 'event' } },
                { $group: { _id: { e: '$event', d: '$day', v: '$visitor' }, times: { $sum: 1 } } },
                { $group: { _id: '$_id.e', visitors: { $sum: 1 }, times: { $sum: '$times' } } },
            ]),
            visitorDays({ ...views, path: '/demande' }),
            Request.countDocuments({ createdAt: { $gte: since } }),
            Request.countDocuments({ createdAt: { $gte: prevSince, $lt: since } }),
            visitorDays({ day: prevViews.day, kind: 'event', event: 'form_sent' }),
        ]);

        const byDay = Object.fromEntries(daily.map((d) => [d._id, d]));
        const ev = Object.fromEntries(events.map((e) => [e._id, { visitors: e.visitors, times: e.times }]));

        res.json({
            days,
            // sent: counted visitors who sent the form (the request rate compares it with visitors: same people)
            totals: { visitors, pageViews, visits, requests, sent: ev.form_sent?.visitors ?? 0 },
            previous: { visitors: prevVisitors, pageViews: prevPageViews, visits: prevVisits, requests: prevRequests, sent: prevSent },
            daily: dayKeys.map((date) => ({ date, visitors: byDay[date]?.visitors ?? 0, views: byDay[date]?.views ?? 0 })),
            pages: pages.map((p) => ({ path: p._id, views: p.views, visitors: p.visitors })),
            sources,
            countries,
            devices,
            languages,
            byHour: Array.from({ length: 24 }, (_, h) => hours.find((x) => x._id === h)?.count ?? 0),
            contacts: {
                call: ev.call?.times ?? 0,
                whatsapp: ev.whatsapp?.times ?? 0,
                email: ev.email?.times ?? 0,
                track: ev.track?.times ?? 0,
            },
            funnel: [
                { step: 'form', visitors: formVisitors },
                { step: 'form_step2', visitors: ev.form_step2?.visitors ?? 0 },
                { step: 'form_step3', visitors: ev.form_step3?.visitors ?? 0 },
                { step: 'form_sent', visitors: ev.form_sent?.visitors ?? 0 },
            ],
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
