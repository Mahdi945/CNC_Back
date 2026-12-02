const express = require('express');
const rateLimit = require('express-rate-limit');
const Request = require('../models/Request');
const { photos } = require('../middleware/upload');
const { createRequestSchema, validate } = require('./validation');
const { savePhotos } = require('../services/photos');
const mailer = require('../services/mailer');

const router = express.Router();

const createLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later or call us.' },
});

const trackLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false });

const digits = (s) => String(s || '').replace(/\D/g, '').slice(-8);

/** Creates a request, then sends the e-mails without making the customer wait for them. */
async function createRequest(data, files = []) {
    const { website, ...fields } = data;
    const request = new Request(fields);
    await request.validate();
    if (files.length) request.photos = await savePhotos(files, request.trackingCode);
    await request.save();

    const attachments = files.map((f, i) => ({ filename: request.photos[i].filename, content: f.buffer, contentType: f.mimetype }));
    const emails = Promise.allSettled([mailer.notifyAdmin(request, attachments), mailer.confirmCustomer(request)]);
    return { request, emails };
}

// POST /api/requests — new service request (multipart/form-data, optional "photos")
router.post('/', createLimiter, photos, validate(createRequestSchema), async (req, res, next) => {
    try {
        if (req.body.website) return res.status(201).json({ trackingCode: 'CNC-OK' }); // silently drop bots
        const { request, emails } = await createRequest(req.body, req.files);
        await emails; // serverless hosts stop the function after the response: finish e-mails first
        res.status(201).json({ trackingCode: request.trackingCode, createdAt: request.createdAt });
    } catch (error) {
        next(error);
    }
});

// GET /api/requests/track?code=CNC-XXXXXX&contact=<phone or e-mail used in the request>
router.get('/track', trackLimiter, async (req, res, next) => {
    try {
        const code = String(req.query.code || '').trim().toUpperCase();
        const contact = String(req.query.contact || '').trim().toLowerCase();
        if (!code || !contact) return res.status(400).json({ error: 'Code and contact are required' });

        const request = await Request.findOne({ trackingCode: code });
        const matches =
            request &&
            (request.email === contact || (digits(contact).length === 8 && digits(request.phone) === digits(contact)));
        if (!matches) return res.status(404).json({ error: 'No request found with this code and contact' });

        res.json(request.toPublic());
    } catch (error) {
        next(error);
    }
});

module.exports = { router, createRequest };
