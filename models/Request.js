const crypto = require('crypto');
const mongoose = require('mongoose');
const C = require('./constants');

// No 0/O/1/I/L to keep codes easy to read over the phone
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateTrackingCode() {
    let code = '';
    for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    return `CNC-${code}`;
}

const historySchema = new mongoose.Schema(
    {
        status: { type: String, enum: C.STATUSES, required: true },
        note: { type: String, default: '' },
        at: { type: Date, default: Date.now },
    },
    { _id: false }
);

/** One visit on site: a repair can take several (diagnosis, then fitting the part…). */
const visitSchema = new mongoose.Schema(
    {
        at: { type: Date, required: true },
        label: { type: String, default: '' }, // what the visit is for, shown to the customer ("Diagnostic")
    },
    { _id: false }
);

const photoSchema = new mongoose.Schema(
    {
        fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
        filename: String,
        contentType: String,
        size: Number,
    },
    { _id: false }
);

const placeSchema = new mongoose.Schema(
    {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
        source: { type: String, enum: ['gps', 'link', 'search', 'pin'], required: true }, // how the customer found it
        accuracy: { type: Number, default: null }, // metres (GPS only)
        label: { type: String, default: '' }, // the address as found on OpenStreetMap
    },
    { _id: false }
);

const requestSchema = new mongoose.Schema(
    {
        trackingCode: { type: String, unique: true },

        // What
        type: { type: String, enum: C.REQUEST_TYPES, default: 'repair' },
        machineCategory: { type: String, enum: C.MACHINE_CATEGORIES, required: true },
        machineBrand: { type: String, default: '' },
        machineModel: { type: String, default: '' },
        controller: { type: String, default: '' },
        errorCode: { type: String, default: '' },
        urgency: { type: String, enum: C.URGENCIES, default: 'normal' },
        description: { type: String, default: '' },
        photos: { type: [photoSchema], default: [] },

        // Who
        company: { type: String, required: true },
        contactName: { type: String, default: '' },
        phone: { type: String, required: true },
        email: { type: String, required: true, lowercase: true },
        city: { type: String, default: '' },
        address: { type: String, default: '' },
        // Point of the address when the form found it on OpenStreetMap (null: address confirmed by the customer only)
        place: { type: placeSchema, default: null },
        mapsLink: { type: String, default: '' }, // Google Maps link (or "lat, lng") given by the customer, if any
        preferredContact: { type: String, enum: C.CONTACT_PREFERENCES, default: 'phone' },
        language: { type: String, enum: C.LANGUAGES, default: 'fr' },

        // Follow-up (admin)
        // A new request starts "in progress" (Mongi Bey takes it in hand at once). 'new' stays for old history entries.
        status: { type: String, enum: C.STATUSES, default: 'in_progress', index: true },
        visits: { type: [visitSchema], default: [] }, // sorted by date
        scheduledAt: { type: Date, default: null }, // before visits: the one visit date (read through visitsOf)
        history: { type: [historySchema], default: [] },
        adminNotes: { type: String, default: '' },
        source: { type: String, default: 'website' },
    },
    { timestamps: true }
);

requestSchema.index({ createdAt: -1 });

requestSchema.pre('validate', function () {
    if (!this.trackingCode) this.trackingCode = generateTrackingCode();
    if (this.isNew && this.history.length === 0) this.history.push({ status: this.status });
});

/** Fields a customer may see when tracking a request. */
requestSchema.methods.toPublic = function () {
    return {
        trackingCode: this.trackingCode,
        status: this.status,
        machineCategory: this.machineCategory,
        machineBrand: this.machineBrand,
        machineModel: this.machineModel,
        urgency: this.urgency,
        visits: visitsOf(this).map(({ at, label }) => ({ at, label })),
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
        // With the messages written for the customer (the private notes stay out)
        history: this.history.map((h) => ({ status: h.status, at: h.at, note: h.note || '' })),
    };
};

/**
 * The visits of a request (document or plain object), sorted by date.
 * Requests saved before visits existed kept their one date in scheduledAt: it counts as a visit.
 */
function visitsOf(request) {
    const list = request.visits?.length
        ? request.visits.map((v) => ({ at: new Date(v.at), label: v.label || '' }))
        : request.scheduledAt
          ? [{ at: new Date(request.scheduledAt), label: '' }]
          : [];
    return list.sort((a, b) => a.at - b.at);
}

module.exports = mongoose.model('Request', requestSchema);
module.exports.visitsOf = visitsOf;
