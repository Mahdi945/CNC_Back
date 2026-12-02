const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { admin } = require('../config/env');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts, try again in 15 minutes.' },
});

// POST /api/auth/login { email, password } -> { token, email, expiresIn }
router.post('/login', loginLimiter, async (req, res) => {
    if (!admin.email || !admin.passwordHash || !admin.jwtSecret) {
        return res.status(503).json({ error: 'Admin access is not configured (run npm run setup-admin)' });
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const ok = email === admin.email && (await bcrypt.compare(password, admin.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Wrong e-mail or password' });

    const token = jwt.sign({ sub: email, role: 'admin' }, admin.jwtSecret, { expiresIn: admin.tokenTtl });
    res.json({ token, email, expiresIn: admin.tokenTtl });
});

// GET /api/auth/me — checks that the stored token is still valid
router.get('/me', requireAdmin, (req, res) => res.json({ email: req.admin.sub }));

module.exports = router;
