const mongoose = require('mongoose');

/**
 * One page view or one action on the website, for the admin's statistics.
 * No cookie and no IP address: "visitor" is a hash of IP + browser + day with a secret, so the same person
 * counts once a day and cannot be recognised from one day to the next. Kept 13 months.
 */
const visitSchema = new mongoose.Schema(
    {
        at: { type: Date, default: Date.now },
        day: { type: String, required: true }, // calendar day in Tunisia, e.g. "2026-12-03"
        visitor: { type: String, required: true },
        kind: { type: String, enum: ['view', 'event'], required: true },
        event: { type: String, default: '' }, // for kind "event": call, whatsapp, email, form_step2, …
        path: { type: String, default: '' }, // page without the language, e.g. "/services"
        lang: { type: String, default: '' },
        entry: { type: Boolean, default: false }, // first page of a visit
        source: { type: String, default: '' }, // for the first page of a visit: google, facebook, direct, …
        country: { type: String, default: '' },
        device: { type: String, default: '' }, // mobile, tablet, desktop
    },
    { versionKey: false }
);

visitSchema.index({ at: 1 }, { expireAfterSeconds: 400 * 24 * 3600 });
visitSchema.index({ day: 1, kind: 1 });

module.exports = mongoose.model('Visit', visitSchema);
