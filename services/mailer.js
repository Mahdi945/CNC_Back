const geo = require('./geo');
const { visitsOf } = require('../models/Request');
const nodemailer = require('nodemailer');
const { mail, siteUrl } = require('../config/env');
const logo = require('./email-logo');

const enabled = Boolean(mail.user && mail.password);
const transporter = enabled
    ? nodemailer.createTransport({ service: 'gmail', auth: { user: mail.user, pass: mail.password } })
    : null;

// Same contact details and colours as the website
const SITE = {
    // One number for calls and WhatsApp
    phone: '+21699209018',
    phoneDisplay: '+216 99 209 018',
    whatsapp: '21699209018',
    email: 'cncservice.tu@gmail.com',
    linkedin: 'https://www.linkedin.com/in/cnc-tunisie-b411b5b9/',
    facebook: 'https://www.facebook.com/maintenance.tn/',
    maps: 'https://www.google.com/maps/search/?api=1&query=Bir+El+Bey+Hammam+Lif+Ben+Arous+Tunisie',
};
const C = {
    navy: '#0b1526', navy2: '#132036', page: '#eef1f6', card: '#ffffff', soft: '#f4f6fa', line: '#e3e8ef',
    text: '#0b1526', text2: '#33445c', muted: '#5b6b80', accent: '#ff8a1f', accentDeep: '#f57c00', accentSoft: '#fff1e3',
    electric: '#38bdf8', green: '#25d366', greenText: '#07210f', red: '#dc2626', redSoft: '#fdecec',
};
const FONT = "'Inter','Segoe UI',Roboto,Arial,sans-serif";
const FONT_AR = "'IBM Plex Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif";
const DISPLAY = "'Space Grotesk','Segoe UI',Roboto,Arial,sans-serif";

const esc = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const nl2br = (value) => esc(value).replace(/\r?\n/g, '<br>');

// ---------- Texts (fr / ar / en), same wording as the website ----------
const T = {
    fr: {
        dir: 'ltr',
        status: {
            new: 'Reçue', scheduled: 'Planifiée', in_progress: 'En cours',
            waiting_parts: 'En attente de pièces', done: 'Terminée', cancelled: 'Annulée',
        },
        types: {
            repair: 'Dépannage / réparation', maintenance: 'Maintenance préventive', installation: 'Installation / transfert',
            programming: 'Programmation / paramètres', retrofit: 'Reconditionnement', training: 'Formation', other: 'Autre demande',
        },
        machines: {
            cnc_lathe: 'Tour CNC', cnc_milling: 'Fraiseuse CNC', machining_center: 'Centre d’usinage', cnc_router: 'Routeur CNC',
            laser_plasma: 'Laser / plasma', press: 'Presse industrielle', injection: 'Presse à injection',
            production_line: 'Ligne de production', other: 'Autre machine',
        },
        urgency: { normal: 'Normale', urgent: 'Urgente', stopped: 'Production à l’arrêt' },
        preferred: { phone: 'Appel', whatsapp: 'WhatsApp', email: 'E-mail' },
        confirmSubject: (code) => `Votre demande ${code} a bien été reçue`,
        confirmEyebrow: 'Demande reçue',
        confirmTitle: 'Merci, votre demande est enregistrée',
        confirmBody: 'Nous avons bien reçu votre demande d’intervention. Mongi Bey l’étudie et vous recontacte rapidement.',
        confirmPreheader: 'Conservez votre numéro de suivi pour suivre l’avancement en ligne.',
        codeLabel: 'Votre numéro de suivi',
        codeHint: 'Avec ce numéro et votre e-mail ou téléphone, suivez votre demande à tout moment.',
        track: 'Suivre ma demande',
        recapTitle: 'Votre demande',
        recap: { type: 'Type', machine: 'Machine', brand: 'Marque / modèle', urgency: 'Urgence' },
        nextTitle: 'Et maintenant ?',
        next: [
            ['Pré-diagnostic', 'Mongi Bey étudie les informations et vous rappelle pour préciser le problème.'],
            ['Intervention', 'Une date est fixée avec vous ; vous la recevez par e-mail.'],
            ['Suivi en ligne', 'Chaque étape est visible avec votre numéro de suivi.'],
        ],
        urgentNote: 'Machine à l’arrêt ? Appelez directement ou envoyez des photos sur WhatsApp : c’est plus rapide.',
        updateEyebrow: 'Mise à jour de votre demande',
        statusSubject: (code, s) => `Demande ${code} : ${s}`,
        statusTitle: 'Le statut de votre demande a changé',
        statusPreheader: (s) => `Nouveau statut : ${s}.`,
        dateSubject: (code, d) => `Demande ${code} : intervention prévue le ${d}`,
        dateTitle: 'Votre intervention est planifiée',
        datePreheader: (d) => `Intervention prévue le ${d}.`,
        messageSubject: (code) => `Demande ${code} : nouveau message`,
        messageTitle: 'Nouveau message concernant votre demande',
        statusLabel: 'Statut',
        scheduledLabel: 'Date d’intervention',
        scheduledLabelMany: 'Interventions prévues',
        planSubject: (code) => `Demande ${code} : planning modifié`,
        planTitle: 'Le planning de votre intervention a changé',
        planPreheader: 'Le planning des interventions a été modifié.',
        noVisitText: 'Aucune intervention n’est prévue pour le moment : Mongi Bey vous recontacte pour fixer une date.',
        noteFrom: 'Message de Mongi Bey',
        cancelledText: 'Cette demande a été annulée. Pour toute question, contactez-nous.',
        reviewTitle: 'Votre avis compte',
        reviewText: 'L’intervention est terminée. Une minute pour dire comment elle s’est passée ? Votre avis aide d’autres entreprises à nous faire confiance.',
        reviewButton: 'Donner mon avis',
        questions: 'Une question ? Répondez à cet e-mail ou contactez Mongi Bey directement.',
        call: 'Appeler',
        whatsapp: 'WhatsApp',
        tagline: 'Réparation & maintenance de machines CNC et industrielles',
        address: 'Bir El Bey, Hammam Lif, Ben Arous — Tunisie',
        footerNote: 'Vous recevez cet e-mail suite à votre demande sur le site CNC Service.',
        site: 'Site web',
        fContact: 'Contact',
        fAddress: 'Adresse',
        fPhone: 'Tél.',
        fMail: 'E-mail',
        rights: 'Tous droits réservés.',
    },
    en: {
        dir: 'ltr',
        status: {
            new: 'Received', scheduled: 'Scheduled', in_progress: 'In progress',
            waiting_parts: 'Waiting for parts', done: 'Completed', cancelled: 'Cancelled',
        },
        types: {
            repair: 'Troubleshooting / repair', maintenance: 'Preventive maintenance', installation: 'Installation / relocation',
            programming: 'Programming / parameters', retrofit: 'Refurbishment', training: 'Training', other: 'Other request',
        },
        machines: {
            cnc_lathe: 'CNC lathe', cnc_milling: 'CNC milling machine', machining_center: 'Machining centre', cnc_router: 'CNC router',
            laser_plasma: 'Laser / plasma', press: 'Industrial press', injection: 'Injection moulding machine',
            production_line: 'Production line', other: 'Other machine',
        },
        urgency: { normal: 'Normal', urgent: 'Urgent', stopped: 'Production stopped' },
        preferred: { phone: 'Call', whatsapp: 'WhatsApp', email: 'E-mail' },
        confirmSubject: (code) => `Your request ${code} has been received`,
        confirmEyebrow: 'Request received',
        confirmTitle: 'Thank you, your request is registered',
        confirmBody: 'We have received your service request. Mongi Bey is reviewing it and will get back to you shortly.',
        confirmPreheader: 'Keep your tracking number to follow the progress online.',
        codeLabel: 'Your tracking number',
        codeHint: 'With this number and your e-mail or phone, you can follow your request at any time.',
        track: 'Track my request',
        recapTitle: 'Your request',
        recap: { type: 'Type', machine: 'Machine', brand: 'Brand / model', urgency: 'Urgency' },
        nextTitle: 'What happens next?',
        next: [
            ['Pre-diagnosis', 'Mongi Bey reviews the information and calls you back to clarify the problem.'],
            ['Visit', 'A date is agreed with you; you receive it by e-mail.'],
            ['Online tracking', 'Every step is visible with your tracking number.'],
        ],
        urgentNote: 'Machine stopped? Call directly or send photos on WhatsApp: it is faster.',
        updateEyebrow: 'Update on your request',
        statusSubject: (code, s) => `Request ${code}: ${s}`,
        statusTitle: 'Your request status has changed',
        statusPreheader: (s) => `New status: ${s}.`,
        dateSubject: (code, d) => `Request ${code}: visit scheduled for ${d}`,
        dateTitle: 'Your visit is scheduled',
        datePreheader: (d) => `Visit scheduled for ${d}.`,
        messageSubject: (code) => `Request ${code}: new message`,
        messageTitle: 'New message about your request',
        statusLabel: 'Status',
        scheduledLabel: 'Visit date',
        scheduledLabelMany: 'Scheduled visits',
        planSubject: (code) => `Request ${code}: schedule changed`,
        planTitle: 'Your visit schedule has changed',
        planPreheader: 'The visit schedule has been updated.',
        noVisitText: 'No visit is scheduled for now: Mongi Bey will contact you to set a date.',
        noteFrom: 'Message from Mongi Bey',
        cancelledText: 'This request has been cancelled. If you have any question, contact us.',
        reviewTitle: 'Your opinion matters',
        reviewText: 'The job is done. Could you take a minute to tell us how it went? Your review helps other companies trust us.',
        reviewButton: 'Leave a review',
        questions: 'A question? Reply to this e-mail or contact Mongi Bey directly.',
        call: 'Call',
        whatsapp: 'WhatsApp',
        tagline: 'Repair & maintenance of CNC and industrial machines',
        address: 'Bir El Bey, Hammam Lif, Ben Arous — Tunisia',
        footerNote: 'You receive this e-mail following your request on the CNC Service website.',
        site: 'Website',
        fContact: 'Contact',
        fAddress: 'Address',
        fPhone: 'Phone',
        fMail: 'E-mail',
        rights: 'All rights reserved.',
    },
    ar: {
        dir: 'rtl',
        status: {
            new: 'تم الاستلام', scheduled: 'تم تحديد الموعد', in_progress: 'قيد الإنجاز',
            waiting_parts: 'في انتظار قطع الغيار', done: 'تم الإنجاز', cancelled: 'ملغاة',
        },
        types: {
            repair: 'تشخيص / إصلاح', maintenance: 'صيانة وقائية', installation: 'تركيب / نقل',
            programming: 'برمجة / ضبط المعايير', retrofit: 'إعادة تأهيل', training: 'تكوين', other: 'طلب آخر',
        },
        machines: {
            cnc_lathe: 'مخرطة CNC', cnc_milling: 'آلة تفريز CNC', machining_center: 'مركز تشغيل', cnc_router: 'آلة راوتر CNC',
            laser_plasma: 'ليزر / بلازما', press: 'مكبس صناعي', injection: 'آلة حقن',
            production_line: 'خط إنتاج', other: 'آلة أخرى',
        },
        urgency: { normal: 'عادي', urgent: 'مستعجل', stopped: 'الإنتاج متوقف' },
        preferred: { phone: 'مكالمة', whatsapp: 'واتساب', email: 'بريد إلكتروني' },
        confirmSubject: (code) => `تم استلام طلبكم ${code}`,
        confirmEyebrow: 'تم استلام الطلب',
        confirmTitle: 'شكرًا، تم تسجيل طلبكم',
        confirmBody: 'لقد استلمنا طلب التدخل الخاص بكم. سيقوم منجي باي بدراسته والاتصال بكم في أقرب وقت.',
        confirmPreheader: 'احتفظوا برقم المتابعة لمتابعة تقدم طلبكم عبر الموقع.',
        codeLabel: 'رقم المتابعة',
        codeHint: 'بهذا الرقم وبريدكم الإلكتروني أو هاتفكم، تابعوا طلبكم في أي وقت.',
        track: 'متابعة طلبي',
        recapTitle: 'طلبكم',
        recap: { type: 'النوع', machine: 'الآلة', brand: 'العلامة / الطراز', urgency: 'الاستعجال' },
        nextTitle: 'ماذا بعد؟',
        next: [
            ['تشخيص أولي', 'يدرس منجي باي المعلومات ويتصل بكم لتوضيح المشكل.'],
            ['التدخل', 'يتم تحديد موعد معكم وتصلكم تفاصيله بالبريد الإلكتروني.'],
            ['المتابعة عبر الموقع', 'كل مرحلة ظاهرة برقم المتابعة.'],
        ],
        urgentNote: 'الآلة متوقفة؟ اتصلوا مباشرة أو أرسلوا صورًا على واتساب: هذا أسرع.',
        updateEyebrow: 'تحديث بخصوص طلبكم',
        statusSubject: (code, s) => `الطلب ${code}: ${s}`,
        statusTitle: 'تم تحديث حالة طلبكم',
        statusPreheader: (s) => `الحالة الجديدة: ${s}.`,
        dateSubject: (code, d) => `الطلب ${code}: موعد التدخل ${d}`,
        dateTitle: 'تم تحديد موعد التدخل',
        datePreheader: (d) => `موعد التدخل: ${d}.`,
        messageSubject: (code) => `الطلب ${code}: رسالة جديدة`,
        messageTitle: 'رسالة جديدة بخصوص طلبكم',
        statusLabel: 'الحالة',
        scheduledLabel: 'موعد التدخل',
        scheduledLabelMany: 'مواعيد التدخل',
        planSubject: (code) => `الطلب ${code}: تغيير في المواعيد`,
        planTitle: 'تم تغيير مواعيد التدخل',
        planPreheader: 'تم تحديث مواعيد التدخل.',
        noVisitText: 'لا يوجد موعد تدخل حاليًا: سيتصل بكم منجي باي لتحديد موعد.',
        noteFrom: 'رسالة من منجي باي',
        cancelledText: 'تم إلغاء هذا الطلب. لأي سؤال، اتصلوا بنا.',
        reviewTitle: 'رأيكم يهمّنا',
        reviewText: 'تمّ إنجاز التدخّل. هل تمنحوننا دقيقة لتخبرونا كيف جرى؟ رأيكم يساعد شركات أخرى على الثقة بنا.',
        reviewButton: 'أعطِ رأيك',
        questions: 'سؤال؟ أجيبوا على هذا البريد أو اتصلوا بمنجي باي مباشرة.',
        call: 'اتصال',
        whatsapp: 'واتساب',
        tagline: 'إصلاح وصيانة آلات CNC والآلات الصناعية',
        address: 'بئر الباي، حمام الأنف، بن عروس — تونس',
        footerNote: 'وصلكم هذا البريد إثر طلبكم على موقع CNC Service.',
        site: 'الموقع',
        fContact: 'اتصال',
        fAddress: 'العنوان',
        fPhone: 'الهاتف',
        fMail: 'البريد',
        rights: 'جميع الحقوق محفوظة.',
    },
};

const t = (lang) => T[lang] || T.fr;
const fmtDate = (lang, date, dateStyle) =>
    new Date(date).toLocaleString(lang === 'ar' ? 'ar-TN' : `${lang}-TN`, { dateStyle, timeStyle: 'short', hourCycle: 'h23', timeZone: 'Africa/Tunis' });
/** Numbers stay left-to-right inside Arabic text */
const ltr = (value) => `<span dir="ltr" style="unicode-bidi:isolate">${esc(value)}</span>`;

// ---------- Building blocks (tables and inline styles: what e-mail clients understand) ----------

function button(href, label, { bg = C.accent, color = C.navy, border = bg } = {}) {
    return `<a class="btn" href="${esc(href)}" target="_blank" style="display:inline-block;text-align:center;background:${bg};color:${color};border:1px solid ${border};text-decoration:none;font-weight:700;font-size:15px;line-height:20px;padding:13px 22px;border-radius:12px;margin:4px 6px 4px 0">${label}</a>`;
}

function eyebrow(text, rtl = false, color = C.accentDeep) {
    const gap = rtl ? '0 0 2px 8px' : '0 8px 2px 0';
    return `<p style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:${rtl ? 0 : 2}px;text-transform:uppercase;color:${color}">
<span style="display:inline-block;width:22px;height:2px;background:${color};vertical-align:middle;margin:${gap}"></span>${esc(text)}</p>`;
}

function title(text, font) {
    return `<h1 class="h1" style="margin:0 0 12px;font-family:${font};font-size:26px;line-height:1.25;font-weight:700;color:${C.text}">${esc(text)}</h1>`;
}

/** Grey box with label / value rows */
function infoTable(rows, align) {
    const body = rows
        .filter(([, value]) => value)
        .map(([label, value]) => `<tr>
<td class="il" width="38%" style="padding:10px 14px;color:${C.muted};font-size:13px;vertical-align:top;border-bottom:1px solid ${C.line}">${esc(label)}</td>
<td class="iv" style="padding:10px 14px;color:${C.text};font-size:14px;font-weight:600;text-align:${align};border-bottom:1px solid ${C.line};word-break:break-word">${value}</td></tr>`)
        .join('');
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="info" style="border-collapse:separate;background:${C.soft};border:1px solid ${C.line};border-radius:14px;overflow:hidden">${body}</table>`;
}

/**
 * Progress tracker like on the website: Reçue → En cours → Terminée.
 * The middle step names what is going on: in progress, a visit planned, or waiting for parts.
 */
function tracker(lang, status) {
    const L = t(lang);
    const flow = ['new', 'in_progress', 'done'];
    const middle = status === 'scheduled' || status === 'waiting_parts';
    const current = middle ? 1 : flow.indexOf(status);
    const cells = flow
        .map((s, i) => {
            const done = i < current || (i === current && s === 'done');
            const active = i === current && !done;
            const dot = done
                ? `background:${C.accent};color:${C.navy};border:2px solid ${C.accent}`
                : active
                  ? `background:${C.accentSoft};color:${C.accentDeep};border:2px solid ${C.accent}`
                  : `background:${C.card};color:#9aa8ba;border:2px solid ${C.line}`;
            const label = i === current && middle ? L.status[status] : L.status[s];
            return `<td width="33%" align="center" style="vertical-align:top;padding:0 4px">
<div style="width:30px;height:30px;line-height:30px;border-radius:50%;margin:0 auto 8px;font-size:13px;font-weight:800;${dot}">${done ? '&#10003;' : i + 1}</div>
<div style="font-size:12px;line-height:1.35;font-weight:${active || done ? 700 : 500};color:${active ? C.accentDeep : done ? C.text : C.muted}">${esc(label)}</div></td>`;
        })
        .join('');
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px">
<tr><td colspan="3" style="padding:0 16.5%"><div style="height:2px;background:${C.line};margin:15px 0 -17px"></div></td></tr>
<tr>${cells}</tr></table>`;
}

/** Tracking number card with the "track" button */
function codeCard(lang, code) {
    const L = t(lang);
    const url = `${siteUrl}/${lang}/suivi?code=${encodeURIComponent(code)}`;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;background:${C.navy};border-radius:16px">
<tr><td class="cpad" style="padding:22px 24px">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#8193ab">${esc(L.codeLabel)}</p>
<p dir="ltr" class="code" style="margin:0 0 6px;font-family:Consolas,'Courier New',monospace;font-size:30px;font-weight:800;letter-spacing:3px;color:${C.accent}">${esc(code)}</p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#b4c2d6">${esc(L.codeHint)}</p>
${button(url, esc(L.track))}
</td></tr></table>`;
}

/** Call / WhatsApp buttons to reach Mongi Bey */
function contactButtons(lang) {
    const L = t(lang);
    return `<p style="margin:26px 0 10px;color:${C.text2};font-size:14px">${esc(L.questions)}</p>
${button(`tel:${SITE.phone}`, esc(L.call), { bg: C.card, color: C.text, border: C.line })}
${button(`https://wa.me/${SITE.whatsapp}`, esc(L.whatsapp), { bg: C.green, color: C.greenText })}`;
}

/** Small uppercase heading in the footer */
const footLabel = (text) =>
    `<div style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.accent}">${esc(text)}</div>`;

/** Outlined link in the footer (website, LinkedIn, Facebook) */
const pill = (href, label) =>
    `<a href="${esc(href)}" target="_blank" style="display:inline-block;margin:0 6px 8px 0;padding:7px 14px;border:1px solid #2a3b55;border-radius:999px;color:#e8eef7;text-decoration:none;font-size:13px;font-weight:600">${label}</a>`;

/** Page around every e-mail: logo header, white card, dark footer with the contact details */
function layout(lang, inner, { preheader = '', audience = 'customer' } = {}) {
    const L = t(lang);
    const rtl = L.dir === 'rtl';
    const font = rtl ? FONT_AR : FONT;
    const align = rtl ? 'right' : 'left';
    const footerNote = audience === 'customer' ? `${esc(L.footerNote)}<br>` : '';
    return `<!doctype html>
<html lang="${lang}" dir="${L.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>CNC Service</title>
<style>
  a { color: inherit; }
  @media only screen and (max-width: 620px) {
    .outer { padding: 0 !important; }
    .wrap { border-radius: 0 !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .body { padding-top: 26px !important; padding-bottom: 24px !important; }
    .h1 { font-size: 22px !important; }
    .btn { display: block !important; margin: 8px 0 !important; }
    .info .il, .info .iv { display: block !important; width: auto !important; }
    .info .il { padding-bottom: 0 !important; border-bottom: 0 !important; font-size: 12px !important; }
    .info .iv { padding-top: 2px !important; text-align: ${align} !important; }
    .cpad { padding: 18px !important; }
    .code { font-size: 24px !important; letter-spacing: 2px !important; }
    .col { display: block !important; width: 100% !important; padding: 0 0 18px !important; }
  }
</style></head>
<body style="margin:0;padding:0;background:${C.page};font-family:${font};color:${C.text};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td class="outer" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="640" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="wrap" style="max-width:640px;margin:0 auto">

<tr><td style="height:4px;line-height:4px;font-size:0;background:${C.accent};background-image:linear-gradient(90deg,${C.accent},${C.electric});border-radius:16px 16px 0 0">&nbsp;</td></tr>
<tr><td class="px" style="background:${C.navy};padding:22px 36px">
  <table role="presentation" cellpadding="0" cellspacing="0" dir="ltr"><tr>
    <td style="vertical-align:middle;padding-right:12px"><img src="cid:logo" width="44" height="44" alt="" style="display:block;border:0"></td>
    <td style="vertical-align:middle;font-family:${DISPLAY}">
      <div style="font-size:21px;line-height:1.1;font-weight:700;color:#ffffff">CNC <span style="color:${C.accent}">Service</span></div>
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8193ab;margin-top:3px">Mongi Bey</div>
    </td>
  </tr></table>
</td></tr>

<tr><td class="px body" style="background:${C.card};padding:38px 40px 34px;text-align:${align};font-size:15px;line-height:1.65;color:${C.text2}">
${inner}
</td></tr>

<tr><td class="px" style="background:${C.navy};padding:30px 36px 8px;text-align:${align};font-size:14px;line-height:1.6;color:#b4c2d6">
  <table role="presentation" cellpadding="0" cellspacing="0" dir="ltr" style="${rtl ? 'margin-left:auto' : ''}"><tr>
    <td style="vertical-align:middle;padding-right:10px"><img src="cid:logo" width="32" height="32" alt="" style="display:block;border:0"></td>
    <td style="vertical-align:middle;font-family:${DISPLAY};font-size:17px;font-weight:700;color:#ffffff">CNC <span style="color:${C.accent}">Service</span></td>
  </tr></table>
  <p style="margin:10px 0 0;color:#8193ab;font-size:13px">${esc(L.tagline)}</p>
</td></tr>
<tr><td class="px" style="background:${C.navy};padding:22px 36px 4px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #1e2d45"><tr>
    <td class="col" width="55%" style="vertical-align:top;padding:20px ${rtl ? '0 0 0 16px' : '16px 0 0'};text-align:${align};font-size:14px;line-height:1.75;color:#b4c2d6">
      ${footLabel(L.fContact)}
      <span style="color:#8193ab">${esc(L.fPhone)}</span>&nbsp; <a href="tel:${SITE.phone}" style="color:#ffffff;text-decoration:none;font-weight:600">${ltr(SITE.phoneDisplay)}</a><br>
      <span style="color:#8193ab">WhatsApp</span>&nbsp; <a href="https://wa.me/${SITE.whatsapp}" style="color:#ffffff;text-decoration:none;font-weight:600">${ltr(SITE.phoneDisplay)}</a><br>
      <span style="color:#8193ab">${esc(L.fMail)}</span>&nbsp; <a href="mailto:${SITE.email}" style="color:#ffffff;text-decoration:none;font-weight:600">${SITE.email}</a>
    </td>
    <td class="col" width="45%" style="vertical-align:top;padding:20px 0 0;text-align:${align};font-size:14px;line-height:1.75;color:#b4c2d6">
      ${footLabel(L.fAddress)}
      <a href="${SITE.maps}" target="_blank" style="color:#ffffff;text-decoration:none">${esc(L.address)}</a>
    </td>
  </tr></table>
</td></tr>
<tr><td class="px" style="background:${C.navy};padding:6px 36px 22px;text-align:${align}">
  ${pill(`${siteUrl}/${lang}`, esc(L.site))}${pill(SITE.linkedin, 'LinkedIn')}${pill(SITE.facebook, 'Facebook')}
</td></tr>
<tr><td class="px" style="background:#08101d;padding:16px 36px;border-radius:0 0 16px 16px;text-align:${align};font-size:12px;line-height:1.6;color:#6b7d95">
  ${footerNote}&copy; ${new Date().getFullYear()} CNC Service — Mongi Bey. ${esc(L.rights)}
</td></tr>

</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

// ---------- The three e-mails (built without sending, so they can be previewed) ----------

/** Customer: confirmation right after the request, in their language. */
function buildConfirm(request) {
    const lang = request.language;
    const L = t(lang);
    const align = L.dir === 'rtl' ? 'left' : 'right';
    const font = L.dir === 'rtl' ? FONT_AR : DISPLAY;
    const brandModel = [request.machineBrand, request.machineModel].filter(Boolean).join(' · ');
    const urgent = request.urgency && request.urgency !== 'normal';
    const steps = L.next
        .map(([head, text], i) => `<tr>
<td width="34" style="vertical-align:top;padding:4px 0 12px"><div style="width:26px;height:26px;line-height:26px;border-radius:8px;text-align:center;background:${C.accentSoft};color:${C.accentDeep};font-weight:800;font-size:13px">${i + 1}</div></td>
<td style="vertical-align:top;padding:4px 10px 12px;font-size:14px;line-height:1.5"><strong style="color:${C.text}">${esc(head)}</strong><br><span style="color:${C.muted}">${esc(text)}</span></td></tr>`)
        .join('');
    const inner = `${eyebrow(L.confirmEyebrow, L.dir === 'rtl')}
${title(L.confirmTitle, font)}
<p style="margin:0">${esc(L.confirmBody)}</p>
${codeCard(lang, request.trackingCode)}
${tracker(lang, 'in_progress')}
${urgent ? `<p style="margin:22px 0 0;padding:12px 14px;border-radius:12px;background:${C.redSoft};color:#991b1b;font-size:14px;font-weight:600">&#9888;&#65039; ${esc(L.urgentNote)}</p>` : ''}
<h2 style="margin:28px 0 12px;font-family:${font};font-size:18px;color:${C.text}">${esc(L.recapTitle)}</h2>
${infoTable([
        [L.recap.type, esc(L.types[request.type] || request.type)],
        [L.recap.machine, esc(L.machines[request.machineCategory] || request.machineCategory)],
        [L.recap.brand, esc(brandModel)],
        [L.recap.urgency, esc(L.urgency[request.urgency] || request.urgency)],
    ], align)}
<h2 style="margin:28px 0 8px;font-family:${font};font-size:18px;color:${C.text}">${esc(L.nextTitle)}</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${steps}</table>
${contactButtons(lang)}`;
    return {
        to: request.email,
        replyTo: SITE.email,
        subject: L.confirmSubject(request.trackingCode),
        html: layout(lang, inner, { preheader: L.confirmPreheader }),
    };
}

/**
 * Customer: a change on their request (new status, visits added, moved or taken off, or a message).
 * @param {{ note?: string, statusChanged?: boolean, addedVisits?: {at: Date}[], visitsChanged?: boolean }} change
 */
function buildStatusChange(request, { note = '', statusChanged = false, addedVisits = [], visitsChanged = false } = {}) {
    const lang = request.language;
    const L = t(lang);
    const rtl = L.dir === 'rtl';
    const font = rtl ? FONT_AR : DISPLAY;
    const statusText = L.status[request.status] || request.status;
    const cancelled = request.status === 'cancelled';
    const closed = cancelled || request.status === 'done';
    // Visits still to come (from 3 h ago: one under way still counts)
    const upcoming = visitsOf(request).filter((v) => v.at.getTime() > Date.now() - 3 * 3600e3);
    const showVisits = !closed && upcoming.length > 0 && (visitsChanged || statusChanged);
    const dateShort = addedVisits.length ? fmtDate(lang, addedVisits[0].at, 'medium') : '';
    const heading = statusChanged ? L.statusTitle : addedVisits.length ? L.dateTitle : visitsChanged ? L.planTitle : L.messageTitle;
    const subject = statusChanged
        ? L.statusSubject(request.trackingCode, statusText)
        : addedVisits.length
          ? L.dateSubject(request.trackingCode, dateShort)
          : visitsChanged
            ? L.planSubject(request.trackingCode)
            : L.messageSubject(request.trackingCode);
    const visitRows = upcoming
        .map((v, i) => `<div style="font-family:${font};font-size:${i ? 16 : 19}px;font-weight:700;color:${C.text};margin-top:${i ? 10 : 2}px">${esc(fmtDate(lang, v.at, 'full'))}</div>${
            v.label ? `<div style="font-size:14px;color:${C.muted}">${esc(v.label)}</div>` : ''}`)
        .join('');
    const badge = `<span style="display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700;font-size:14px;${
        cancelled ? `background:${C.redSoft};color:#991b1b` : `background:${C.accentSoft};color:${C.accentDeep}`
    }">${esc(statusText)}</span>`;
    const quoteBorder = rtl ? 'border-right' : 'border-left';
    const inner = `${eyebrow(L.updateEyebrow, rtl)}
${title(heading, font)}
<p style="margin:0 0 18px;color:${C.muted};font-size:14px">${esc(L.statusLabel)} &nbsp;${badge} &nbsp;<span dir="ltr" style="font-family:Consolas,'Courier New',monospace;color:${C.text}">${esc(request.trackingCode)}</span></p>
${cancelled ? `<p style="margin:0">${esc(L.cancelledText)}</p>` : tracker(lang, request.status)}
${showVisits ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0;background:${C.accentSoft};border:1px solid #ffd8b0;border-radius:14px">
<tr><td width="56" align="center" valign="top" style="padding:16px 0 16px 16px;font-size:26px">&#128197;</td>
<td style="padding:16px 18px"><div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${C.accentDeep};font-weight:700">${esc(upcoming.length > 1 ? L.scheduledLabelMany : L.scheduledLabel)}</div>
${visitRows}</td></tr></table>` : ''}
${!closed && visitsChanged && !upcoming.length ? `<p style="margin:22px 0 0">${esc(L.noVisitText)}</p>` : ''}
${note ? `<div style="margin:22px 0 0;padding:14px 18px;background:${C.soft};${quoteBorder}:4px solid ${C.accent};border-radius:10px">
<div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${C.muted};font-weight:700;margin-bottom:6px">${esc(L.noteFrom)}</div>
<div style="color:${C.text};font-size:15px">${nl2br(note)}</div></div>` : ''}
${request.status === 'done' && statusChanged ? `<div style="margin:24px 0 0;padding:18px 20px;background:${C.accentSoft};border:1px solid #ffd8b0;border-radius:14px">
<div style="font-family:${font};font-size:17px;font-weight:700;color:${C.text}">&#11088; ${esc(L.reviewTitle)}</div>
<p style="margin:6px 0 12px;font-size:14px">${esc(L.reviewText)}</p>
${button(`${siteUrl}/${lang}/suivi?code=${encodeURIComponent(request.trackingCode)}#avis`, esc(L.reviewButton))}</div>` : ''}
<p style="margin:26px 0 0">${button(`${siteUrl}/${lang}/suivi?code=${encodeURIComponent(request.trackingCode)}`, esc(L.track), request.status === 'done' && statusChanged ? { bg: C.card, color: C.text, border: C.line } : undefined)}</p>
${contactButtons(lang)}`;
    const preheader = addedVisits.length && !closed
        ? L.datePreheader(dateShort)
        : visitsChanged && !statusChanged
          ? L.planPreheader
          : L.statusPreheader(statusText);
    return { to: request.email, replyTo: SITE.email, subject, html: layout(lang, inner, { preheader }) };
}

/** Workshop (Mongi Bey): a new request, with quick actions to call back and the photos attached. */
function buildAdmin(request, attachments = []) {
    const F = T.fr;
    const urgency = request.urgency || 'normal';
    const banner = {
        stopped: { bg: C.red, color: '#ffffff', text: '&#128721; PRODUCTION À L’ARRÊT — à traiter en priorité' },
        urgent: { bg: C.accent, color: C.navy, text: '&#9888;&#65039; DEMANDE URGENTE — fonctionnement dégradé' },
    }[urgency];
    const digits = String(request.phone || '').replace(/\D/g, '');
    const waNumber = digits.length === 8 ? `216${digits}` : digits.replace(/^00/, '');
    const brandModel = [request.machineBrand, request.machineModel].filter(Boolean).join(' · ');
    const photoCount = attachments.length;
    const preferred = F.preferred[request.preferredContact] || request.preferredContact;
    const place = geo.bestPlace(request);
    const inner = `${banner ? `<div style="margin:0 0 22px;padding:12px 16px;border-radius:12px;background:${banner.bg};color:${banner.color};font-weight:800;font-size:14px;letter-spacing:.3px">${banner.text}</div>` : ''}
${eyebrow('Nouvelle demande')}
${title(`${request.company}`, DISPLAY)}
<p style="margin:0 0 18px;color:${C.muted};font-size:14px">${esc(F.types[request.type] || request.type)} · ${esc(F.machines[request.machineCategory] || request.machineCategory)}
 &nbsp;<span style="font-family:Consolas,'Courier New',monospace;color:${C.text};font-weight:700">${esc(request.trackingCode)}</span></p>

<p style="margin:0 0 6px">
${button(`tel:${request.phone}`, 'Rappeler')}
${waNumber ? button(`https://wa.me/${waNumber}`, 'WhatsApp', { bg: C.green, color: C.greenText }) : ''}
${button(`mailto:${request.email}?subject=${encodeURIComponent(`Votre demande ${request.trackingCode}`)}`, 'Répondre par e-mail', { bg: C.card, color: C.text, border: C.line })}
${place ? button(geo.directionsUrl(place), '&#128205; Itinéraire', { bg: C.navy, color: '#ffffff' }) : ''}
</p>
<p style="margin:0 0 20px;font-size:13px;color:${C.muted}">Contact préféré du client : <strong style="color:${C.text}">${esc(preferred)}</strong></p>

<h2 style="margin:6px 0 10px;font-family:${DISPLAY};font-size:17px;color:${C.text}">Client</h2>
${infoTable([
        ['Société', esc(request.company)],
        ['Contact', esc(request.contactName)],
        ['Téléphone', `<a href="tel:${esc(request.phone)}" style="color:${C.text};text-decoration:none">${esc(request.phone)}</a>`],
        ['E-mail', `<a href="mailto:${esc(request.email)}" style="color:${C.text};text-decoration:none">${esc(request.email)}</a>`],
        ['Ville', esc(request.city)],
        ['Adresse', esc(request.address)],
        ['Localisation', place ? `<a href="${esc(geo.mapsUrl(place))}" target="_blank" style="color:${C.text}">Voir sur Google Maps</a><br><span style="font-weight:400;font-size:12px;color:${C.muted}">${esc(geo.placeNote(place))}</span>` : ''],
        ['Lien du client', request.mapsLink && geo.isMapsUrl(request.mapsLink) ? `<a href="${esc(request.mapsLink)}" target="_blank" style="color:${C.text};font-weight:400;font-size:12px">${esc(request.mapsLink)}</a>` : ''],
        ['Langue', { fr: 'Français', ar: 'Arabe', en: 'Anglais' }[request.language] || esc(request.language)],
    ], 'left')}

<h2 style="margin:24px 0 10px;font-family:${DISPLAY};font-size:17px;color:${C.text}">Machine</h2>
${infoTable([
        ['Type de demande', esc(F.types[request.type] || request.type)],
        ['Machine', esc(F.machines[request.machineCategory] || request.machineCategory)],
        ['Marque / modèle', esc(brandModel)],
        ['Commande numérique', esc(request.controller)],
        ['Code alarme', request.errorCode ? `<span style="font-family:Consolas,'Courier New',monospace;color:${C.red}">${esc(request.errorCode)}</span>` : ''],
        ['Urgence', esc(F.urgency[urgency] || urgency)],
    ], 'left')}

${request.description ? `<h2 style="margin:24px 0 10px;font-family:${DISPLAY};font-size:17px;color:${C.text}">Description</h2>
<div style="padding:14px 18px;background:${C.soft};border-left:4px solid ${C.accent};border-radius:10px;color:${C.text};font-size:15px">${nl2br(request.description)}</div>` : ''}
${photoCount ? `<p style="margin:16px 0 0;font-size:14px;color:${C.text2}">&#128247; <strong>${photoCount} photo${photoCount > 1 ? 's' : ''}</strong> en pièce jointe.</p>` : ''}

<p style="margin:28px 0 0">${button(`${siteUrl}/admin/demandes/${request._id}`, 'Ouvrir dans le tableau de bord', { bg: C.navy, color: '#ffffff' })}</p>`;
    return {
        to: mail.to,
        replyTo: request.email,
        subject: `${urgency === 'stopped' ? '[ARRÊT] ' : urgency === 'urgent' ? '[URGENT] ' : ''}Nouvelle demande ${request.trackingCode} — ${request.company}`,
        html: layout('fr', inner, {
            audience: 'admin',
            preheader: `${F.machines[request.machineCategory] || ''} · ${request.contactName || request.company} · ${request.phone}`,
        }),
        attachments,
    };
}

/** Workshop: a customer left a review (waits for approval in the admin). */
function buildReview(review, request) {
    const stars = '&#9733;'.repeat(review.rating) + `<span style="color:${C.line}">${'&#9733;'.repeat(5 - review.rating)}</span>`;
    const inner = `${eyebrow('Nouvel avis client')}
${title(`${review.name}`, DISPLAY)}
<p style="margin:0 0 16px;font-size:26px;letter-spacing:2px;color:${C.accent}">${stars}</p>
${review.comment ? `<div style="padding:14px 18px;background:${C.soft};border-left:4px solid ${C.accent};border-radius:10px;color:${C.text};font-size:15px">${nl2br(review.comment)}</div>` : `<p style="margin:0;color:${C.muted}">(sans commentaire)</p>`}
<p style="margin:18px 0 0;font-size:14px;color:${C.muted}">Demande <strong style="font-family:Consolas,'Courier New',monospace;color:${C.text}">${esc(request.trackingCode)}</strong> · ${esc(request.company)}${request.city ? ` · ${esc(request.city)}` : ''}</p>
<p style="margin:18px 0 0">L’avis n’est pas encore visible sur le site : publiez-le ou masquez-le depuis l’espace admin.</p>
<p style="margin:22px 0 0">${button(`${siteUrl}/admin/avis`, 'Voir les avis', { bg: C.navy, color: '#ffffff' })}</p>`;
    return {
        to: mail.to,
        subject: `Nouvel avis ${review.rating}/5 — ${request.company}`,
        html: layout('fr', inner, { audience: 'admin', preheader: `${review.rating}/5 · ${review.comment.slice(0, 90)}` }),
    };
}

// ---------- Sending ----------

/** Sends an e-mail. Never throws: resolves to { status: 'sent' | 'disabled' | 'failed' | 'skipped' }. */
async function send(message) {
    if (!enabled) return { status: 'disabled' };
    try {
        const info = await transporter.sendMail({
            from: `"CNC Service — Mongi Bey" <${mail.user}>`,
            ...message,
            // The logo travels inside the e-mail (shown even when images from websites are blocked)
            attachments: [...(message.attachments || []), { filename: 'cnc-service.png', content: logo, cid: 'logo' }],
        });
        console.log('E-mail sent:', info.response);
        return { status: 'sent' };
    } catch (error) {
        console.error('Error sending e-mail:', error.message);
        return { status: 'failed', error };
    }
}

/** Notifies the workshop of a new request (with the photos attached). */
function notifyAdmin(request, attachments = []) {
    if (!mail.to) return Promise.resolve({ status: 'skipped' });
    return send(buildAdmin(request, attachments));
}

/** Confirmation sent to the customer, in their language. */
function confirmCustomer(request) {
    return send(buildConfirm(request));
}

/** Tells the workshop about a new review. */
function notifyReview(review, request) {
    if (!mail.to) return Promise.resolve({ status: 'skipped' });
    return send(buildReview(review, request));
}

/** Tells the customer about a change on their request. */
function notifyStatusChange(request, change = {}) {
    return send(buildStatusChange(request, change));
}

module.exports = { enabled, notifyAdmin, confirmCustomer, notifyStatusChange, notifyReview, buildAdmin, buildConfirm, buildStatusChange, buildReview };
