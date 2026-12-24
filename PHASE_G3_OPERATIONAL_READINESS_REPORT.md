# Phase G3 — Privacy, Logging & Operational Readiness Report

**Date:** 2026-12-24
**Scope:** Remediate `G1-MED-02`, `G1-MED-03`, and `G1-LOW-01` from `PHASE_G1_PRODUCTION_READINESS_AUDIT.md`, and establish operational resilience & recovery documentation.

---

## 1. Files Changed

### Created
- `backend/utils/logger.js` — Zero-dependency structured JSON logger (`error`, `warn`, `info`, `debug`) with log-injection sanitization and sensitive-field redaction.
- `frontend/src/pages/PrivacyPolicy.js` — Practical Privacy Policy & Groq AI Data Disclosure page with explicit operator/contact/retention placeholders.
- `frontend/src/pages/PrivacyPolicy.test.js` — Jest test verifying disclosures and placeholders.
- `backend/tests/phaseG3.operational.test.js` — Automated tests for logger sanitization/redaction, production 500 error hiding, `X-Request-Id`, and `/api/health` degraded/ok states.
- `.github/workflows/ci.yml` — Minimal non-deployment GitHub Actions CI workflow (backend syntax, Phase A–G3 tests with MongoDB service, frontend Jest tests, and production build).

### Modified
- `backend/middleware/requestLogger.js` — Generates/sanitizes `X-Request-Id`, logs structured `http_request` JSON without query-string PII.
- `backend/middleware/errorHandler.js` — Uses structured `logger.error`/`logger.warn`, includes `requestId`, and hides internal 500 error messages/stack traces from API clients when `NODE_ENV=production`.
- `backend/server.js` — Uses `logger` for DB/server lifecycle events, returns HTTP `503` (`status: 'degraded'`) from `/api/health` when MongoDB is not connected, and implements `SIGTERM`/`SIGINT` graceful shutdown.
- `frontend/src/App.js` — Added `/privacy` route (accessible both when authenticated and on the Login view).
- `frontend/src/pages/Login.js` — Added link to `/privacy` ("Privacy Policy & AI Disclosure").
- `frontend/src/components/settings/DataManagementSettings.js` — Added link to `/privacy` ("Privacy Policy & AI Data Disclosure").
- `backend/.env.example` & `frontend/.env.example` — Aligned with actual source code variables; removed obsolete `JWT_SECRET`.
- `backend/package.json` & `backend/package-lock.json` — Uninstalled unused `jsonwebtoken` (`^9.0.2`) and 13 transitive packages.
- `frontend/package.json` & `frontend/package-lock.json` — Removed unused `typescript` (`4.9.5`).

---

## 2. Environment Variable Inventory (Verified Against Source Code)

### Backend (`backend/.env.example`)
| Variable | Consumed In Source? | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes (`backend/server.js`) | MongoDB connection string |
| `DB_NAME` | Yes (`backend/server.js`) | Optional explicit MongoDB database name |
| `PORT` | Yes (`backend/server.js`) | HTTP listen port (default `5000`) |
| `NODE_ENV` | Yes (`server.js`, `auth.js`, `securityHeaders.js`, `errorHandler.js`) | Enables production static serving, `Secure`/`SameSite=None` cookies, HSTS, and sanitized 500 messages |
| `FRONTEND_URL` | Yes (`backend/server.js`) | Allowed CORS origin for production frontend |
| `GROQ_API_KEY` | Yes (`backend/routes/ai.js`) | Server-side Groq API bearer credential |
| `GROQ_TIMEOUT_MS` | Yes (`backend/routes/ai.js`) | Upstream Groq `AbortController` timeout (default `10000` ms) |
| `AUTH_RATE_LIMIT_MAX` | Yes (`backend/routes/auth.js`) | Max auth requests per 15-min window per IP (default `25`) |
| `AI_RATE_LIMIT_MAX` | Yes (`backend/routes/ai.js`) | Max AI requests per 15-min window per user/IP (default `30`) |
| `LOG_LEVEL` | Yes (`backend/utils/logger.js`) | `error`, `warn`, `info` (default), `debug`, or `silent` |
| `SESSION_SECRET` | **No (Not consumed)** | Documented as unused; auth uses opaque `crypto.randomBytes(32)` tokens stored as SHA-256 hashes in MongoDB |

### Frontend (`frontend/.env.example`)
| Variable | Consumed In Source? | Purpose |
|---|---|---|
| `REACT_APP_API_URL` | Yes (`frontend/src/services/api.js`) | Backend API base URL (default `http://localhost:5000/api`) |

---

## 3. Logging Changes

- Implemented `backend/utils/logger.js` emitting single-line JSON (`timestamp`, `level`, `message`, sanitized metadata).
- Strips `\r`, `\n`, `\t`, and control characters from strings to prevent log injection.
- Redacts sensitive keys (`password`, `currentPassword`, `newPassword`, `cookie`, `cookies`, `sessionId`, `session_id`, `csrfToken`, `x-csrf-token`, `authorization`, `apiKey`, `secret`, `amount`, `transactions`).
- `requestLogger` strips query strings (`path` only) and attaches `X-Request-Id` (`req.requestId`).
- `errorHandler` returns `{ success: false, message: 'Internal Server Error', ... }` for `5xx` errors in `NODE_ENV=production` without exposing stack traces to clients.

---

## 4. Privacy & AI Disclosure Changes

- Created `frontend/src/pages/PrivacyPolicy.js` and linked it from `Login.js` and `DataManagementSettings.js`.
- Documents account data, financial records, processing purpose, Groq AI (`api.groq.com`) aggregated summary sharing, third-party providers (MongoDB, Groq, Vercel/API host), `httpOnly` `session_id` cookies, Clear Data / Delete Account behavior, and explicit `[OWNER_NAME]`, `[CONTACT_EMAIL]`, and `[BACKUP_RETENTION_PERIOD]` placeholders without unverified legal compliance claims.

---

## 5. Operational Resilience & Recovery Procedures

### Implemented
- `/api/health` (`backend/server.js`) returns HTTP `200` (`status: 'ok'`, `db: 'connected'`) when Mongoose `readyState === 1`, and HTTP `503` (`status: 'degraded'`) when disconnected/connecting/disconnecting.
- `SIGTERM` and `SIGINT` handlers in `backend/server.js` close the HTTP server and disconnect Mongoose gracefully with a 10-second forced-exit fallback.

### Runbook Procedures
1. **MongoDB Unavailable:** `/api/health` returns `503 degraded`. Check MongoDB Atlas network allowlist, cluster status, and `MONGODB_URI`/`DB_NAME` env vars; restart backend once DB is reachable.
2. **Groq Unavailable / Upstream Errors:** `/api/ai/*` returns `502` or `503` safely without impacting core CRUD (`/api/transactions`, `/api/goals`). Verify `GROQ_API_KEY` and Groq service status.
3. **API Timeout:** Groq calls abort cleanly after `GROQ_TIMEOUT_MS` (default 10s) and return `504`; adjust `GROQ_TIMEOUT_MS` if needed.
4. **Deployment Failure / Accidental Regression:** Roll back to the previous known-good Vercel deployment / backend Git commit; verify `/api/health` returns `200` before routing traffic.
5. **Database Backup & Restore:** Automated backups are **not verified** in this codebase/environment (no backup scripts exist in the repo; depends on MongoDB Atlas snapshot configuration). Users can export personal JSON/CSV snapshots from Settings.
6. **Suspected Credential Exposure:** Immediately rotate `GROQ_API_KEY` and MongoDB credentials in hosting dashboards, redeploy backend, and revoke active user sessions (`Session.deleteMany({})` or `POST /api/auth/sessions/revoke-all` per user).

---

## 6. Dependency Review

- **Removed:** `jsonwebtoken` (`^9.0.2`) from `backend/package.json` / `package-lock.json` and `typescript` (`4.9.5`) from `frontend/package.json` / `package-lock.json` via offline `npm uninstall`.
- **Unverified (Online):** `npm audit` against the live npm registry remains **unverified** due to offline sandbox network restrictions (`EAI_AGAIN`).
- **Remaining Dev/Build Note:** `frontend` build emits a benign `caniuse-lite is 13 months old` warning (`npx update-browserslist-db` requires online access).

---

## 7. CI Workflow Status

- Added `.github/workflows/ci.yml` (non-deployment CI only, no secrets required).
- Runs backend `node -c` syntax checks, Phase A–G3 backend tests against a `mongo:7.0` service container (`TEST_MONGODB_URI=mongodb://127.0.0.1:27099/finance_tracker_ci_test`), frontend Jest tests, and `npm run build` on `push` / `pull_request` to `main`.

---

## 8. Test Results

| Check | Scope | Result |
|---|---|---|
| **Phase A–E + G3 Backend/Utility Tests** | `phaseA`, `phaseB` (x3), `phaseC` (x2), `phaseE`, `phaseG3.operational` | **38/38 passed** (0 failed, 0 skipped) |
| **Phase G2 Security Tests** | `backend/tests/phaseG2.security.test.js` | **8/8 passed** (0 failed, 0 skipped) |
| **Backend Syntax Checks** | `node -c` across 8 modified/created backend files | **8/8 passed** |
| **Frontend Jest Tests** | `cd frontend && npm test -- --watchAll=false` | **10 suites, 15/15 passed** |
| **Frontend Production Build** | `cd frontend && npm run build` | **Compiled successfully** (`main.e0852840.js` 66.72 kB gzip) |

---

## 9. Unresolved Findings & Limitations

- **Online `npm audit` & Live Browser Verification:** Still unverified in the offline sandbox.
- **Multi-Instance Rate Limiting:** In-memory rate limiting (`backend/middleware/rateLimit.js`) requires a shared Redis store if horizontally scaled.
- **Owner/Contact Placeholders:** `[OWNER_NAME]`, `[CONTACT_EMAIL]`, and `[BACKUP_RETENTION_PERIOD]` in `frontend/src/pages/PrivacyPolicy.js` must be filled in before public launch.
- **Production Hosting Env Vars:** Live Vercel/Render environment variables (`FRONTEND_URL`, `NODE_ENV=production`, `GROQ_API_KEY`) must be verified by the repository owner in hosting dashboards.

