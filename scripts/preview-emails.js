// Writes every e-mail as an HTML file (nothing is sent), to check the design in a browser.
// Usage: npm run preview-emails   → opens nothing, prints the folder (email-previews/)
const fs = require('fs');
const path = require('path');
const mailer = require('../services/mailer');
const logo = require('../services/email-logo');

const out = path.join(__dirname, '..', 'email-previews');
fs.mkdirSync(out, { recursive: true });

const base = {
    _id: '665f1c2e9b1d4a0012345678',
    trackingCode: 'CNC-7K3M9Q',
    type: 'repair',
    machineCategory: 'machining_center',
    machineBrand: 'DMG Mori',
    machineModel: 'DMU 50',
    controller: 'Siemens 840D',
    errorCode: 'ALM 25000',
    urgency: 'stopped',
    description: 'La machine s’arrête après quelques minutes avec l’alarme 25000.\nLe problème est apparu après une coupure de courant.',
    company: 'Atelier Mécanique Exemple',
    contactName: 'Sami Ben Ali',
    phone: '22 123 456',
    email: 'client@example.com',
    city: 'Ben Arous',
    address: 'Zone industrielle',
    preferredContact: 'whatsapp',
    status: 'in_progress',
};
/** A date some days from now at a given hour (so the previews always show visits still to come) */
const day = (days, hour) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
    return d;
};
const photos = [{ filename: 'armoire.jpg' }, { filename: 'ecran-alarme.jpg' }];

const emails = {
    'admin-new-request': mailer.buildAdmin({ ...base, language: 'fr' }, photos),
    'admin-new-request-normal': mailer.buildAdmin({ ...base, urgency: 'normal', errorCode: '', language: 'ar' }),
    'customer-confirm-fr': mailer.buildConfirm({ ...base, language: 'fr' }),
    'customer-confirm-ar': mailer.buildConfirm({ ...base, language: 'ar' }),
    'customer-confirm-en': mailer.buildConfirm({ ...base, urgency: 'normal', language: 'en' }),
    'customer-scheduled-fr': mailer.buildStatusChange(
        { ...base, language: 'fr', status: 'scheduled', visits: [{ at: day(3, 9.5), label: 'Diagnostic' }] },
        { statusChanged: true, addedVisits: [{ at: day(3, 9.5) }], visitsChanged: true, note: 'Je passerai avec le variateur de rechange. Merci de prévoir l’accès à l’armoire.' },
    ),
    // A second visit added while waiting for the part (no change of status)
    'customer-second-visit-ar': mailer.buildStatusChange(
        { ...base, language: 'ar', status: 'waiting_parts', visits: [{ at: day(-2, 9), label: 'Diagnostic' }, { at: day(6, 14), label: 'Montage de la carte' }] },
        { addedVisits: [{ at: day(6, 14) }], visitsChanged: true },
    ),
    // The planned visit was taken off, nothing else planned yet
    'customer-visit-removed-en': mailer.buildStatusChange({ ...base, language: 'en', status: 'in_progress', visits: [] }, { visitsChanged: true }),
    'customer-in-progress-ar': mailer.buildStatusChange({ ...base, language: 'ar', status: 'in_progress' }, { statusChanged: true }),
    'customer-done-en': mailer.buildStatusChange({ ...base, language: 'en', status: 'done' }, { statusChanged: true, note: 'The machine is running again. Thank you for your trust.' }),
    'customer-cancelled-fr': mailer.buildStatusChange({ ...base, language: 'fr', status: 'cancelled' }, { statusChanged: true }),
};

const dataUri = `data:image/png;base64,${logo.toString('base64')}`;
const index = [];
for (const [name, email] of Object.entries(emails)) {
    fs.writeFileSync(path.join(out, `${name}.html`), email.html.replace(/cid:logo/g, dataUri));
    index.push(`<li><a href="${name}.html">${name}</a> — <em>${email.subject.replace(/</g, '&lt;')}</em></li>`);
}
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>E-mails</title><h1>E-mails CNC Service</h1><ul>${index.join('')}</ul>`);
console.log(`${Object.keys(emails).length} e-mails written to ${out} (open index.html)`);
