const nodemailer = require('nodemailer');
const { mail, siteUrl } = require('../config/env');

const enabled = Boolean(mail.user && mail.password);
const transporter = enabled
    ? nodemailer.createTransport({ service: 'gmail', auth: { user: mail.user, pass: mail.password } })
    : null;

const esc = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const nl2br = (value) => esc(value).replace(/\r?\n/g, '<br>');

// ---------- Labels (fr / ar / en) ----------
const T = {
    fr: {
        dir: 'ltr',
        brand: 'CNC Service — Mongi Bey',
        status: {
            new: 'Reçue', scheduled: 'Intervention planifiée', in_progress: 'En cours',
            waiting_parts: 'En attente de pièces', done: 'Terminée', cancelled: 'Annulée',
        },
        confirmSubject: (code) => `Votre demande ${code} a bien été reçue`,
        confirmTitle: 'Merci, votre demande est enregistrée',
        confirmBody: 'Nous avons bien reçu votre demande d’intervention. Mongi Bey l’étudie et vous recontacte rapidement.',
        codeLabel: 'Votre numéro de suivi',
        track: 'Suivre ma demande',
        statusSubject: (code, s) => `Demande ${code} : ${s}`,
        statusTitle: 'Le statut de votre demande a changé',
        statusLabel: 'Nouveau statut',
        currentStatusLabel: 'Statut actuel',
        dateSubject: (code, d) => `Demande ${code} : intervention prévue le ${d}`,
        dateTitle: 'La date de votre intervention a été mise à jour',
        messageSubject: (code) => `Demande ${code} : nouveau message`,
        messageTitle: 'Nouveau message concernant votre demande',
        scheduledLabel: 'Date prévue',
        noteLabel: 'Message',
        footer: 'Bir El Bey, Hammam Lif, Ben Arous — Tunisie · Tél. +216 98 209 018 · WhatsApp +216 99 209 018',
    },
    en: {
        dir: 'ltr',
        brand: 'CNC Service — Mongi Bey',
        status: {
            new: 'Received', scheduled: 'Visit scheduled', in_progress: 'In progress',
            waiting_parts: 'Waiting for parts', done: 'Completed', cancelled: 'Cancelled',
        },
        confirmSubject: (code) => `Your request ${code} has been received`,
        confirmTitle: 'Thank you, your request is registered',
        confirmBody: 'We have received your service request. Mongi Bey is reviewing it and will get back to you shortly.',
        codeLabel: 'Your tracking number',
        track: 'Track my request',
        statusSubject: (code, s) => `Request ${code}: ${s}`,
        statusTitle: 'Your request status has changed',
        statusLabel: 'New status',
        currentStatusLabel: 'Current status',
        dateSubject: (code, d) => `Request ${code}: visit scheduled for ${d}`,
        dateTitle: 'The date of your visit has been updated',
        messageSubject: (code) => `Request ${code}: new message`,
        messageTitle: 'New message about your request',
        scheduledLabel: 'Scheduled for',
        noteLabel: 'Message',
        footer: 'Bir El Bey, Hammam Lif, Ben Arous — Tunisia · Tel. +216 98 209 018 · WhatsApp +216 99 209 018',
    },
    ar: {
        dir: 'rtl',
        brand: 'CNC Service — منجي باي',
        status: {
            new: 'تم الاستلام', scheduled: 'تم تحديد موعد التدخل', in_progress: 'قيد الإنجاز',
            waiting_parts: 'في انتظار قطع الغيار', done: 'تم الإنجاز', cancelled: 'ملغاة',
        },
        confirmSubject: (code) => `تم استلام طلبكم ${code}`,
        confirmTitle: 'شكرًا، تم تسجيل طلبكم',
        confirmBody: 'لقد استلمنا طلب التدخل الخاص بكم. سيقوم منجي باي بدراسته والاتصال بكم في أقرب وقت.',
        codeLabel: 'رقم المتابعة',
        track: 'متابعة طلبي',
        statusSubject: (code, s) => `الطلب ${code}: ${s}`,
        statusTitle: 'تم تحديث حالة طلبكم',
        statusLabel: 'الحالة الجديدة',
        currentStatusLabel: 'الحالة الحالية',
        dateSubject: (code, d) => `الطلب ${code}: موعد التدخل ${d}`,
        dateTitle: 'تم تحديث موعد التدخل',
        messageSubject: (code) => `الطلب ${code}: رسالة جديدة`,
        messageTitle: 'رسالة جديدة بخصوص طلبكم',
        scheduledLabel: 'الموعد المحدد',
        noteLabel: 'رسالة',
        footer: 'بئر الباي، حمام الأنف، بن عروس — تونس · الهاتف ⁦+216 98 209 018⁩ · واتساب ⁦+216 99 209 018⁩',
    },
};

const t = (lang) => T[lang] || T.fr;

function layout(lang, inner) {
    const L = t(lang);
    return `<!doctype html><html lang="${lang}" dir="${L.dir}"><body style="margin:0;background:#eef2f6;font-family:Segoe UI,Arial,sans-serif;color:#0f1c2e">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0b1526;color:#ffffff;padding:20px 28px;font-size:18px;font-weight:700">
<span style="color:#ff8a1f">&#9679;</span> ${esc(L.brand)}</td></tr>
<tr><td style="padding:28px;text-align:${L.dir === 'rtl' ? 'right' : 'left'};font-size:15px;line-height:1.6">${inner}</td></tr>
<tr><td style="padding:16px 28px;background:#f5f7fa;color:#5b6b80;font-size:12px;text-align:center">${esc(L.footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

function codeBlock(lang, code) {
    const L = t(lang);
    const url = `${siteUrl}/${lang}/suivi?code=${encodeURIComponent(code)}`;
    return `<p style="margin:20px 0 6px;color:#5b6b80;font-size:13px">${esc(L.codeLabel)}</p>
<p style="margin:0 0 20px;font-size:26px;font-weight:800;letter-spacing:2px;color:#0b1526">${esc(code)}</p>
<a href="${url}" style="display:inline-block;background:#ff8a1f;color:#0b1526;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">${esc(L.track)}</a>`;
}

const LABELS_ADMIN = {
    type: 'Type de demande',
    machineCategory: 'Machine',
    machineBrand: 'Marque',
    machineModel: 'Modèle / référence',
    controller: 'Commande numérique',
    errorCode: 'Code alarme',
    urgency: 'Urgence',
    company: 'Société',
    contactName: 'Contact',
    phone: 'Téléphone',
    email: 'E-mail',
    city: 'Ville',
    address: 'Adresse',
    preferredContact: 'Contact préféré',
    language: 'Langue',
};

/** Sends an e-mail. Never throws: resolves to { status: 'sent' | 'disabled' | 'failed' | 'skipped' }. */
async function send(options) {
    if (!enabled) return { status: 'disabled' };
    try {
        const info = await transporter.sendMail({ from: `"CNC Service" <${mail.user}>`, ...options });
        console.log('E-mail sent:', info.response);
        return { status: 'sent' };
    } catch (error) {
        console.error('Error sending e-mail:', error.message);
        return { status: 'failed', error };
    }
}

const fmtDate = (lang, date, dateStyle) =>
    new Date(date).toLocaleString(lang === 'ar' ? 'ar-TN' : `${lang}-TN`, { dateStyle, timeStyle: 'short', timeZone: 'Africa/Tunis' });

/** Notifies the workshop of a new request (with the photos attached). */
function notifyAdmin(request, attachments = []) {
    if (!mail.to) return Promise.resolve({ status: 'skipped' });
    const urgent = request.urgency !== 'normal';
    const rows = Object.entries(LABELS_ADMIN)
        .filter(([key]) => request[key])
        .map(([key, label]) =>
            `<tr><td style="padding:6px 10px;color:#5b6b80;white-space:nowrap">${label}</td><td style="padding:6px 10px;font-weight:600">${esc(request[key])}</td></tr>`)
        .join('');
    const inner = `<h2 style="margin:0 0 6px">${urgent ? '🔴 ' : ''}Nouvelle demande ${esc(request.trackingCode)}</h2>
<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px">${rows}</table>
${request.description ? `<p style="margin:0 0 6px;color:#5b6b80">Description</p><p style="margin:0 0 16px">${nl2br(request.description)}</p>` : ''}
<a href="${siteUrl}/admin/demandes/${request._id}" style="display:inline-block;background:#0b1526;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Ouvrir dans le tableau de bord</a>`;
    return send({
        to: mail.to,
        replyTo: request.email,
        subject: `${urgent ? '[URGENT] ' : ''}Nouvelle demande ${request.trackingCode} — ${request.company}`,
        html: layout('fr', inner),
        attachments,
    });
}

/** Confirmation sent to the customer, in their language. */
function confirmCustomer(request) {
    const L = t(request.language);
    const inner = `<h2 style="margin:0 0 10px">${esc(L.confirmTitle)}</h2><p style="margin:0">${esc(L.confirmBody)}</p>${codeBlock(request.language, request.trackingCode)}`;
    return send({ to: request.email, subject: L.confirmSubject(request.trackingCode), html: layout(request.language, inner) });
}

/**
 * Tells the customer about a change on their request: a new status, a new visit date, or a message.
 * @param {{ note?: string, statusChanged?: boolean, dateChanged?: boolean }} change
 */
function notifyStatusChange(request, { note = '', statusChanged = false, dateChanged = false } = {}) {
    const lang = request.language;
    const L = t(lang);
    const statusText = L.status[request.status] || request.status;
    const showDate = request.scheduledAt && (request.status === 'scheduled' || dateChanged);
    const title = statusChanged ? L.statusTitle : dateChanged ? L.dateTitle : L.messageTitle;
    const subject = statusChanged
        ? L.statusSubject(request.trackingCode, statusText)
        : dateChanged && request.scheduledAt
          ? L.dateSubject(request.trackingCode, fmtDate(lang, request.scheduledAt, 'medium'))
          : L.messageSubject(request.trackingCode);
    const inner = `<h2 style="margin:0 0 10px">${esc(title)}</h2>
<p style="margin:0"><span style="color:#5b6b80">${esc(statusChanged ? L.statusLabel : L.currentStatusLabel)} :</span> <strong style="color:#ff8a1f">${esc(statusText)}</strong></p>
${showDate ? `<p style="margin:12px 0 0"><span style="color:#5b6b80">${esc(L.scheduledLabel)} :</span> <strong>${esc(fmtDate(lang, request.scheduledAt, 'full'))}</strong></p>` : ''}
${note ? `<p style="margin:16px 0 4px;color:#5b6b80">${esc(L.noteLabel)}</p><p style="margin:0">${nl2br(note)}</p>` : ''}
${codeBlock(lang, request.trackingCode)}`;
    return send({ to: request.email, subject, html: layout(lang, inner) });
}

module.exports = { enabled, notifyAdmin, confirmCustomer, notifyStatusChange };
