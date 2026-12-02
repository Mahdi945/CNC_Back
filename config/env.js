require('dotenv').config({ quiet: true });

const list = (value, fallback) =>
    (value || fallback)
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

module.exports = {
    port: Number(process.env.PORT) || 3000,
    mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cnc',
    corsOrigins: list(process.env.CORS_ORIGINS, 'http://localhost:4200'),
    // Public URL of the website, used in e-mails (tracking links)
    siteUrl: (process.env.SITE_URL || 'http://localhost:4200').replace(/\/$/, ''),

    mail: {
        user: process.env.GMAIL_USER || '',
        password: process.env.GMAIL_APP_PASSWORD || '',
        to: process.env.MAIL_TO || process.env.GMAIL_USER || '',
    },

    admin: {
        email: (process.env.ADMIN_EMAIL || '').toLowerCase(),
        passwordHash: process.env.ADMIN_PASSWORD_HASH || '',
        jwtSecret: process.env.JWT_SECRET || '',
        tokenTtl: process.env.ADMIN_TOKEN_TTL || '12h',
    },
};
