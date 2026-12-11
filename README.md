# Wedding Crowdfunding Platform

A personalised wedding contribution site for India: guests pay by **UPI QR**, submit the UTR, and the couple **manually verifies** each payment. Approved contributions feed a public leaderboard. No payment gateway, no donor accounts.

Stack: Next.js 15 (App Router) · TypeScript · Tailwind · MongoDB Atlas + Mongoose · Zod · JWT cookie sessions (jose) + bcrypt · Vercel.

## Quick start

```bash
npm install
cp .env.example .env.local      # fill in the values (see below)
npm run dev                      # http://localhost:3000
```

### Environment variables

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string (server only) |
| `MONGODB_DB_NAME` | Database name. **Use a different one for production** (e.g. `wedding_fund_prod`) |
| `AUTH_SECRET` | ≥ 32 random chars: `openssl rand -base64 48` |
| `NEXT_PUBLIC_APP_URL` | Public site URL |
| `ADMIN_BOOTSTRAP_SECRET` | ≥ 16 random chars; used once to create the first super admin |

Never prefix secrets with `NEXT_PUBLIC_`.

### MongoDB Atlas
1. Create a free M0 cluster and a database user.
2. Network Access: for Vercel, allow `0.0.0.0/0` (Vercel has no fixed IPs) and rely on a strong DB password, or use Atlas's Vercel integration / Private Link on paid tiers.
3. Copy the connection string into `MONGODB_URI`. Indexes (including unique donation ID / UTR) are created automatically on first connection.
4. Atlas is a replica set, so approval/reject/refund + audit entry run in a real transaction. (On a standalone local `mongod` the code falls back to guarded atomic updates.)

### Create the first super admin (bootstrap)
With the app running and `ADMIN_BOOTSTRAP_SECRET` set:

```bash
curl -X POST http://localhost:3000/api/admin/bootstrap \
  -H "Content-Type: application/json" \
  -H "x-bootstrap-secret: $ADMIN_BOOTSTRAP_SECRET" \
  -d '{"name":"Site Admin","email":"you@example.com","password":"a-long-strong-password"}'
```

It only works while **no admin exists**, then returns 404 forever. Afterwards remove/rotate `ADMIN_BOOTSTRAP_SECRET`. Sign in at `/admin/login`, then create the couple's accounts under **Admins**.

### First-time configuration (Admin → Settings)
Couple names, date, message, UPI ID, **upload the UPI QR** (preview shown before saving; scan it with your own UPI app first), min/max, suggested amounts, target. Until a UPI ID or QR is set, `/contribute` shows "closed".

## How it works
- Guest picks **named** or **anonymous**, enters amount, sees QR + UPI ID (+ "Open my UPI app" deep link on mobile), pays, submits UTR → donation saved as `pending` with an ID like `DON-2027-000001`.
- Pending donations are never public. An admin checks the UPI app/bank statement, then **Approve** or **Reject (reason required)**. Verified donations immediately appear in totals, leaderboard and recent feed. A verified one can later be marked **Refunded** (reason required) and drops out of all public numbers.
- The site never auto-verifies anything from user input; `payment_status` is server-controlled.
- Leaderboard: named donors grouped by normalized name (trim + case-fold, no fuzzy matching), ranked by cumulative verified total; ties go to whoever reached it first. Same-name different people: open a donation in admin and give it an **identity tag** (apply to each donation of that person). Anonymous gifts count toward totals and appear individually as "Anonymous".
- The leaderboard page polls every 20 s (plain HTTP polling).

## Design decisions worth knowing
- **Amounts are integer paise** end to end; parsed from strings (no float math).
- **Idempotency:** the form sends a per-session key; double-clicks/retries return the original donation. Duplicate UTRs per campaign are rejected (unique index).
- **Anonymous privacy:** schema accepts no identity fields (unknown fields rejected), nothing stored; rate limiting stores only a salted hash of the IP in short-lived TTL buckets and is never tied to a donation.
- **QR storage:** the image is stored in MongoDB (`assets`, ≤ 1 MB, magic-byte checked) and served from `/api/qr`, so uploads work on Vercel without extra object storage.
- **Roles:** `super_admin` (everything + admin accounts + audit log) and `admin` (couple: donations, verification, settings, export). The last active super admin can't be demoted/deactivated. Role/active state is re-read from the DB on every request, so deactivation is immediate.
- **Security:** bcrypt (cost 12), HTTP-only SameSite=Lax cookies (8 h), same-origin check on all mutating requests (CSRF), Zod validation, text sanitised + React-escaped, CSV formula-injection neutralised, security headers, login/bootstrap/donation rate limits, append-only audit log (update/delete blocked at the model layer).
- UI components are hand-written Tailwind in the shadcn style (no shadcn CLI step needed); swap in shadcn/ui components later if you like.

## Scripts
```bash
npm run dev | build | start
npm run typecheck
npm test            # unit tests + integration tests
```
Integration tests (`tests/integration`) need MongoDB: set `MONGODB_TEST_URI` to a throwaway database, or let `mongodb-memory-server` download a mongod binary. Without either they are **skipped**, not failed. They cover lifecycle, concurrent approval, refunds, leaderboard aggregation/ties/pagination, anonymous privacy, role protection and audit immutability.

## Deploy to Vercel
1. Push to GitHub, import the repo in Vercel (framework auto-detected).
2. Add the five environment variables (production DB name different from dev).
3. Deploy, attach your domain (HTTPS is automatic).
4. Run the bootstrap `curl` against the production URL, then rotate/remove `ADMIN_BOOTSTRAP_SECRET`.
5. Sign in, configure settings + QR, then make a real small test donation end to end (submit → approve → check leaderboard → refund).

## API summary
Public: `GET /api/campaign`, `/api/stats`, `/api/leaderboard?page&limit`, `/api/donations/recent`, `POST /api/donations`, `GET /api/qr`.
Admin (session required): `POST /api/admin/login|logout`, `GET /api/admin/me|stats|settings|audit-logs|export|users`, `GET /api/admin/donations[/:id]`, `PATCH /api/admin/donations/:id/approve|reject|refund|note|identity`, `PATCH /api/admin/settings`, `POST /api/admin/qr-upload`, `POST /api/admin/users`, `PATCH /api/admin/users/:id`. Responses are `{ success, data, message }` / `{ success:false, error }`.

## Not included (per PRD)
Payment gateways, automated UPI verification, donor accounts, countdown/animations/analytics/themes (P2).
