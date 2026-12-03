const express = require('express');
const bcrypt = require('bcryptjs');
const { admin } = require('../config/env');
const { requireAdmin, signToken } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// POST /api/auth/login { email, password } -> { token, email, expiresIn }
router.post('/login', loginLimiter, async (req, res, next) => {
    try {
        if (!admin.email || !admin.passwordHash || !admin.jwtSecret) {
            return res.status(503).json({ error: 'Admin access is not configured (run npm run setup-admin)' });
        }
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '').slice(0, 200);
        // The password is always checked, so a wrong e-mail answers as slowly as a wrong password
        // (otherwise the response time would reveal the admin e-mail address)
        const passwordOk = await bcrypt.compare(password, admin.passwordHash);
        if (!passwordOk || email !== admin.email) return res.status(401).json({ error: 'Wrong e-mail or password' });

        res.json({ token: signToken(), email: admin.email, expiresIn: admin.tokenTtl });
    } catch (error) {
        next(error);
    }
});

// GET /api/auth/me — checks that the stored token is still valid
router.get('/me', requireAdmin, (req, res) => res.json({ email: req.admin.sub }));

module.exports = router;
