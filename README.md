# CNC_Back

Express + MongoDB API for the CNC Service website ([CNC_Front](https://github.com/Mahdi945/CNC_Front)).
It stores repair requests (with photos in GridFS), lets customers track them by code, e-mails Mongi Bey and the customer (FR / AR / EN), and serves the admin area.

## Run locally

Requirements: Node 20.19+, Docker Desktop.

```bash
cp .env.example .env                               # then fill in the values
docker compose up -d                               # MongoDB on localhost:27017, data in the "cnc-mongo-data" volume
npm install
npm run setup-admin -- you@example.com 'a-strong-password'   # creates the admin login in .env
npm run dev                                        # http://localhost:3000, restarts on changes
```

## Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `PORT` | Port of the API (default `3000`) |
| `MONGODB_URI` | MongoDB connection string (default `mongodb://127.0.0.1:27017/cnc`) |
| `CORS_ORIGINS` | Comma-separated website origins allowed to call the API |
| `SITE_URL` | Public URL of the website, used for links in e-mails |
| `GMAIL_USER` | Gmail account that **sends** the e-mails |
| `GMAIL_APP_PASSWORD` | App password of that account (leave empty to send no e-mails) |
| `MAIL_TO` | Address that **receives** new-request alerts (defaults to `GMAIL_USER`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` | Admin login, written by `npm run setup-admin` (changing the e-mail or password logs out every open session) |

Never commit `.env`: it is git-ignored. On Vercel, set the same variables in Project → Settings → Environment Variables (with a MongoDB Atlas URI).

## API

Public:

- `POST /api/requests` (multipart): create a request, up to 5 photos, 4 MB in total (Vercel refuses bodies over 4.5 MB; the website shrinks photos before sending). Returns the tracking code (`CNC-XXXXXX`). Rate-limited per IP; the limits are counted in MongoDB (`ratelimits` collection) so they hold on serverless hosts. At most 3 confirmation e-mails per address and day.
  - Place of the job (required): `city`, one of the 24 governorates (French names, list in `models/constants.js`), and `address` (5+ characters). The address is either checked or confirmed:
    - checked: the customer picked it from the form's OpenStreetMap suggestions (Photon, searched in the chosen governorate); the form sends `lat`, `lng` (must be in Tunisia) and `addressLabel`, stored as `place` with `source: 'search'`;
    - confirmed: not found by the search; the customer ticks a box and the form sends `addressConfirmed=true`; `place` stays empty and the workshop e-mail and admin page say the address is not checked.

    The workshop e-mail, the admin page and the export show the place with Google Maps and route links. The old site's `POST /submitForm/ajout` keeps the place optional and the city free.
- `POST /api/requests/track` `{ code, contact }`: status of a request; `contact` is the e-mail or phone used (POST so it never appears in URLs or logs).
- `GET /api/health`
- `POST /submitForm/ajout`: old form endpoint, kept for compatibility (same rate limits as the new form).

Admin (Bearer token from `POST /api/auth/login`):

- `GET /api/admin/requests`: list with filters `status` (`open` = not finished), `urgency`, `machine`, `q`, `page`
- `GET /api/admin/requests/export.csv`: same filters, for Excel
- `GET | PATCH | DELETE /api/admin/requests/:id`: PATCH changes status, visit date, notes and can e-mail the customer (on a new status, a new visit date or a message); its answer says in `notification` whether the e-mail was `sent`, `failed`, `disabled` or not needed (`none`)
- `GET /api/admin/photos/:fileId`
- `GET /api/admin/stats`: totals, by status and machine, last 30 days, average resolution time
