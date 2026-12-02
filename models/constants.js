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
};
