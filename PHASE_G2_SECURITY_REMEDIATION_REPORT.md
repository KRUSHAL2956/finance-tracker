# Phase G2 — Critical Security Remediation Report

**Date:** 2026-12-24
**Scope:** Remediate critical/high and selected medium security findings from `PHASE_G1_PRODUCTION_READINESS_AUDIT.md` (`G1-HIGH-01`, `G1-HIGH-02`, and `G1-MED-01`).

---

## 1. Findings Addressed

| Finding ID | Severity | Description | Status |
|---|---|---|---|
| `G1-HIGH-01` | High | Missing API rate limiting on authentication and AI endpoints | **Resolved (Single-Instance)** — Multi-instance distributed store remains a deployment note |
| `G1-HIGH-02` | High | AI endpoints trust client-supplied `userStats`/`transactions` and lack upstream timeout/error handling | **Resolved** |
| `G1-MED-01` (Headers) | Medium | Missing security headers (`helmet`-equivalent protections & `X-Powered-By` disabled) | **Resolved** |
| `G1-MED-01` (Password) | Medium | Missing backend minimum password length & email validation on `POST /api/auth/register` | **Resolved** |

---

## 2. Files Changed

### Created
- `backend/middleware/rateLimit.js` — Reusable in-memory sliding/fixed-window rate-limiter middleware (`createRateLimiter`).
- `backend/middleware/securityHeaders.js` — Security headers middleware (`securityHeaders`).
- `backend/tests/phaseG2.security.test.js` — 8 automated security regression tests covering headers, password/email validation, AI DB isolation, AI timeouts/errors, and rate limiting.

### Modified
- `backend/server.js` — Disabled `X-Powered-By`, mounted `securityHeaders`, and bounded JSON body parsing (`express.json({ limit: '100kb' })`).
- `backend/routes/auth.js` — Mounted `authRateLimiter` on `POST /register`, `POST /login`, and `PUT /change-password`; enforced email format regex and `password.length < 6` validation on `POST /register` before hashing/saving.
- `backend/routes/ai.js` — Mounted `aiRateLimiter` on `POST /chat` and `POST /insights`; removed trust in client-supplied `userStats` and `transactions`; added `getAuthoritativeFinancialContext(req.userId, period)` using MongoDB `Transaction` aggregation + `User.currency`; added `MAX_MESSAGE_LENGTH = 1000` and `VALID_PERIODS` validation; added `AbortController` upstream timeout (`GROQ_TIMEOUT_MS || 10000`) and safe HTTP `503`/`504`/`429`/`502` error mapping.

---

## 3. Dependencies Added or Changed

- **No npm packages were added or modified.**
- The build/test environment has no outbound access to `registry.npmjs.org` (`EAI_AGAIN`), so `express-rate-limit` and `helmet` could not be installed. Equivalent, zero-dependency Express middlewares (`backend/middleware/rateLimit.js` and `backend/middleware/securityHeaders.js`) were implemented with standard headers and tested directly.

---

## 4. Rate-Limit Configuration

Implemented in `backend/middleware/rateLimit.js` (`createRateLimiter({ windowMs, max, message, keyGenerator })`):
- **Auth Rate Limiter (`backend/routes/auth.js`):**
  - Applied to `POST /api/auth/register`, `POST /api/auth/login`, and `PUT /api/auth/change-password`.
  - Window: `15 * 60 * 1000` ms (15 minutes).
  - Max requests: `Number(process.env.AUTH_RATE_LIMIT_MAX) || 25` per `req.ip` (relying on `app.set('trust proxy', 1)` in `backend/server.js` so client-spoofed `X-Forwarded-For` headers beyond the trusted proxy hop are not blindly trusted).
- **AI Rate Limiter (`backend/routes/ai.js`):**
  - Applied to `POST /api/ai/chat` and `POST /api/ai/insights`.
  - Window: `15 * 60 * 1000` ms (15 minutes).
  - Max requests: `Number(process.env.AI_RATE_LIMIT_MAX) || 30` keyed by `req.userId || req.ip`.
- **Headers & Response:**
  - Sets `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, and (on `429`) `Retry-After`.
  - Returns HTTP `429` JSON: `{ success: false, message }`.
  - Unrelated routes (`/api/health`, `/api/transactions`, `/api/goals`) remain unaffected.

**Distributed / Multi-Instance Behavior:**
The limiter uses an in-memory `Map` with periodic expired-entry pruning. In single-instance deployments this enforces limits accurately; in horizontally scaled / multi-instance serverless deployments (e.g., multiple Vercel/Render workers), each instance tracks its own counter. A Redis-backed store should be adopted if strict global rate limiting across multiple instances is required.

---

## 5. AI Data-Isolation Changes

Implemented in `backend/routes/ai.js` (`getAuthoritativeFinancialContext(req.userId, period)`):
- Client-supplied `req.body.userStats` and `req.body.transactions` are **completely ignored**.
- Financial totals (`totalTransactions`, `totalIncome`, `totalExpenses`, `netBalance`, `savingsRate`) and `topExpenseCategories` (top 5 expense categories) are aggregated directly from MongoDB `Transaction` documents scoped to `userId: new mongoose.Types.ObjectId(req.userId)`, using integer minor-unit arithmetic (`Math.round(amount * 100)`) consistent with Phase B/E rules.
- Currency is read from `User.findById(req.userId).select('currency').lean()`.
- Users with 0 transactions produce clean `0.00` / `'0.0'` / `'None recorded'` context without division-by-zero or `NaN`.
- Input validation:
  - `POST /api/ai/chat`: requires non-empty string `message` with `trimmedMessage.length <= 1000`, otherwise returns `400`.
  - `POST /api/ai/insights`: validates `period` against `['week', 'month', 'lastMonth', 'year', 'all']`, otherwise returns `400`.
  - Request JSON body size is capped globally at `100kb` in `backend/server.js`.

---

## 6. AI Timeout and Error-Handling Behavior

Implemented in `backend/routes/ai.js` (`callGroqWithTimeout`):
- Uses `AbortController` with `GROQ_TIMEOUT_MS` (default `10000` ms, minimum `100` ms) and clears the timer in `finally`.
- No automatic retry loops are performed, preventing cost amplification on upstream failures.
- Error mapping (never returns HTTP `200` on failure and never leaks `GROQ_API_KEY` or stack traces):
  - Missing `GROQ_API_KEY` -> `503 { success: false, message: 'AI service is not configured' }`
  - `AbortError` timeout -> `504 { success: false, message: 'AI service request timed out' }`
  - Upstream HTTP `429` -> `429 { success: false, message: 'AI service rate limit exceeded. Please try again later.' }`
  - Other upstream `!response.ok` or network failure -> `502 { success: false, message: ... }`

---

## 7. Security Header Configuration

Implemented in `backend/server.js` and `backend/middleware/securityHeaders.js`:
- `app.disable('x-powered-by')` removes framework fingerprinting.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: no-referrer`
- `X-DNS-Prefetch-Control: off`
- `X-Download-Options: noopen`
- `X-Permitted-Cross-Domain-Policies: none`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: cross-origin` (explicitly allows cross-origin API responses to the Vercel frontend)
- `Content-Security-Policy`: `"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:"`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `NODE_ENV === 'production'`.

---

## 8. Password Validation Behavior

Implemented in `backend/routes/auth.js` (`POST /api/auth/register`):
- Validates `email` against `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` after trimming; rejects invalid emails with `400 { message: 'Please enter a valid email address' }`.
- Enforces `typeof password === 'string' && password.length >= 6` before hashing or saving; rejects shorter/invalid passwords with `400 { message: 'Password must be at least 6 characters' }`.
- Existing `PUT /api/auth/change-password` validation (`>= 6` characters, current password verification, and revocation of other sessions) was preserved intact.

---

## 9. Tests and Actual Results

| Check | Command / Scope | Result |
|---|---|---|
| **Phase G2 Security Tests** | `node --test backend/tests/phaseG2.security.test.js` (isolated `mongod` on `127.0.0.1:27099`, mocked `globalThis.fetch`) | **8/8 passed** (0 failed, 0 skipped) |
| **Phase A–E Backend & Utility Tests** | `node --test phaseA.security.test.js phaseB.validation.test.js phaseB.calculations.test.mjs phaseB.remediation.test.mjs phaseC.core.test.js phaseC.importExport.test.mjs phaseE.performance.test.js` | **35/35 passed** (0 failed, 0 skipped) |
| **Backend Syntax Checks** | `node -c` on `server.js`, `rateLimit.js`, `securityHeaders.js`, `auth.js`, `ai.js` | **5/5 passed** |
| **Frontend Jest Tests** | `cd frontend && npm test -- --watchAll=false` | **9 suites, 14/14 tests passed** |
| **Frontend Production Build** | `cd frontend && npm run build` | **Compiled successfully** (`main.a7a4b445.js` 66.57 kB gzip) |

---

## 10. Remaining Risks and Limitations

1. **Multi-Instance Rate Limiting:** In-memory rate limiting is per server process; if deployed across multiple concurrent backend instances, a shared Redis store is needed for strict global enforcement.
2. **Deferred Phase G1 Findings (Out of Phase G2 Scope):**
   - `G1-MED-02`: Environment variable / CI alignment checks.
   - `G1-MED-03`: Structured logging & privacy/terms disclosure.
   - `G1-LOW-01`: Unused dependency cleanup (`typescript`, `jsonwebtoken`).
   - Online `npm audit` and live production browser inspection remain unverified in the offline sandbox.
3. **Deployment Actions Required:** Deploy the updated backend to production (Render/host) and verify `AUTH_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_MAX`, `GROQ_TIMEOUT_MS`, and `GROQ_API_KEY` are configured as desired.

