const rateLimit = require('express-rate-limit');
const { MongoStore } = require('../services/rateLimitStore');

const MIN = 60 * 1000;

/** Rate limiter per client IP, counted in MongoDB so it also works on serverless hosts. */
const limiter = (name, windowMs, limit, error) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        store: new MongoStore(name),
        // If the database hiccups, let the visitor through rather than blocking a real customer
        passOnStoreError: true,
        message: { error },
    });

module.exports = {
    // New requests (website form and legacy form share the same budget)
    createLimiter: limiter('create', 15 * MIN, 8, 'Too many requests, please try again later or call us.'),
    createDailyLimiter: limiter('create-day', 24 * 60 * MIN, 25, 'Too many requests today, please call us.'),
    trackLimiter: limiter('track', 15 * MIN, 40, 'Too many searches, please try again in a few minutes.'),
    loginLimiter: limiter('login', 15 * MIN, 10, 'Too many login attempts, try again in 15 minutes.'),
    reviewLimiter: limiter('review', 60 * MIN, 10, 'Too many attempts, please try again later.'),
    // Statistics beacons: generous (one per page), only stops floods
    visitLimiter: limiter('visit', 15 * MIN, 300, 'Too many requests.'),
};
