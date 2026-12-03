const express = require('express');
const Request = require('../models/Request');
const Review = require('../models/Review');
const { photos, dropBots } = require('../middleware/upload');
const { createLimiter, createDailyLimiter, trackLimiter } = require('../middleware/rateLimit');
const { createRequestSchema, validate } = require('./validation');
const { savePhotos, deletePhotos } = require('../services/photos');
const mailer = require('../services/mailer');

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

/**
 * The request with this tracking code, if the contact (e-mail, or the last 8 digits of the phone) matches it; otherwise null.
 * Also used to check who may leave a review.
 */
async function findTracked(rawCode, rawContact) {
    const code = String(rawCode || '').trim().toUpperCase();
    const contact = String(rawContact || '').trim().toLowerCase();
    if (!code || !contact || code.length > 20 || contact.length > 120) return null;
    const request = await Request.findOne({ trackingCode: code });
    const matches =
        request &&
        (request.email === contact || (digits(contact).length === 8 && digits(request.phone) === digits(contact)));
    return matches ? request : null;
}

// POST /api/requests/track { code: "CNC-XXXXXX", contact: "<phone or e-mail used in the request>" }
// (POST rather than GET so the customer's e-mail or phone never appears in URLs and server logs)
router.post('/track', trackLimiter, async (req, res, next) => {
    try {
        if (!req.body?.code || !req.body?.contact) return res.status(400).json({ error: 'Code and contact are required' });
        const request = await findTracked(req.body.code, req.body.contact);
        if (!request) return res.status(404).json({ error: 'No request found with this code and contact' });

        // A finished request may be reviewed once
        const review = request.status === 'done' ? await Review.findOne({ request: request._id }, { rating: 1, status: 1 }) : null;
        res.json({
            ...request.toPublic(),
            review: { allowed: request.status === 'done' && !review, sent: !!review, rating: review?.rating ?? null },
        });
    } catch (error) {
        next(error);
    }
});

module.exports = { router, createRequest, findTracked };
