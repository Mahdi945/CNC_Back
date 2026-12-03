const express = require('express');
const Request = require('../models/Request');
const { photos, dropBots } = require('../middleware/upload');
const { createLimiter, createDailyLimiter, trackLimiter } = require('../middleware/rateLimit');
const { createRequestSchema, validate } = require('./validation');
const { savePhotos, deletePhotos } = require('../services/photos');
const mailer = require('../services/mailer');
const geo = require('../services/geo');

const router = express.Router();

/** At most this many confirmation e-mails per address and day, so the form cannot be used to flood someone's inbox. */
const CONFIRMATIONS_PER_DAY = 3;

const digits = (s) => String(s || '').replace(/\D/g, '').slice(-8);
const isDuplicateCode = (error) => error?.code === 11000 && 'trackingCode' in (error.keyPattern || {});

/** Saves a request (and its photos), then sends the e-mails. Returns the request and the e-mail promise. */
async function createRequest(data, files = []) {
    const { website, ...fields } = data;
    const request = new Request(fields);
    await request.validate();
    if (files.length) request.photos = await savePhotos(files, request.trackingCode);

    try {
        // A new random code if the generated one is already taken (very unlikely)
        for (let attempt = 1; ; attempt++) {
            try {
                await request.save();
                break;
            } catch (error) {
                if (!isDuplicateCode(error) || attempt >= 3) throw error;
                request.trackingCode = undefined;
            }
        }
    } catch (error) {
        await deletePhotos(request.photos); // no orphan photos in the database
        throw error;
    }

    const recent = await Request.countDocuments({
        email: request.email,
        createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) },
    });
    const attachments = files.map((f, i) => ({ filename: request.photos[i].filename, content: f.buffer, contentType: f.mimetype }));
    const emails = Promise.allSettled([
        mailer.notifyAdmin(request, attachments),
        recent <= CONFIRMATIONS_PER_DAY ? mailer.confirmCustomer(request) : Promise.resolve({ skipped: true }),
    ]);
    return { request, emails };
}

// POST /api/requests/resolve-link { link } — the point behind a Google Maps link, for the form's map.
// Short links (maps.app.goo.gl) can only be read by following them, which a browser cannot do across sites.
router.post('/resolve-link', trackLimiter, async (req, res, next) => {
    try {
        const link = String(req.body?.link || '').trim().slice(0, 500);
        if (!geo.isMapsUrl(link)) return res.status(400).json({ error: 'Not a Google Maps link' });
        const point = await geo.pointFromLink(link);
        if (!point) return res.status(422).json({ error: 'No place found in this link' });
        res.json(point);
    } catch (error) {
        next(error);
    }
});

// POST /api/requests — new service request (multipart/form-data, optional "photos")
router.post('/', createLimiter, createDailyLimiter, photos, dropBots, validate(createRequestSchema), async (req, res, next) => {
    try {
        const { request, emails } = await createRequest(req.body, req.files);
        await emails; // serverless hosts stop the function after the response: finish e-mails first
        res.status(201).json({ trackingCode: request.trackingCode, createdAt: request.createdAt });
    } catch (error) {
        next(error);
    }
});

// POST /api/requests/track { code: "CNC-XXXXXX", contact: "<phone or e-mail used in the request>" }
// (POST rather than GET so the customer's e-mail or phone never appears in URLs and server logs)
router.post('/track', trackLimiter, async (req, res, next) => {
    try {
        const code = String(req.body?.code || '').trim().toUpperCase();
        const contact = String(req.body?.contact || '').trim().toLowerCase();
        if (!code || !contact) return res.status(400).json({ error: 'Code and contact are required' });
        if (code.length > 20 || contact.length > 120) return res.status(404).json({ error: 'No request found with this code and contact' });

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
