# CNC_Back

Express + MongoDB backend for the CNC Service site ([CNC_Front](https://github.com/Mahdi945/CNC_Front)).
Each contact-form submission is saved in MongoDB and (optionally) e-mailed.

## Run locally

Requirements: Node 18+, Docker Desktop.

```bash
cp .env.example .env        # then fill in the values
docker compose up -d        # starts MongoDB on localhost:27017 (data kept in the "cnc-mongo-data" volume)
npm install
npm start                   # http://localhost:3000
```

## Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `PORT` | Port of the API (default `3000`) |
| `MONGODB_URI` | MongoDB connection string (default `mongodb://127.0.0.1:27017/cnc`) |
| `CORS_ORIGINS` | Comma-separated front-end origins allowed to call the API |
| `GMAIL_USER` | Gmail account that **sends** the notification e-mail |
| `GMAIL_APP_PASSWORD` | App password of that Gmail account (leave empty to disable e-mails) |
| `MAIL_TO` | Address that **receives** the notification (defaults to `GMAIL_USER`) |

Never commit `.env`: it is git-ignored. On Vercel, set these in Project → Settings → Environment Variables.

## API

- `POST /submitForm/ajout` – save a submission (`nomSociete`, `telephone`, `email`, `typeMachine`, `refMachine` required; `adresseSociete`, `descriptionPanne` optional)
- `GET /submitForm` – list submissions, newest first
