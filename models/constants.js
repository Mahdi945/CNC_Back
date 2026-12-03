// Shared lists of allowed values (keep in sync with the front-end).
module.exports = {
    LANGUAGES: ['fr', 'ar', 'en'],
    REQUEST_TYPES: ['repair', 'maintenance', 'installation', 'programming', 'retrofit', 'training', 'other'],
    MACHINE_CATEGORIES: [
        'cnc_lathe',
        'cnc_milling',
        'machining_center',
        'cnc_router',
        'laser_plasma',
        'press',
        'injection',
        'production_line',
        'other',
    ],
    URGENCIES: ['normal', 'urgent', 'stopped'],
    CONTACT_PREFERENCES: ['phone', 'whatsapp', 'email'],
    STATUSES: ['new', 'scheduled', 'in_progress', 'waiting_parts', 'done', 'cancelled'],
    // Reviews: shown on the website only once approved
    REVIEW_STATUSES: ['pending', 'approved', 'hidden'],
    // The 24 governorates of Tunisia (the form's "Gouvernorat" list; stored in "city")
    GOVERNORATES: [
        'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa', 'Jendouba', 'Kairouan', 'Kasserine', 'Kébili', 'Le Kef', 'Mahdia',
        'La Manouba', 'Médenine', 'Monastir', 'Nabeul', 'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
    ],
};
