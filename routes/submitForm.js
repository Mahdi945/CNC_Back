const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const SubmitForm = require('../models/submitForm.js');

// Configuration du transporter Nodemailer (optionnel : seulement si les identifiants sont définis dans .env)
const mailEnabled = Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
const transporter = mailEnabled
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.GMAIL_USER,
            pass: process.env.GMAIL_APP_PASSWORD
        }
    })
    : null;

const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Route POST pour l'ajout d'une soumission de formulaire
router.post('/ajout', async (req, res) => {
    const { nomSociete, telephone, email, adresseSociete, typeMachine, refMachine, descriptionPanne } = req.body;

    // 1. Enregistrement dans MongoDB
    let saved;
    try {
        saved = await SubmitForm.create({
            nomSociete, telephone, email, adresseSociete, typeMachine, refMachine, descriptionPanne
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: error.message });
        }
        console.error('Error saving submission:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }

    // 2. Envoi de l'e-mail (une erreur d'envoi ne fait pas échouer la soumission)
    if (mailEnabled) {
        try {
            const info = await transporter.sendMail({
                from: process.env.GMAIL_USER,
                to: process.env.MAIL_TO || process.env.GMAIL_USER,
                subject: 'Nouvelle soumission de formulaire',
                html: `
                    <p><strong>Nom de la société:</strong> ${escapeHtml(nomSociete)}</p>
                    <p><strong>Le numéro de telephone:</strong> ${escapeHtml(telephone)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
                    <p><strong>Adresse:</strong> ${escapeHtml(adresseSociete)}</p>
                    <p><strong>Type de machine:</strong> ${escapeHtml(typeMachine)}</p>
                    <p><strong>Référence de la machine:</strong> ${escapeHtml(refMachine)}</p>
                    <p><strong>Description de la panne:</strong> ${escapeHtml(descriptionPanne)}</p>
                `
            });
            console.log('E-mail sent:', info.response);
        } catch (error) {
            console.error('Error sending email (submission was still saved):', error.message);
        }
    }

    res.status(200).json({ message: 'Formulaire ajouté avec succès', id: saved._id });
});

// Route GET pour lister les soumissions (les plus récentes d'abord)
router.get('/', async (req, res) => {
    try {
        const submissions = await SubmitForm.find().sort({ createdAt: -1 });
        res.json(submissions);
    } catch (error) {
        console.error('Error listing submissions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Export du routeur pour utilisation dans d'autres parties de l'application
module.exports = router;
