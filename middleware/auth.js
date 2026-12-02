const jwt = require('jsonwebtoken');
const { admin } = require('../config/env');

/** Allows the request through only with a valid admin token (Authorization: Bearer ...). */
function requireAdmin(req, res, next) {
    if (!admin.jwtSecret) {
        return res.status(503).json({ error: 'Admin access is not configured (run npm run setup-admin)' });
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    try {
        req.admin = jwt.verify(token, admin.jwtSecret);
        next();
    } catch {
        res.status(401).json({ error: 'Session expired, please log in again' });
    }
}

module.exports = { requireAdmin };
