require('dotenv').config();

const express = require('express');
const cors = require('cors');
require('./config/connect.js');
const submitFormRoute = require('./routes/submitForm.js');

const app = express();

// Allowed front-end origins (comma-separated in CORS_ORIGINS)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:4200,https://projet-murex-delta.vercel.app')
    .split(',')
    .map((o) => o.trim());
app.use(cors({ origin: allowedOrigins }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/submitForm', submitFormRoute);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
