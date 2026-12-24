# Complete Finance Tracker Project Audit — Forensic Codebase Review

**Audit Date:** 2026-12-24  
**Auditor Role:** Principal Full-Stack Architect, Application Security Auditor, Database Architect, QA Lead & DevOps Reviewer  
**Project Directory:** `/home/krushex/Desktop/Learn/PROJECTS/finance-tracker`  
**Live URL:** `https://krushal-finance-tracker.vercel.app/`  
**Repository:** `https://github.com/KRUSHAL2956/finance-tracker` (`feature/server-side-sessions` at `0d52b68`)

---

## 1. Executive Summary

This forensic audit independently inspected the actual source code, schemas, routes, React contexts/pages, tests, configuration, and build artifacts of the Finance Tracker project—ignoring prior phase report conclusions unless verified directly in code.

**Core Verdict:** The application has been substantially hardened compared to a typical student/prototype MERN app: session-based `httpOnly` cookie auth with SHA-256 hashing and CSRF tokens, integer minor-unit transaction math, compound MongoDB indexes with server-side pagination/aggregation, per-route rate limiting, DB-isolated Groq AI calls with `AbortController` timeouts, and structured JSON logging are genuinely implemented and locally tested (**61/61** automated tests pass).

However, **independent code inspection uncovered real defects missed by previous phases**, notably:
1. **Cross-domain username collision on registration** (`backend/routes/auth.js:73-75`).
2. **Unvalidated numeric inputs & missing 404 handling in Goals API + error swallowing in `GoalsContext`** (`backend/routes/goals.js`, `frontend/src/context/GoalsContext.js`).
3. **UTC vs `Asia/Kolkata` date-only `endDate` mismatch** between backend filtering (`backend/routes/transactions.js:49`) and frontend filtering (`frontend/src/utils/dateFilters.js`).
4. **Missing `req.body` / `password` type guard on `DELETE /api/auth/delete-account`** (`backend/routes/auth.js:338`).
5. **Unresolved public launch blockers:** 3 placeholders in `PrivacyPolicy.js`, unexecuted GitHub Actions CI (`main` vs `master`/feature branch mismatch), offline/unverified `npm audit`, unverified MongoDB backups, unverified live hosting env vars, and unverified live Chrome rendering.

**Release Classification:** **READY FOR PRIVATE TESTING ONLY** (Not ready for Limited Beta or Public Production).

---

## 2. Project Overview & 3. Complete Technology Stack

Verified against `backend/package.json`, `frontend/package.json`, and source imports:
- **Frontend:** React `18.2.0`, `react-router-dom` `6.8.0`, `react-scripts` `5.0.1` (CRA/Webpack), custom CSS, custom inline SVG charts.
- **Backend:** Node.js, Express `4.18.2`, Mongoose `8.0.0`, `bcryptjs` `2.4.3`, `cookie-parser` `1.4.7`, `cors` `2.8.5`, `dotenv` `16.3.1`.
- **Database:** MongoDB (`User`, `Transaction`, `Session` collections).
- **External AI:** Groq Chat Completions API (`https://api.groq.com/openai/v1/chat/completions`, `llama-3.1-8b-instant`).
- **Testing:** Node.js built-in test runner (`node --test`) for backend/utilities; Jest + React 18 `createRoot` + `jsdom` for frontend.

---

## 4. Full Repository Structure & 5. File-by-File Inventory

See companion deliverable [PROJECT_FILE_INVENTORY.md](file:///home/krushex/Desktop/Learn/PROJECTS/finance-tracker/PROJECT_FILE_INVENTORY.md) for the complete file tree and file-by-file assessment (**15,918** lines across 70 source/test/style files).

---

## 6. Architecture Analysis

```text
React Pages (Dashboard, Transactions, Reports, Goals, AIAssistant, Settings, PrivacyPolicy)
   ↓
React Contexts (AuthContext, TransactionContext, GoalsContext, SettingsContext, ToastContext)
   ↓
Centralized API Client (frontend/src/services/api.js: credentials:'include', X-CSRF-Token)
   ↓ HTTPS / CORS
Express App (backend/server.js: trust proxy=1, securityHeaders, cors, cookieParser, 100kb JSON, requestLogger)
   ↓
Routes (/api/auth, /api/transactions, /api/goals, /api/ai) + Middleware (auth, authRateLimiter, aiRateLimiter)
   ↓
Mongoose Models (User, Session, Transaction) → MongoDB
```

**Strengths:** Single centralized API client (`api.js`), clean separation of `Settings` into 5 subcomponents, shared financial math (`financeCalculations.js`) and timezone utilities (`dateFilters.js`), lazy-loaded routes with `RouteErrorBoundary`.  
**Weaknesses:** `Transactions.js` (797 lines), `Reports.js` (584 lines), `AnalyticsCharts.js` (622 lines), and `index.css` (2,071 lines) remain oversized; `Goals` uses an untyped embedded array on `User` rather than a dedicated collection; `Reports.js` triggers `ensureAllTransactions()` (unbounded fetch) on mount.

---

## 7. Feature Inventory

See companion deliverable [PROJECT_FEATURE_MATRIX.md](file:///home/krushex/Desktop/Learn/PROJECTS/finance-tracker/PROJECT_FEATURE_MATRIX.md) for the full cross-layer feature status table.

---

## 8. Financial Correctness Audit

- **Transaction Math (Verified Sound):** `backend/routes/transactions.js` validates finite positive numbers (`> 0`), rounds to 2 decimals, and stores `income > 0` / `expense < 0`. `/api/transactions/summary` aggregates in integer minor units (`$round(abs(amount) * 100)`), avoiding IEEE-754 drift. Frontend `financeCalculations.js` mirrors integer minor-unit math and handles legacy records lacking `type`.
- **Reports & Forecasting (Verified Sound):** `Reports.js` no longer fabricates `netBalance * 0.2` savings or projects weekly averages into 3-month forecasts (`>= 2` calendar months required).
- **Confirmed Financial Gaps:**
  1. **UTC vs IST Date-Only Filter Mismatch:** `backend/routes/transactions.js:49` converts date-only `endDate` (`YYYY-MM-DD`) to `T23:59:59.999Z` (UTC), whereas `frontend/src/utils/dateFilters.js` evaluates calendar days in `Asia/Kolkata` (`+05:30`). Transactions between `00:00` and `05:29:59 IST` on the next day are included in backend `endDate` queries.
  2. **Unvalidated Goal Numeric Inputs & Float Progress:** `backend/routes/goals.js:24-66` accepts unvalidated `target`, `currentAmount`, and `progress` (`NaN`, negative, or `0`). `GoalsContext.js:73-74` uses float addition and divides by `goal.target` without a `> 0` guard.

---

## 9. Security Audit

- **Verified Controls:**
  - `httpOnly` `session_id` cookie (`Secure` + `SameSite=None` in prod), opaque `crypto.randomBytes(32)` tokens stored as SHA-256 hashes in `Session`, `X-CSRF-Token` timing-safe verification on state-changing routes, legacy JWT fallback removed.
  - Explicit CORS allowlist with `credentials: true`.
  - User-ownership isolation enforced via `req.userId` across `/api/transactions`, `/api/goals`, `/api/auth/sessions`, and `/api/ai/*`.
  - AI endpoints (`backend/routes/ai.js`) ignore forged `req.body.userStats`/`transactions`, compute DB summaries from `req.userId`, enforce `GROQ_TIMEOUT_MS` via `AbortController`, and map upstream failures to `503`/`504`/`429`/`502`.
  - Security headers (`securityHeaders.js`), `x-powered-by` disabled, `errorHandler.js` hides `5xx` details/stacks in prod, `logger.js` redacts sensitive keys.
- **Confirmed Security/Robustness Gaps:**
  1. **Unbounded `hits` Map Within Rate-Limit Window (`backend/middleware/rateLimit.js:12-38`):** Expired entries are pruned every `windowMs`, but there is no `maxEntries` cap against high-cardinality IP floods within a single 15-minute window, and in-memory state is per-process.
  2. **Missing `password` Type Guard on Account Deletion (`backend/routes/auth.js:338-342`):** `DELETE /api/auth/delete-account` calls `user.comparePassword(password)` without validating `typeof password === 'string'` first (unlike `clear-data`).
  3. **Dependency Audit Unverified:** `npm audit` failed in offline sandbox (`EAI_AGAIN registry.npmjs.org`).

---

## 10. Database Audit

- **Models:** `User` (`email`/`username` unique indexes, embedded `goals: Array`), `Session` (`sessionIdHash` unique, `expiresAt` TTL `0`, compound `{ userId: 1, revokedAt: 1, lastActivityAt: -1 }`), `Transaction` (`{ userId: 1, date: -1, _id: -1 }`, `{ userId: 1, type: 1, date: -1 }`).
- **Concerns:** `User.goals` lacks schema-level typing/validation; `clear-data` and `delete-account` perform multi-collection deletes without MongoDB transactions (acceptable on standalone, minor orphan risk on partial failure); automated Atlas backups and restore procedures are **unverified**.

---

## 11. API Audit

| Method | Endpoint | Auth | Validation | DB Interaction | Rate Limit | Status |
|---|---|---|---|---|---|---|
| `GET` | `/api/health` | None | N/A | `mongoose.connection.readyState` | None | Good (`200` / `503`) |
| `POST` | `/api/auth/register` | None | Email regex, `pw >= 6` | `User.create`, `Session.create` | `authRateLimiter` (25/15m) | Username prefix collision bug |
| `POST` | `/api/auth/login` | None | Non-empty strings | `User.findOne`, `Session.create` | `authRateLimiter` (25/15m) | Good |
| `GET` | `/api/auth/me` | Session | N/A | `User.findById` | None | Good |
| `POST` | `/api/auth/logout` | Session + CSRF | N/A | `Session.findByIdAndUpdate` | None | Good |
| `GET/DELETE/POST` | `/api/auth/sessions*` | Session (+ CSRF) | ObjectId check | `Session` | None | Good |
| `PUT` | `/api/auth/profile`, `preferences`, `categories` | Session + CSRF | Whitelisted fields | `User.findByIdAndUpdate` | None | Good |
| `PUT` | `/api/auth/change-password` | Session + CSRF | `newPassword >= 6` | `User.save`, `Session.updateMany` | `authRateLimiter` (25/15m) | Good |
| `DELETE` | `/api/auth/clear-data`, `delete-account` | Session + CSRF | `clear-data` checks string; `delete-account` missing guard | `Transaction`, `Session`, `User` | None | `delete-account` missing guard |
| `GET` | `/api/transactions`, `/summary` | Session | `page`/`limit` clamped (`<= 200`); regex escaped | `Transaction` (`IXSCAN`/agg) | None | UTC `endDate` vs IST mismatch; unpaginated fallback unbounded |
| `POST/PUT/DELETE` | `/api/transactions*` | Session + CSRF | Strict positive finite amount, enum `type`, valid `date` | `Transaction` | None | Good |
| `GET/POST/PUT/DELETE` | `/api/goals*` | Session (+ CSRF) | **Weak** (`POST`/`PUT` allow invalid numbers) | `User.goals` | None | Needs validation + 404 on `DELETE` |
| `POST` | `/api/ai/chat`, `/insights` | Session + CSRF | `message <= 1000`, `period` allowlist | `Transaction.aggregate`, `User` | `aiRateLimiter` (30/15m) | Good (Groq live call unverified) |

---

## 12. Frontend & 13. UI/UX Audit

- **Strengths:** Clean lazy loading + `RouteErrorBoundary`, accessible delete confirmations, dynamic Quick Add categories, Active Sessions management, light/dark theme tokens, `PrivacyPolicy.js` linked from Login & Data Management.
- **Weaknesses:** Monolithic `index.css` (2,071 lines), oversized `Transactions.js` (797 lines), unused `useInfiniteScroll.js`, and **live browser rendering at `360px`/`390px`/`1366px` remains UNVERIFIED** (Chrome DevTools unavailable).

---

## 14. Performance Audit

- **Measured (Local `mongod`):** 50k transactions paginated (`limit=25`) in `22.5ms` (`7,800 bytes`); `/api/transactions/summary` in `108.5ms`; `main.js` bundle `66.72 kB` gzipped + 8 lazy chunks.
- **Risks:** `Reports.js` and exports call `ensureAllTransactions()` (unpaginated fetch); `auth.js` runs 2 DB reads per request; `rateLimit.js` `Map` has no `maxEntries` cap.

---

## 15. Testing Quality Audit

- **Backend/Utility Tests (46 total: 38 Phase A–E+G3 + 8 Phase G2):** Strong integration coverage against real local `mongod` covering auth, CSRF, ownership isolation, precision, timezone, pagination, 50k perf, rate limits, mocked Groq errors, and logger redaction.
- **Frontend Jest Tests (10 suites, 15 tests):** Good functional coverage for delete confirmation, filters, Quick Add, `RouteErrorBoundary`, `PrivacyPolicy`, and Active Sessions, **except `responsiveLayout.test.js`** which is a superficial regex check on CSS/JS source text rather than real DOM/layout testing.
- **Coverage Gaps:** No automated tests for `goals.js` invalid numeric inputs or `DELETE /api/goals/:id` 404; no test for cross-domain email prefix registration collision; no code-coverage instrumentation run.

---

## 16. Dependency, 17. DevOps/Deployment, 18. Documentation & 19. Git Health

- **Dependencies:** Unused `jsonwebtoken` and `typescript` were removed in Phase G3. `npm audit` is **UNVERIFIED** (`EAI_AGAIN registry.npmjs.org`).
- **DevOps/CI:** `.github/workflows/ci.yml` exists locally (uncommitted, **never run on GitHub**) and triggers on `main`, while the repo uses `master` / `feature/server-side-sessions`. Live Vercel/Render env vars (`FRONTEND_URL`, `NODE_ENV=production`) are **UNVERIFIED**; local `backend/.env` lacks `FRONTEND_URL` and retains legacy `JWT_SECRET`.
- **Documentation:** `README.md` is outdated vs Phases E–G3; `PrivacyPolicy.js` still has 3 unresolved placeholders (`[OWNER_NAME]`, `[CONTACT_EMAIL]`, `[BACKUP_RETENTION_PERIOD]`).
- **Git Health:** Cleanly ignores `.env` files, but working tree has uncommitted changes from Phases A–G4 on `feature/server-side-sessions`.

---

## 20. All Findings by Severity

| ID | Severity | File / Component | Evidence & Problem | Impact | Recommended Solution | Effort | Status |
|---|---|---|---|---|---|---|---|
| `FOR-HIGH-01` | **HIGH** | `frontend/src/pages/PrivacyPolicy.js` (L38, L92, L99) | Unresolved placeholders `[OWNER_NAME]`, `[CONTACT_EMAIL]`, `[BACKUP_RETENTION_PERIOD]`. | Blocks public launch; users have no real contact or retention info. | Replace placeholders with verified owner details and Atlas retention policy. | Small | Verified |
| `FOR-HIGH-02` | **HIGH** | `backend/routes/auth.js` (L73-75) | `username = normalizedEmail.split('@')[0]` with unique `username` index blocks `user@yahoo.com` if `user@gmail.com` exists. | Legitimate users rejected with `400 User already exists`. | Derive unique username suffix on collision or drop uniqueness requirement on auto-generated username. | Small | Verified |
| `FOR-HIGH-03` | **HIGH** | Hosting / `.github/workflows/ci.yml` / `npm audit` / Chrome | Live Vercel/Render env vars, Atlas backups, GitHub CI run, `npm audit`, and live browser rendering are unverified. | Production misconfiguration or vulnerable packages could go undetected. | Verify hosting env vars & backups, run CI on GitHub, run `npm audit` online, test live browser. | Medium | Unverified |
| `FOR-MED-01` | **MEDIUM** | `backend/routes/goals.js` (L24-82) & `GoalsContext.js` (L70-80) | `POST`/`PUT` goals accept `NaN`/negative/zero `target` or `currentAmount`; `DELETE` returns `200` on missing ID; `incrementProgress` swallows errors and uses float math. | Corrupt goal data, `Infinity` progress on `target=0`, silent UI failures. | Validate finite positive `target` & non-negative `currentAmount` on backend, return `404` on missing `DELETE`, rethrow in `incrementProgress`. | Small | Verified |
| `FOR-MED-02` | **MEDIUM** | `backend/routes/transactions.js` (L49) vs `dateFilters.js` | Backend `endDate=YYYY-MM-DD` uses UTC `T23:59:59.999Z`; frontend uses `Asia/Kolkata` (`+05:30`). | 5h30m boundary discrepancy between server-filtered summaries and IST client views. | Align backend date-only parsing with user timezone or explicit ISO bounds. | Small | Verified |
| `FOR-MED-03` | **MEDIUM** | `backend/routes/auth.js` (L338-342) | `DELETE /api/auth/delete-account` does not validate `typeof password === 'string'` before `comparePassword`. | Malformed/empty body causes `500` instead of `400`. | Add `if (!password \|\| typeof password !== 'string') return 400` guard. | Small | Verified |
| `FOR-MED-04` | **MEDIUM** | `backend/middleware/rateLimit.js` | In-memory `Map` has no `maxEntries` cap and is per-process only. | Memory growth under high-cardinality IP floods; per-worker limits in multi-instance hosting. | Add `maxEntries` eviction cap; use Redis store if horizontally scaled. | Medium | Verified |
| `FOR-MED-05` | **MEDIUM** | `Transactions.js`, `Reports.js`, `AnalyticsCharts.js`, `index.css` | Oversized UI/CSS files (`797`, `584`, `622`, `2,071` lines) and 3 overlapping chart modules. | Higher maintenance friction and merge conflicts. | Split modals/filters from `Transactions.js` and consolidate chart primitives. | Large | Verified |
| `FOR-LOW-01` | **LOW** | `frontend/src/hooks/useInfiniteScroll.js` & `Charts.js` (`LineChart`) | Dead hook and unused `LineChart` export remain in `src/`. | Dead code clutter. | Remove `useInfiniteScroll.js` and unused `LineChart` if not needed. | Small | Verified |
| `FOR-LOW-02` | **LOW** | `README.md` & `.github/workflows/ci.yml` | `README.md` is outdated vs Phases E–G3; `ci.yml` targets `main` instead of `master`/current branch. | Onboarding confusion and CI not triggering on default branch. | Update `README.md` and align CI branch trigger. | Small | Verified |
| `FOR-INFO-01` | **INFO** | `frontend/src/styles/responsiveLayout.test.js` | Only checks CSS/JS file text with regexes rather than DOM/viewport layout. | False confidence in responsive layout regression protection. | Replace or supplement with real Playwright/browser viewport checks. | Medium | Verified |

---

## 21. Brutally Honest Scorecard

| # | Dimension | Score (0–10) | Weight | Justification |
|---|---|---:|---:|---|
| 1 | Architecture | 6.8 | 8% | Clean API client & contexts, but oversized `Transactions.js`/`index.css`, embedded `User.goals`, and 3 chart modules. |
| 2 | Code Quality | 7.0 | 8% | Good shared math/logging helpers, marred by `goals.js` missing validation, `GoalsContext` error swallowing, and dead `useInfiniteScroll.js`. |
| 3 | Frontend Implementation | 7.2 | 7% | Lazy loading + `RouteErrorBoundary` + accessible dialogs, but 797-line `Transactions.js` and unpaginated `Reports` fetch. |
| 4 | Backend Implementation | 7.6 | 8% | Strong `auth`/`transactions`/`ai` routes & structured logging, pulled down by `goals.js` validation gaps and `auth.js` username collision. |
| 5 | Financial Correctness | 8.5 | 10% | Integer minor-unit math & server aggregation are solid; minor deductions for UTC vs IST `endDate` and `GoalsContext` float math. |
| 6 | Database Design | 7.5 | 7% | Good `Transaction`/`Session` indexes & TTL, but `User.goals` is an untyped embedded array and multi-doc deletes are non-atomic. |
| 7 | API Design | 7.4 | 7% | Consistent JSON errors, `X-Request-Id`, pagination, and status codes on `auth`/`transactions`/`ai`; `goals` API is inconsistent. |
| 8 | Security | 8.2 | 12% | `httpOnly` SHA-256 sessions, CSRF, ownership isolation, rate limiting, DB-isolated AI, `securityHeaders`; minus for `rateLimit` `maxEntries` & unverified `npm audit`. |
| 9 | Performance | 7.8 | 6% | Indexed 50k queries verified fast (`22.5ms` list / `108.5ms` summary), `66.72 kB` main bundle; `Reports`/exports still fetch unpaginated. |
| 10 | Testing Quality | 7.2 | 7% | Strong Node backend integration tests (46), but `responsiveLayout.test.js` is superficial and `goals` validation/username collision lack tests. |
| 11 | UI/UX | 7.0 | 5% | Good dialogs, loading/empty states, and dark-theme CSS tokens; live browser rendering at 360px–1366px unverified. |
| 12 | Documentation | 5.5 | 5% | Detailed phase reports exist, but `README.md` is stale and `PrivacyPolicy.js` has unresolved placeholders. |
| 13 | DevOps & Deployment | 4.8 | 5% | `.env.example` & `ci.yml` exist, but CI has never run, branch trigger mismatches `master`, and live Vercel/Render/backups are unverified. |
| 14 | Maintainability | 6.6 | 3% | Good modular utils/settings, hurt by 2,071-line `index.css` and 797-line `Transactions.js`. |
| 15 | Production Readiness | 5.5 | 2% | Ready for private testing, blocked from public launch by external/privacy/backup/CI verification gaps. |
| | **Weighted Overall Score** | **7.18 / 10** | **100%** | $\sum (\text{Score} \times \text{Weight}) = 7.18$ |

---

## 22. Comparison Against Previous Phase Reports

Previous Phase A–G4 reports accurately documented the fixes they implemented (sessions, minor-unit math, pagination, lazy error boundary, rate limiting, AI isolation, logging), **but missed**:
1. The cross-domain `username` collision on registration (`backend/routes/auth.js:73-75`).
2. Unvalidated numeric fields on `POST/PUT /api/goals` and missing `404` on `DELETE /api/goals/:id`, plus `GoalsContext.incrementProgress` error swallowing.
3. UTC vs `Asia/Kolkata` `endDate` mismatch (`backend/routes/transactions.js:49`).
4. Missing `typeof password === 'string'` guard in `DELETE /api/auth/delete-account`.
5. Leftover dead `frontend/src/hooks/useInfiniteScroll.js` and stale `README.md`.

---

## 23. Production Readiness Verdict

**Verdict:** **READY FOR PRIVATE TESTING ONLY** (Not ready for Limited Beta or Public Production).

---

## 24. Prioritized Improvement Roadmap

1. **P0 (Before Beta):** Fix `auth.js` registration username collision, add `delete-account` password type guard, add numeric validation & 404 to `goals.js` + rethrow/minor-unit math in `GoalsContext.js`, and replace `PrivacyPolicy.js` placeholders.
2. **P1 (Before Public Launch):** Verify live Vercel/Render env vars (`FRONTEND_URL`, `NODE_ENV=production`), configure & test MongoDB Atlas backups, align/run `.github/workflows/ci.yml`, run `npm audit` online, and complete live browser verification (`360px`, `390px`, `1366px`, Light/Dark).
3. **P2 (Maintainability & Hardening):** Align UTC/IST `endDate` filtering, add `maxEntries` (and Redis for multi-instance) to `rateLimit.js`, remove `useInfiniteScroll.js`, update `README.md`, and split `Transactions.js` / `index.css`.

---

## 25. Final Honest Assessment

This is a **solid, security-conscious personal project** that has moved far beyond a typical prototype, particularly in session security, AI prompt/data isolation, and monetary arithmetic. However, an engineering team would **not** sign it off for public production today until the Goals API validation gaps, registration username collision, Privacy Policy placeholders, and unverified DevOps/backup/npm-audit/browser checks are closed.

### Verification Commands Executed (This Audit)
- `node --test backend/tests/phaseA.security.test.js ... phaseG3.operational.test.js` (isolated `mongod` on `127.0.0.1:27099`): **38/38 passed** (0 failed, 0 skipped).
- `node --test backend/tests/phaseG2.security.test.js`: **8/8 passed** (0 failed, 0 skipped).
- `node -c` on 8 backend files: **8/8 passed**.
- `cd frontend && npm test -- --watchAll=false`: **10 suites, 15/15 passed**.
- `cd frontend && npm run build`: **Compiled successfully** (`main.e0852840.js` 66.72 kB gzip; benign `caniuse-lite` age warning).
- `npm audit --json` (backend & frontend): **UNVERIFIED** (`getaddrinfo EAI_AGAIN registry.npmjs.org`).
- Live Chrome browser verification: **UNVERIFIED** (`/home/krushex/.config/google-chrome/DevToolsActivePort` missing).

