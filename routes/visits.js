const express = require('express');
const Visit = require('../models/Visit');
const { visitLimiter } = require('../middleware/rateLimit');
const { siteUrl, corsOrigins } = require('../config/env');
const V = require('../services/visits');

const router = express.Router();

/** Actions counted besides page views */
const EVENTS = ['call', 'whatsapp', 'email', 'form_step2', 'form_step3', 'form_sent', 'track', 'review_sent'];

const hostOf = (url) => {
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return '';
    }
};
const OWN_HOSTS = [siteUrl, ...corsOrigins].map(hostOf).filter(Boolean);

// POST /api/visits — sent by the website with navigator.sendBeacon (text/plain JSON: no CORS preflight).
// { k: "view" | "event", p: "/fr/services", e?: "call", n?: true (first page of the visit), r?: referrer, u?: utm_source }
// Always answers 204 (except when rate-limited), even when the hit is ignored (bots, bad data), so it never shows errors in the visitor's console.
router.post('/', visitLimiter, express.text({ type: () => true, limit: '4kb' }), async (req, res) => {
    // Saved before answering: serverless hosts may stop the function as soon as the answer is sent
    try {
        const ua = String(req.headers['user-agent'] || '');
        if (V.isBot(ua) || req.headers['x-cnc-no-track']) return;
        let body;
        try {
            body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        } catch {
            return;
        }
        if (!body || (body.k !== 'view' && body.k !== 'event')) return;
        if (body.k === 'event' && !EVENTS.includes(body.e)) return;

        const { lang, path } = V.splitPath(body.p);
        if (path.startsWith('/admin')) return;
        const day = V.tunisDay();
        const entry = body.k === 'view' && body.n === true;
        const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2);
        await Visit.create({
            day,
            visitor: V.visitorId(req.ip, ua, day),
            kind: body.k,
            event: body.k === 'event' ? body.e : '',
            path,
            lang,
            entry,
            source: entry ? V.source(body.r, body.u, OWN_HOSTS) : '',
            country: /^[A-Z]{2}$/.test(country) ? country : '',
            device: V.device(ua),
        });
    } catch (error) {
        console.error('Visit not saved:', error.message);
    } finally {
        res.status(204).end();
    }
});

module.exports = router;
