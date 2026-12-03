const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { admin } = require('../config/env');

/**
 * Fingerprint of the current admin login, stored in every token.
 * Changing the admin e-mail or password (npm run setup-admin) changes it, which logs out every open session.
 */
const loginVersion = () =>
    crypto.createHash('sha256').update(`${admin.email}\n${admin.passwordHash}`).digest('base64url').slice(0, 16);

function signToken() {
    return jwt.sign({ sub: admin.email, role: 'admin', v: loginVersion() }, admin.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: admin.tokenTtl,
    });
}

/** Allows the request through only with a valid admin token (Authorization: Bearer ...). */
function requireAdmin(req, res, next) {
    if (!admin.jwtSecret || !admin.email || !admin.passwordHash) {
        return res.status(503).json({ error: 'Admin access is not configured (run npm run setup-admin)' });
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    try {
        const payload = jwt.verify(token, admin.jwtSecret, { algorithms: ['HS256'] });
        if (payload.role !== 'admin' || payload.sub !== admin.email || payload.v !== loginVersion()) throw new Error('stale');
        req.admin = payload;
        next();
    } catch {
        res.status(401).json({ error: 'Session expired, please log in again' });
    }
}

module.exports = { requireAdmin, signToken };
