// Helpers for the website statistics (no cookie, no IP address stored).
const crypto = require('crypto');
const { admin } = require('../config/env');

const SECRET = process.env.VISIT_SALT || admin.jwtSecret || 'cnc-service-visits';

/** Calendar day in Tunisia, e.g. "2026-12-03" */
const tunisDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });

/** Same person (IP + browser) on the same day → same value; cannot be traced back to the IP, changes every day. */
const visitorId = (ip, ua, day) =>
    crypto.createHash('sha256').update(`${SECRET}|${day}|${ip}|${ua}`).digest('base64url').slice(0, 18);

// Robots that run JavaScript (the others never send the beacon)
const BOT = /bot|crawl|spider|slurp|scrap|facebookexternalhit|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|okhttp|postman|insomnia|vercel/i;
const isBot = (ua) => !ua || ua.length < 20 || BOT.test(ua);

function device(ua) {
    if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
    if (/Mobi|iPhone|iPod|Android|Opera Mini|IEMobile/i.test(ua)) return 'mobile';
    return 'desktop';
}

// Known sources, from the host of the previous page
const SOURCES = [
    [/(^|\.)google\./, 'google'],
    [/(^|\.)bing\.com$/, 'bing'],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'],
    [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
    [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'],
    [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'x'],
    [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
    [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
    [/(^|\.)yahoo\./, 'yahoo'],
    [/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com)$/, 'ia'],
];

/**
 * Where a visit comes from: ?utm_source=… if the link carried one, else the previous site's name, else "direct".
 * ownHosts: the website's own addresses (a link inside the site is not a source).
 */
function source(referrer, utm, ownHosts) {
    const tag = String(utm || '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
    if (tag) return tag;
    let host = '';
    try {
        host = new URL(String(referrer || '')).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return 'direct';
    }
    if (!host || ownHosts.includes(host)) return 'direct';
    for (const [rx, name] of SOURCES) if (rx.test(host)) return name;
    return host.slice(0, 60);
}

/** "/fr/services?x#y" → { lang: "fr", path: "/services" } */
function splitPath(raw) {
    const clean = String(raw || '/').split(/[?#]/)[0].toLowerCase().replace(/[^a-z0-9/_-]/g, '').slice(0, 80) || '/';
    const m = clean.match(/^\/(fr|ar|en)(\/.*)?$/);
    if (!m) return { lang: '', path: clean };
    return { lang: m[1], path: (m[2] || '/').replace(/\/+$/, '') || '/' };
}

module.exports = { tunisDay, visitorId, isBot, device, source, splitPath };
