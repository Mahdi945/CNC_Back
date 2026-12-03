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
  - Place of the job (required): `city`, one of the 24 governorates (French names, list in `models/constants.js`), and `address` (5+ characters). The website builds the address from three fields: street number (optional), street and town, e.g. `14 Rue Socrate, Bir El Bey`. It is not checked against a map; the admin page and the e-mail link to a Google Maps search of it. A point (`lat`, `lng` in Tunisia, `addressLabel`) is still accepted and stored as `place` if sent.

    The workshop e-mail, the admin page and the export show the place with Google Maps and route links. The old site's `POST /submitForm/ajout` keeps the place optional and the city free.
- `POST /api/requests/track` `{ code, contact }`: status of a request, with its history and the messages written for the customer (never the private notes); `contact` is the e-mail or phone used (POST so it never appears in URLs or logs). A new request starts "in progress". Its `review` field says whether the customer may leave a review (job done, none sent yet).
- `POST /api/reviews` `{ code, contact, rating 1–5, comment, name, language }`: review of a finished request, checked like the tracking page, one per request. Saved as `pending`; the workshop gets an e-mail. Shown on the website only once approved.
- `GET /api/reviews`: approved reviews (newest 24) with their count and average.
- `POST /api/visits`: website statistics, sent with `navigator.sendBeacon` (text/plain JSON). No cookie and no IP stored: a visitor is a hash of IP + browser + day with a secret (`VISIT_SALT`, or `JWT_SECRET` if not set), so the same person counts once a day and cannot be followed from day to day. Robots and admin pages are ignored; the country comes from Vercel's `x-vercel-ip-country` header. Kept 13 months (TTL index).
- `GET /api/health`
- `POST /submitForm/ajout`: old form endpoint, kept for compatibility (same rate limits as the new form).

Admin (Bearer token from `POST /api/auth/login`):

- `GET /api/admin/requests`: list with filters `status` (`open` = not finished), `urgency`, `machine`, `q`, `page`
- `GET /api/admin/requests/export.csv`: same filters, for Excel
- `GET | PATCH | DELETE /api/admin/requests/:id`: PATCH changes status, visits (`visits: [{ at, label }]`, the whole list; "scheduled" needs one to come), notes and can e-mail the customer (on a new status, a visit added, moved or taken off, or a message); its answer says in `notification` whether the e-mail was `sent`, `failed`, `disabled` or not needed (`none`)
- `GET /api/admin/photos/:fileId`
- `GET /api/admin/stats`: totals, by status and machine, last 30 days, average resolution time
- `GET /api/admin/traffic?days=7|30|90`: website visitors, page views, sources, pages, countries, devices, languages, hours, contact clicks, form funnel, requests and the request rate (counted visitors who sent the form, out of counted visitors), with the period before for comparison
- `GET /api/admin/reviews?status=pending|approved|hidden`, `PATCH /api/admin/reviews/:id` `{ status }`, `DELETE /api/admin/reviews/:id`: review moderation
