const { z } = require('zod');
const C = require('../models/constants');

const text = (max) => z.string().trim().max(max).optional().default('');
const phone = z
    .string()
    .trim()
    .min(8, 'Invalid phone number')
    .max(25)
    .regex(/^\+?[0-9 ().-]{8,25}$/, 'Invalid phone number');

const createRequestSchema = z.object({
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
    preferredContact: z.enum(C.CONTACT_PREFERENCES).optional().default('phone'),
    language: z.enum(C.LANGUAGES).optional().default('fr'),

    // Honeypot: real visitors never fill this hidden field (filled ones are dropped earlier by dropBots)
    website: z.string().optional(),
});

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

module.exports = { createRequestSchema, updateRequestSchema, validate };
