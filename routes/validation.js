const { z } = require('zod');
const C = require('../models/constants');
const { isLocationText, inTunisia, PLACE_SOURCES } = require('../services/geo');

const text = (max) => z.string().trim().max(max).optional().default('');
/** A number sent by a form (FormData sends text): '' or missing means none. */
const optionalNumber = (min, max) =>
    z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().min(min).max(max).optional());

const phone = z
    .string()
    .trim()
    .min(8, 'Invalid phone number')
    .max(25)
    .regex(/^\+?[0-9 ().-]{8,25}$/, 'Invalid phone number');

/** Fields shared by the website form and the old site's form. */
const requestFields = {
    type: z.enum(C.REQUEST_TYPES).optional().default('repair'),
    machineCategory: z.enum(C.MACHINE_CATEGORIES),
    machineBrand: text(80),
    machineModel: text(120),
    controller: text(80),
    errorCode: text(120),
    urgency: z.enum(C.URGENCIES).optional().default('normal'),
    description: text(3000),

    company: z.string().trim().min(2, 'Company or name is required').max(120),
    contactName: text(120),
    phone,
    email: z.string().trim().toLowerCase().pipe(z.email('Invalid e-mail address')),
    city: text(80),
    address: text(200),
    mapsLink: text(500).refine((v) => !v || isLocationText(v), 'Not a Google Maps link'),
    preferredContact: z.enum(C.CONTACT_PREFERENCES).optional().default('phone'),
    language: z.enum(C.LANGUAGES).optional().default('fr'),

    // Honeypot: real visitors never fill this hidden field (filled ones are dropped earlier by dropBots)
    website: z.string().optional(),
};

/**
 * Website form: the place of the job is required and checked. The customer types the city and address, then
 * confirms the exact point on a map (found by GPS, Google Maps link, address search or placed by hand).
 */
const createRequestSchema = z
    .object({
        ...requestFields,
        city: z.string().trim().min(2, 'City is required').max(80),
        address: z.string().trim().min(5, 'Address is required').max(200),
        lat: z.coerce.number({ error: 'Place the pin on the map' }).min(-90).max(90),
        lng: z.coerce.number({ error: 'Place the pin on the map' }).min(-180).max(180),
        placeSource: z.enum(PLACE_SOURCES, { error: 'Place the pin on the map' }),
        accuracy: optionalNumber(0, 1e6),
    })
    .refine((d) => inTunisia(d.lat, d.lng), { message: 'The place must be in Tunisia', path: ['lat'] })
    // lat / lng / source / accuracy are stored together as "place"
    .transform(({ lat, lng, placeSource, accuracy, ...rest }) => ({
        ...rest,
        place: {
            lat: Math.round(lat * 1e6) / 1e6,
            lng: Math.round(lng * 1e6) / 1e6,
            source: placeSource,
            accuracy: placeSource === 'gps' && accuracy !== undefined ? Math.round(accuracy) : null,
        },
    }));

/** The old site's form (POST /submitForm/ajout) has no map: the place stays optional there. */
const legacyRequestSchema = z.object(requestFields);

const updateRequestSchema = z.object({
    status: z.enum(C.STATUSES).optional(),
    scheduledAt: z.union([z.iso.datetime({ offset: true }), z.null()]).optional(),
    note: z.string().trim().max(2000).optional(),
    adminNotes: z.string().max(10000).optional(),
    notifyCustomer: z.boolean().optional().default(false),
});

/** Express helper: validates req.body against a schema, answers 400 with readable errors. */
const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        const fields = {};
        for (const issue of result.error.issues) fields[issue.path.join('.')] = issue.message;
        return res.status(400).json({ error: 'Invalid data', fields });
    }
    req.body = result.data;
    next();
};

module.exports = { createRequestSchema, legacyRequestSchema, updateRequestSchema, validate };
