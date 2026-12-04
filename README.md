<div align="center">

# CNC Service — API

**Backend of the [CNC Service](https://cnc-service-tunisie.vercel.app) website: repair requests, tracking, e-mails, reviews, statistics and the admin area**

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209%20%C2%B7%20GridFS-47A248?logo=mongodb&logoColor=white)
![Zod](https://img.shields.io/badge/Validation-Zod%204-3E67B1?logo=zod&logoColor=white)
![Nodemailer](https://img.shields.io/badge/E--mail-Nodemailer%20%C2%B7%20Gmail-EA4335?logo=gmail&logoColor=white)
![Vercel](https://img.shields.io/badge/Serverless-Vercel%20fra1-000000?logo=vercel&logoColor=white)

</div>

An Express + MongoDB API that receives breakdown reports for CNC and industrial machines (with photos), lets customers follow their request with a tracking code, and e-mails both the workshop and the customer in French, Arabic or English. It also powers the admin area: requests, on-site visits, review moderation and cookie-less website statistics.

The website is in the sibling repository **[CNC_Front](https://github.com/Mahdi945/CNC_Front)**.

---

## Features

- **Repair requests** with up to 5 photos (stored in MongoDB GridFS), the urgency, the machine, the alarm code and the exact place of the job. Each request gets a tracking code such as `CNC-7K3M9Q`.
- **Tracking** by code + the customer's e-mail or phone: status, progress, planned visits and the messages written for the customer. The admin's private notes are never sent.
- **E-mails**, all HTML and responsive:
  - an alert to the workshop with buttons to call back, open WhatsApp or get directions, and the photos attached;
  - a confirmation to the customer;
  - status, visit and message updates when the admin chooses to notify the customer.
- **Admin API** behind a JWT: list, search, filter and CSV export; status, on-site visits, a message to the customer and private notes; dashboard figures; review moderation; website statistics.
- **Customer reviews** of finished jobs, one per request, checked like the tracking page and published only after approval.
- **Website statistics with no cookie and no stored IP**: a visitor is a daily salted hash, so the same person counts once a day and cannot be followed from one day to the next. The data is deleted after 13 months.
- **Built for serverless**:
  - a cached MongoDB connection, reused across invocations;
  - rate limits stored in MongoDB, so they hold across instances;
  - every write and e-mail finishes before the response is sent.
- **Hardened**:
  - Helmet, a CORS allow-list and Zod validation on every input;
  - a honeypot against bots and per-IP rate limits;
  - at most 3 confirmation e-mails per address per day;
  - `trust proxy` set for correct client IPs.

<p align="center">
  <img src="docs/emails.webp" alt="E-mails: new-request alert for the workshop, confirmation and status update for the customer" width="100%">
  <br><sub>Workshop alert · customer confirmation · status update (from <code>npm run preview-emails</code>)</sub>
</p>

## Architecture

```mermaid
flowchart LR
  W["Website<br/>(CNC_Front)"] -->|"multipart / JSON"| A
  subgraph A["Express app (app.js)"]
    direction TB
    MW["helmet · cors · rate limits<br/>zod validation · JWT (admin)"]
    R["routes/<br/>requests · auth · admin · reviews · visits"]
    MW --> R
  end
  R --> DB[("MongoDB<br/>requests · reviews · visits<br/>ratelimits · GridFS photos")]
  R --> MAIL["services/mailer.js<br/>Nodemailer → Gmail"]
```

- `app.js` builds the app and exports it. On Vercel it is the serverless handler. Locally, `server.js` starts it on a port.
- Before each request, `config/connect.js` makes sure the shared Mongoose connection is open. On the first connection it also runs one-off data migrations.
- `services/mailer.js` builds every e-mail (FR / AR / EN, logo embedded as `cid:logo`). It never throws: each send resolves to `sent`, `disabled`, `failed` or `skipped`.
- The lists of allowed values (machines, statuses, urgencies, the 24 governorates…) are in `models/constants.js`. The website keeps the same lists.

## Getting started

Requirements: **Node 20.19+** and **Docker Desktop** (for a local MongoDB).

```bash
cp .env.example .env                                   # then fill in the values
docker compose up -d                                   # MongoDB on 127.0.0.1:27017, data in the "cnc-mongo-data" volume
npm install
npm run setup-admin -- you@example.com 'a-strong-password'   # writes the admin login into .env
npm run dev                                            # http://localhost:3000, restarts on changes
```

Preview every e-mail without sending anything:

```bash
npm run preview-emails                                 # writes email-previews/*.html (open index.html)
```

> Leave `GMAIL_APP_PASSWORD` empty while developing: no e-mail is sent (`GET /api/health` shows `"mail": false`).

### Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `PORT` | Port of the API (default `3000`) |
| `MONGODB_URI` | MongoDB connection string (default `mongodb://127.0.0.1:27017/cnc`) |
| `CORS_ORIGINS` | Comma-separated website origins allowed to call the API |
| `SITE_URL` | Public URL of the website, used for links in e-mails |
| `GMAIL_USER` | Gmail account that **sends** the e-mails |
| `GMAIL_APP_PASSWORD` | App password of that account (empty = no e-mails) |
| `MAIL_TO` | Address that **receives** new requests and reviews (defaults to `GMAIL_USER`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` | The single admin login, written by `npm run setup-admin`. Changing any of them logs out every open session |
| `ADMIN_TOKEN_TTL` | How long an admin login lasts (default `12h`) |
| `VISIT_SALT` | Secret for the daily visitor hash (defaults to `JWT_SECRET`) |

Never commit `.env`: it is git-ignored.

## API

### Public

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/requests` | Create a request (multipart). See the details below. |
| `POST` | `/api/requests/track` | `{ code, contact }` → the request's public view. |
| `GET` | `/api/reviews` | Approved reviews (newest 24) with their count and average. |
| `POST` | `/api/reviews` | `{ code, contact, rating 1–5, comment, name, language }`: review of a finished request. |
| `POST` | `/api/visits` | One page view or action, for the website statistics (sent with `navigator.sendBeacon`). |
| `GET` | `/api/health` | `{ ok, mail }` |
| `POST` | `/submitForm/ajout` | The old site's form endpoint, kept for compatibility. |

<details>
<summary><b>Details of the public endpoints</b></summary>

- **`POST /api/requests`**
  - Up to 5 photos, 4 MB in total. Vercel refuses bodies over 4.5 MB, so the website shrinks photos before sending.
  - Returns the tracking code (`CNC-XXXXXX`).
  - Rate-limited per IP (8 per 15 min, 25 per day).
  - The place of the job is required: `city` must be one of the 24 governorates (French names, see `models/constants.js`), and `address` needs at least 5 characters. The address is not checked against a map; the admin page and the e-mail link to a Google Maps search of it. A point (`lat`, `lng` in Tunisia, `addressLabel`) is still accepted and stored as `place`.
- **`POST /api/requests/track`**
  - `contact` is the e-mail or the phone number used in the request.
  - It is a POST, so the code and contact never appear in URLs or logs.
  - The answer contains the status, history, visits and the messages for the customer, never the private notes.
  - Its `review` field says whether the customer may leave a review (job done and no review sent yet).
- **`POST /api/reviews`**
  - Checked like the tracking page, one review per request.
  - Saved as `pending`, and the workshop gets an e-mail.
  - Shown on the website only once approved.
- **`POST /api/visits`**
  - Body: `text/plain` JSON.
  - Robots and admin pages are ignored.
  - The country comes from Vercel's `x-vercel-ip-country` header.
  - Kept for 13 months (TTL index).

</details>

### Admin

All admin routes need `Authorization: Bearer <token>`, with the token from `POST /api/auth/login` `{ email, password }`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/auth/me` | E-mail of the logged-in admin |
| `GET` | `/api/admin/requests` | List with filters `status` (`open` = not finished), `urgency`, `machine`, `q`, `page` |
| `GET` | `/api/admin/requests/export.csv` | Same filters, as a CSV file for Excel |
| `GET` | `/api/admin/requests/:id` | One request |
| `PATCH` | `/api/admin/requests/:id` | Status, visits, message, private notes, notify the customer |
| `DELETE` | `/api/admin/requests/:id` | Delete a request and its photos |
| `GET` | `/api/admin/photos/:fileId` | A photo (streamed from GridFS) |
| `GET` | `/api/admin/stats` | Totals, by status and machine, last 30 days, average resolution time |
| `GET` | `/api/admin/traffic?days=7\|30\|90` | Website statistics, with the period before for comparison |
| `GET` | `/api/admin/reviews?status=pending\|approved\|hidden` | Reviews to moderate |
| `PATCH` · `DELETE` | `/api/admin/reviews/:id` | Approve or hide (`{ status }`), or delete a review |

<details>
<summary><b>Details of <code>PATCH /api/admin/requests/:id</code></b></summary>

- `visits: [{ at, label }]` is the whole list of on-site visits and replaces the previous one. The status `scheduled` needs a visit still to come.
- With `notifyCustomer: true`, the customer gets an e-mail when there is news for them:
  - a new status;
  - a visit added, moved or removed;
  - a message (`note`).
- The answer's `notification` field is `sent`, `failed`, `disabled` (e-mail not set up) or `none` (nothing to send).

</details>

## Project structure

```
app.js            Express app (exported for Vercel)       server.js   local start
config/           env.js (all settings) · connect.js (cached connection, one-off migrations)
middleware/       auth (JWT) · rateLimit (MongoDB store) · upload (multer, photo types and sizes)
models/           Request · Review · Visit · constants (shared lists of allowed values)
routes/           requests · auth · admin · reviews · visits · submitForm (legacy) · validation (zod)
services/         mailer (all e-mails) · photos (GridFS) · geo (Maps links) · visits (statistics) · rateLimitStore
scripts/          setup-admin · preview-emails
```

## Deployment

Deployed on **Vercel** as a Node serverless function (`vercel.json`) in the **Frankfurt (`fra1`)** region, next to a MongoDB Atlas cluster in Frankfurt and close to Tunisia.

Set the variables above in Project → Settings → Environment Variables, with an Atlas connection string. `CORS_ORIGINS` and `SITE_URL` must match the website's address.
