const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { connect } = require('./config/connect');
const mailer = require('./services/mailer');

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Vercel / reverse proxies (rate limiting)
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.corsOrigins }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Make sure the database is connected before handling a request
app.use(async (req, res, next) => {
    try {
        await connect();
        next();
    } catch {
        res.status(503).json({ error: 'Database unavailable, please try again shortly.' });
    }
});

app.get('/api/health', (req, res) => res.json({ ok: true, mail: mailer.enabled }));
app.use('/api/requests', require('./routes/requests').router);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/visits', require('./routes/visits'));
app.use('/submitForm', require('./routes/submitForm')); // legacy

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler
app.use((err, req, res, next) => {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
    const status = err.status || err.statusCode || 500;
    if (status < 500) return res.status(status).json({ error: err.expose ? err.message : 'Bad request' });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
