# Subaluxe Booking Backend

Backend API for the Subaluxe / PAINT — Private Makeup Atelier website. Its
only job is to receive submissions from the booking form at the bottom of
`index_2.html`, validate them, store them, prevent double-bookings, and
notify both the customer and the business by email.

## Tech stack

| Piece | Choice | Why |
|---|---|---|
| Server | Node.js + Express | Matches the frontend's existing JS-based `fetch()` call and the Render deployment already referenced in the HTML |
| Database | MongoDB Atlas (free M0 tier) | Render's free web services have an **ephemeral filesystem** — anything written to disk (like a SQLite file) is wiped on every redeploy/restart/spin-down. Atlas is external and free forever, so bookings actually persist |
| Email | Nodemailer over SMTP (Gmail by default) | The business already has a Gmail address (`subaluxe@gmail.com`) in the footer; no new account/service needed |

## Project structure

```
subaluxe-backend/
├── server.js                 # entry point: loads env, connects DB, starts listening
├── app.js                    # builds the Express app (middleware + routes)
├── config/
│   └── db.js                 # MongoDB connection
├── models/
│   └── Booking.js             # booking schema/shape
├── controllers/
│   └── bookingController.js  # create / list / update-status logic
├── routes/
│   └── bookingRoutes.js      # URL → middleware → controller wiring
├── middleware/
│   ├── validateBooking.js    # server-side form validation
│   ├── adminAuth.js          # API-key guard for admin endpoints
│   ├── rateLimiter.js        # abuse protection
│   └── errorHandler.js       # consistent JSON error responses + 404s
├── utils/
│   ├── emailService.js       # confirmation + notification emails
│   ├── dateHelpers.js        # timezone-aware "is this in the past?" checks
│   └── asyncHandler.js       # forwards async errors to errorHandler
├── .env.example               # every required variable, with instructions
├── .gitignore
└── package.json
```

See **"What each file does"** below for a plain-English walkthrough of each one.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create your `.env` file

```bash
cp .env.example .env
```

Then open `.env` and fill in the four things it asks for. Each one has
step-by-step instructions written directly above it in the file:

- `MONGODB_URI` — a free MongoDB Atlas connection string (~5 min to set up)
- `EMAIL_USER` / `EMAIL_PASS` — your Gmail address + a Gmail **App Password** (~2 min)
- `ADMIN_API_KEY` — any random string you generate yourself
- `FRONTEND_URL` — where your frontend is hosted (leave blank for local testing)

Nothing will run without at least `MONGODB_URI` — the server intentionally
refuses to start without it rather than silently failing later.

### 3. Run it

```bash
npm run dev     # auto-restarts on file changes (uses nodemon)
# or
npm start       # plain node, for production
```

You should see:
```
[db] MongoDB connected: <your-cluster-host>
[email] SMTP transporter verified and ready.
[server] Listening on port 5000 (development)
```

Visit `http://localhost:5000/health` — you should get back
`{"status":"ok", ... "database":"connected"}`.

## API reference

### `POST /api/book` — public, called by the website's booking form

Request body (exactly what `index_2.html` already sends):
```json
{
  "name": "Priya Kumar",
  "phone": "+91 98765 43210",
  "email": "priya@example.com",
  "service": "Bridal Makeup",
  "date": "2026-08-15",
  "time": "10:00",
  "message": "Optional notes"
}
```
`service` must be one of: `Bridal Makeup`, `Party Makeup`, `HD Makeup`, `Mehendhi`, `Hair Style` (matching the `<select>` in the form exactly).

| Status | When | Body |
|---|---|---|
| 201 | Booked successfully | `{ "success": true, "message": "...", "booking": {...} }` |
| 400 | Missing/invalid field, or date/time in the past | `{ "success": false, "message": "...", "errors": [...] }` |
| 409 | That exact date + time is already booked | `{ "success": false, "message": "..." }` |
| 429 | More than 5 attempts from the same device in 15 min | `{ "success": false, "message": "..." }` |

### `GET /api/bookings` — admin only

Requires header `x-api-key: <your ADMIN_API_KEY>`.
Optional query filters: `?status=pending`, `?date=2026-08-15`, `?service=Mehendhi`.

```bash
curl -H "x-api-key: YOUR_ADMIN_API_KEY" https://your-backend-url/api/bookings
```

### `PATCH /api/bookings/:id` — admin only

Body: `{ "status": "confirmed" }` — one of `pending`, `confirmed`, `cancelled`, `completed`.

```bash
curl -X PATCH https://your-backend-url/api/bookings/<id> \
  -H "x-api-key: YOUR_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"confirmed"}'
```

### `GET /health` and `GET /`

Plain status checks — no auth required. Useful for Render's health checks and for confirming the backend is reachable at all.

## Deploying (Render)

The frontend already expects the backend at
`https://backend-p1-3bgv.onrender.com/api/book`, so redeploying to Render
keeps things simplest:

1. Push this backend folder to its own GitHub repo.
2. In the Render dashboard: **New → Web Service**, connect the repo.
3. Build command: `npm install`. Start command: `npm start`.
4. Under **Environment**, add every variable from your `.env` (Render's free
   tier ignores any `.env` file you commit — set these in the dashboard instead,
   and do **not** commit your real `.env`).
5. Set `FRONTEND_URL` to wherever your HTML is actually served from.
6. Deploy. Watch the logs for the three success lines shown above.

If you deploy to a **new** URL instead of reusing the old one, update the one
line in `index_2.html` that points at the backend (see next section).

## Connecting the frontend

Per your instructions, **`index_2.html` has not been modified.** The only
thing you need to check is this one line near the bottom of the file, inside
the `bookingForm` submit handler:

```js
const response = await fetch('https://backend-p1-3bgv.onrender.com/api/book', {
```

- **Testing locally?** Temporarily change it to `http://localhost:5000/api/book`.
- **Redeploying to that exact same Render URL?** Leave it as-is.
- **Deploying to a different URL?** Replace it with your new backend's URL + `/api/book`.

Everything else about the request (fields sent, response shape expected,
error handling) already matches what this backend returns — no other
frontend changes are needed.

## A couple of behaviors worth knowing about

- **Double-booking is blocked.** If someone tries to book a date+time that's
  already taken (and not cancelled), they get a clear 409 error instead of
  silently overwriting someone else's slot. This assumes one artist handling
  one appointment at a time — if Subaluxe ever has multiple artists working
  in parallel, this check in `bookingController.js` should be relaxed.
- **Past dates/times are rejected**, calculated in Indian time (Asia/Kolkata)
  regardless of which timezone the server itself runs in.
- **Email failures never block a booking.** The database write is the
  source of truth; if the confirmation/notification emails fail to send
  (bad credentials, network issue), the booking is still saved and the
  customer still sees success. Failures are logged server-side so you can
  investigate without customers being affected.
- **Rate limiting**: max 5 booking attempts per device per 15 minutes, to
  deter spam/abuse of the public form. Adjustable via `BOOKING_RATE_LIMIT_MAX`
  in `.env` without touching code.
