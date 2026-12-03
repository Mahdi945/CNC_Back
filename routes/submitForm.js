// Legacy endpoint used by the old version of the website (POST /submitForm/ajout).
// It maps the old form fields onto the new Request model so old deployments keep working.
// It shares the rate limits of the new form, so it cannot be used to get around them.
const express = require('express');
const { createRequestSchema } = require('./validation');
const { createRequest } = require('./requests');
const { createLimiter, createDailyLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const LEGACY_MACHINES = {
    'Tour CNC': 'cnc_lathe',
    'Fraiseuse CNC': 'cnc_milling',
    "Centre d'usinage": 'machining_center',
    'Machine à bois routeur': 'cnc_router',
    "Machine d'équipement laser": 'laser_plasma',
};

router.post('/ajout', createLimiter, createDailyLimiter, async (req, res, next) => {
    const b = req.body || {};
    const parsed = createRequestSchema.safeParse({
        machineCategory: LEGACY_MACHINES[b.typeMachine] || 'other',
        machineModel: b.refMachine,
        description: b.descriptionPanne,
        company: b.nomSociete,
        phone: b.telephone,
        email: b.email,
        address: b.adresseSociete,
        language: 'fr',
    });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join(', ') });
    try {
        const { request, emails } = await createRequest({ ...parsed.data, source: 'legacy-form' });
        await emails;
        res.status(200).json({ message: 'Formulaire ajouté avec succès', trackingCode: request.trackingCode });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
