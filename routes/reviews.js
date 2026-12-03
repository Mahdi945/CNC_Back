const express = require('express');
const { z } = require('zod');
const Review = require('../models/Review');
const { findTracked } = require('./requests');
const { reviewLimiter } = require('../middleware/rateLimit');
const { validate } = require('./validation');
const mailer = require('../services/mailer');

const router = express.Router();

const reviewSchema = z.object({
    code: z.string().trim().min(1).max(20),
    contact: z.string().trim().min(1).max(120),
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(800).optional().default(''),
    name: z.string().trim().min(2, 'Name is required').max(60),
    language: z.enum(['fr', 'ar', 'en']).optional().default('fr'),
});

// GET /api/reviews — approved reviews (newest first), with the average and the count
router.get('/', async (req, res, next) => {
    try {
        const [items, summary] = await Promise.all([
            Review.find({ status: 'approved' }).sort({ createdAt: -1 }).limit(24),
            Review.aggregate([
                { $match: { status: 'approved' } },
                { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
            ]),
        ]);
        // Each browser may keep it a minute. Not Vercel's shared cache: a copy fetched without the site's Origin header
        // would be served to visitors without the CORS header, and their browser would refuse it.
        res.set('Cache-Control', 'private, max-age=60');
        res.json({
            items: items.map((r) => r.toPublic()),
            count: summary[0]?.count ?? 0,
            average: summary[0] ? Math.round(summary[0].average * 10) / 10 : null,
        });
    } catch (error) {
        next(error);
    }
});

// POST /api/reviews { code, contact, rating, comment, name, language }
// Only the customer of a finished request (same check as the tracking page), once per request. Waits for approval.
router.post('/', reviewLimiter, validate(reviewSchema), async (req, res, next) => {
    try {
        const { code, contact, rating, comment, name, language } = req.body;
        const request = await findTracked(code, contact);
        if (!request) return res.status(404).json({ error: 'No request found with this code and contact' });
        if (request.status !== 'done') return res.status(403).json({ error: 'Reviews are possible once the job is done' });

        let review;
        try {
            review = await Review.create({
                request: request._id,
                trackingCode: request.trackingCode,
                rating,
                comment,
                name,
                city: request.city,
                machineCategory: request.machineCategory,
                language,
            });
        } catch (error) {
            if (error?.code === 11000) return res.status(409).json({ error: 'A review was already sent for this request' });
            throw error;
        }

        // Tell the workshop (never throws); serverless hosts stop the function after the response: finish it first
        await mailer.notifyReview(review, request);
        res.status(201).json({ status: review.status });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
