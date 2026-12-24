# Brutally Honest Full-Project Audit — Finance Tracker

**Audit Date:** 2026-12-24  
**Primary Target:** Local working directory (`/home/krushex/Desktop/Learn/PROJECTS/finance-tracker`, branch `feature/server-side-sessions`)  
**GitHub Repository:** `https://github.com/KRUSHAL2956/finance-tracker` (`origin/master` at `0d52b68`)  
**Live Deployment:** `https://krushal-finance-tracker.vercel.app/`  

> [!IMPORTANT]
> **Verification & Environment Limitations**
> - **Live Production & GitHub Remote:** Could not be directly inspected. Chrome DevTools MCP failed to connect (`ENOENT` on `/home/krushex/.config/google-chrome/DevToolsActivePort`), and the sandboxed terminal has no external network access (`getaddrinfo EAI_AGAIN registry.npmjs.org`).
> - **Database & Runtime:** No live MongoDB instance or Groq API key was exercised; backend routes and Mongoose behavior were audited via static code inspection and syntax verification (`node -c`).
> - **Dependency Vulnerability Scan:** `npm audit` could not reach `registry.npmjs.org` due to network isolation.

| **BUG-02** | **Mitigated (Partial)** | `goals.js` now whitelists goal fields and calls `user.markModified('goals')`. Full subdocument schema / `Goal` collection remains for Phase B/D. |
| **SEC-01** | **Resolved (Phase A)** | `backend/server.js` now rejects unlisted origins with `403` and sets `trust proxy`. Verified by `phaseA.security.test.js` Test 8. |
| **SEC-02** | **Resolved (Phase A)** | Legacy JWT fallback removed from `auth.js` and `routes/auth.js`; frontend (`api.js`, `AuthContext.js`, `SettingsContext.js`, `TransactionContext.js`, `GoalsContext.js`, `AIAssistant.js`) migrated to `httpOnly` cookies + `credentials: 'include'` + `/api/auth/logout` + CSRF protection. Verified by Tests 1–6. |
| **SEC-03** | **Resolved (Phase A)** | `token` and `sessionId` removed from `/register` and `/login` JSON bodies. Verified by Test 1. |
| **SEC-05** | **Resolved (Phase A)** | `PUT /api/goals/:id` now whitelists allowed fields (`name`, `description`, `target`, `deadline`, `category`, `currentAmount`, `progress`). |
| **SEC-06** | **Resolved (Phase A)** | `POST /api/auth/login` now returns uniform `401 Invalid email or password`. |

---

## Phase A Remediation Status (2026-12-24)

**Resolved in Phase A:**
- Wide-open CORS fixed (`backend/server.js`).
- Unified `httpOnly` cookie-based server-side session auth with CSRF token validation (`backend/models/Session.js`, `backend/middleware/auth.js`, `backend/routes/auth.js`).
- Legacy JWT bypass removed; raw `sessionId` and `token` removed from auth JSON responses.
- Frontend `api.js`, `AuthContext.js`, `SettingsContext.js`, `TransactionContext.js`, `GoalsContext.js`, and `AIAssistant.js` updated to use `credentials: 'include'`, `X-CSRF-Token`, `/api/auth/me`, and `/api/auth/logout` (removing `localStorage` token storage).
- `DELETE /api/auth/delete-account` now deletes all `Session` records and clears the cookie; `PUT /api/auth/change-password` revokes other sessions.
- ObjectId validation added to `transactions.js` and `auth.js` session deletion; goal mass-assignment mitigated with field whitelisting and `markModified('goals')`.
- 10/10 Phase A security integration tests (`backend/tests/phaseA.security.test.js`) passed against an isolated MongoDB instance.

**Remaining Risks / Blockers Before Beta & Public Production (Post-G4):**
- Fill in `[OWNER_NAME]`, `[CONTACT_EMAIL]`, and `[BACKUP_RETENTION_PERIOD]` in `PrivacyPolicy.js`; verify live Vercel/Render env vars (`FRONTEND_URL`, `NODE_ENV=production`); align/run `.github/workflows/ci.yml` on GitHub; run `npm audit` online; verify MongoDB Atlas backups & restore; complete manual live browser verification (`360px`/`390px`/`1366px`, Light/Dark); optionally add `maxEntries`/Redis to rate limiter.

---

## Phase G4 Final Production Verification & Release Readiness Status (2026-12-24)

- **Completed:** Final verification documented in `PHASE_G4_FINAL_PRODUCTION_READINESS_REPORT.md` (Overall Score: **7.3 / 10**; Release Decision: **READY FOR PRIVATE TESTING**). All **61/61** automated tests (`38` Phase A–E + G3 backend/utility + `8` Phase G2 security + `15` frontend Jest), **8/8** backend syntax checks, and production build (`66.72 kB` gzip `main.js`) passed. Public production remains blocked on Privacy Policy placeholders, online `npm audit`, live hosting env/backup verification, CI execution, and manual browser verification.

---

## Phase G3 Operational Readiness Status (2026-12-24)

- **Completed:** Remediated `G1-MED-02`, `G1-MED-03`, and `G1-LOW-01` as documented in `PHASE_G3_OPERATIONAL_READINESS_REPORT.md`. Added structured JSON logging with redaction & `X-Request-Id` (`backend/utils/logger.js`, `requestLogger.js`, `errorHandler.js`), `/api/health` `503` degraded status and `SIGTERM`/`SIGINT` graceful shutdown (`backend/server.js`), Privacy Policy & Groq AI Disclosure (`frontend/src/pages/PrivacyPolicy.js`), aligned `.env.example` files, minimal CI workflow (`.github/workflows/ci.yml`), and removed unused `jsonwebtoken` and `typescript`. Verified with **38/38** Phase A–E + G3 backend tests, **8/8** Phase G2 tests, **15/15** frontend Jest tests, backend syntax checks, and production build.

---

## Phase G2 Security Remediation Status (2026-12-24)

- **Completed:** Remediated `G1-HIGH-01`, `G1-HIGH-02`, and `G1-MED-01` (security headers & backend registration password/email validation) as documented in `PHASE_G2_SECURITY_REMEDIATION_REPORT.md`. Added `backend/middleware/rateLimit.js`, `backend/middleware/securityHeaders.js`, and `backend/tests/phaseG2.security.test.js`. Verified with **8/8** Phase G2 tests, **35/35** Phase A–E backend tests, **14/14** frontend Jest tests, backend `node -c` syntax checks, and production frontend build (`npm run build`).

---

## Phase G1 Production Readiness Audit Status (2026-12-24)

- **Completed (Read-Only):** Comprehensive production-readiness audit documented in `PHASE_G1_PRODUCTION_READINESS_AUDIT.md` (Overall Score: **7.2 / 10**; Verdict: **Conditional / Not Yet Ready for Public Production**). All `49` automated tests (`14` Jest + `35` Node) and production build passed; `npm audit` and live browser inspection remain unverified due to sandbox/Chrome limitations.

---

## Phase F UI/UX Audit & F2–F4 Remediation Status (2026-12-24)

- **Phase F (Audit-Only):** Comprehensive audit documented in `PHASE_F_UI_UX_AUDIT.md` (10 prioritized findings `UX-01`–`UX-10`).
- **Phase F2 (`UX-01`, `UX-02` Resolved):** Fixed mobile layout overflow in `AIAssistant.js` and `AnalyticsCharts.js`, and added accessible transaction delete confirmation modal in `Transactions.js`.
- **Phase F3 (`UX-03`, `UX-05`, `UX-09` Resolved):** Added debounced search/type/category/date filters + race-condition guard in `Transactions.js`; added Goal deletion confirmation, empty state, and controlled amount validation in `Goals.js`; wired `Dashboard.js` Quick Add to dynamic `SettingsContext.categories`.
- **Phase F4 (`UX-04`, `UX-06`, `UX-07`, `UX-08`, `UX-10` Resolved):** Fixed dark-mode contrast/skeleton tokens, added `:focus-visible` / ARIA / modal `role="dialog"` / `aria-live` / `htmlFor`, synchronized Header & Settings theme preferences, built Active Sessions UI in `SecuritySettings.js`, applied `44x44` `.touch-target`s, and removed non-functional `Remember me` in `Login.js`.
- **Phase F5 (Final Regression & Closure):** Verified all `UX-01`–`UX-10` findings closed with `14/14` frontend Jest tests, `35/35` backend/utility tests, backend syntax check, and clean `npm run build` (`PHASE_F5_REPORT.md`). Manual live-browser visual check remains outstanding (`DevToolsActivePort` absent).

---

## Phase E Performance & Scalability Status (2026-12-24)

**Resolved in Phase E (see `PHASE_E_REPORT.md`):**
- Added MongoDB compound indexes on `Transaction` (`{ userId: 1, date: -1, _id: -1 }`, `{ userId: 1, type: 1, date: -1 }`) and `Session` (`{ userId: 1, revokedAt: 1, lastActivityAt: -1 }`).
- Added server-side pagination, filtering, `.lean()`, and `GET /api/transactions/summary` minor-unit aggregation (verified up to 50,000 transactions: 24.6ms paginated, 110.3ms summary).
- Throttled `lastActivityAt` writes to 5 minutes via `Session.updateOne`, added `.select('goals').lean()` to `GET /api/goals`.
- Added `React.lazy` + `Suspense` code splitting (`main.js` reduced by 23.9% to `65.20 kB` gzipped) and `useMemo`/`useCallback`/race-condition guards (`33/33` tests passing).

---

## Phase D Architecture & Code Quality Status (2026-12-24)

**Resolved in Phase D (see `PHASE_D_REPORT.md`):**
- Refactored `Settings.js` (1,403 lines -> 58 lines) into 5 focused components under `frontend/src/components/settings/`.
- Added `<Route path="*">` fallback in `App.js`, replaced `<a href="/transactions">` with `<Link to="/transactions">` in `Dashboard.js` and `Reports.js`, and updated `MobileNav.js` with `/goals` and icons.
- Removed 7 verified dead/empty files (`ErrorBoundary.js`, `NetworkStatus.js`, `useTheme.js`, `FixedAxisChart.js`, `ScrollableChart.js`, `TransactionCharts.js`, `Icons.js`).
- Updated `README.md` to match the actual codebase (`30/30` tests passing, frontend build `85.64 kB` JS passing).

---

## Phase C Core Functionality & Reliability Status (2026-12-24)

**Resolved in Phase C (see `PHASE_C_REPORT.md`):**
- `BUG-01` (`changePassword` arg mismatch, `POST` vs `PUT`, false success toast, session revocation on change) — **Resolved & Verified**.
- `BUG-04` (`PUT /api/auth/preferences` partial updates overwriting unspecified fields) — **Resolved & Verified**.
- `BUG-07` & `SEC-09` (JSON transaction import, RFC-4180 CSV quoted commas, `.every()` header validation, duplicate skipping, CSV/Excel formula injection) — **Resolved & Verified**.
- Error propagation & toast accuracy across `SettingsContext.js`, `Settings.js`, and `Goals.js`; `DELETE /clear-data` now also resets `categories` — **Resolved & Verified** (`30/30` tests passing, frontend build `85.95 kB` JS passing).

---

## Phase B Financial Accuracy & Data Integrity Status (2026-12-24)

**Resolved in Phase B:**
- **Amount & Date Validation (`BUG-03`, `BUG-06`):** `backend/models/Transaction.js`, `backend/routes/transactions.js`, `TransactionContext.js`, `Dashboard.js`, and `Transactions.js` now reject `NaN`, `Infinity`, `<= 0`, invalid `type`, and invalid `date` with HTTP `400`, apply `runValidators: true` on `PUT`, normalize internal signed storage (`expense < 0`, `income > 0`), format Edit Modal dates to `YYYY-MM-DD`, and surface errors instead of showing false success toasts.
- **Financial Precision:** All aggregations and summaries now run in integer minor units (`toMinorUnits` / `fromMinorUnits` in `frontend/src/utils/financeCalculations.js`) and round stored amounts to 2 decimal places (`Math.round(num * 100) / 100`) without altering existing MongoDB records.
- **Dashboard & Account Stats:** Removed fabricated `netBalance * 0.2` savings; `TransactionContext.getStats()` computes actual current-month income/expenses/net savings; `Dashboard.js` labels match `selectedPeriod`; category breakdown uses standardized `calculateExpenseCategoryBreakdown`.
- **Date & Timezone Correctness:** `dateFilters.js` uses `Intl.DateTimeFormat('en-CA', { timeZone })` and pure calendar math (`isLeapYear`, `getDaysInMonth`) to handle `Asia/Kolkata` midnight boundaries, leap years, and month-end dates without off-by-one errors.
- **Reports Edge Cases (`BUG-05`):** Guarded `monthlyTrends` and `emergencyFund` divisions by zero (`NaN`/`Infinity`), replaced fabricated `Projected Monthly Savings` and `quarter` dead branches with exact period metrics, and exported `filteredTransactions`.
- **Currency Formatting:** `SettingsContext.formatCurrency` defaults `compact = false`, formats negative values cleanly (`-₹1,500.00`), and removes `maxLength` truncation; hardcoded `$`/`₹` symbols in `Dashboard.js`, `Goals.js`, and `exportUtils.js` now respect the user's configured currency.
- **Automated Verification:** `24/24` tests passed (`phaseA.security.test.js` + `phaseB.validation.test.js` + `phaseB.calculations.test.mjs` + `phaseB.remediation.test.mjs`) against an isolated MongoDB instance; backend syntax and frontend production build (`84.38 kB` JS) passed. Phase B review findings `REV-01`–`REV-04` resolved and approved in `PHASE_B_REVIEW.md`.

**Database Migration Strategy (Documented, Not Executed):**
- Existing `Transaction` documents store `amount` as IEEE 754 `Number` (`> 0` for income, `< 0` for expense). Current code preserves 100% backward compatibility by keeping `Number` rounded to 2 decimals in MongoDB while doing arithmetic in integer minor units.
- If migrating to `amountMinor` (`Int64`/integer cents) or `Decimal128` in the future: (1) add `amountMinor` field alongside `amount`, (2) backfill `amountMinor = Math.round(amount * 100)` in batches with idempotent check, (3) verify sum parity per user, (4) switch reads to `amountMinor`, and (5) deprecate `amount`.

---

## 1. Executive Summary

This project looks like a polished personal finance app on the surface, but **it is not technically sound, not safe for real financial data, and not ready for production**.

Underneath the UI are severe engineering failures:
1. **Broken Security Controls:** `backend/server.js` configures `cors({ credentials: true })` with an origin callback that **unconditionally returns `callback(null, true)` for every origin**, allowing any website to make credentialed cross-origin requests. Meanwhile, the local branch (`feature/server-side-sessions`) added server-side `Session` cookies on the backend, **but the frontend (`api.js` and `AuthContext.js`) was never updated** — it still stores JWTs in `localStorage`, never sends `credentials: 'include'`, and never calls `/api/auth/logout`, meaning logout does not revoke any server session or JWT.
2. **Broken Core Features & Silent Failures:** Changing a password in `Settings.js` **silently fails 100% of the time while displaying a green "Password updated successfully" toast** (due to an argument-type mismatch, an HTTP `POST` vs `PUT` method mismatch, and swallowed errors). Updating a goal in `backend/routes/goals.js` mutates an untyped `Array` element without `markModified('goals')`, risking silent persistence failure in Mongoose. Adding a Quick Transaction on `Dashboard.js` without an optional description fails backend validation (`400`) while still showing a success toast.
3. **Inaccurate Financial Math & Misleading Metrics:** `TransactionContext.getStats()` labels all-time totals as `monthlyIncome` and `monthlyExpenses`, fabricates `savings` as `netBalance * 0.2`, stores amounts as IEEE 754 `Number` floats without rounding/cents handling, and `Reports.js` contains `0 / 0` (`NaN` / `Infinity`) edge cases in `CashFlowForecast` and `FinancialHealthScore`.
4. **Zero Automated Tests & Heavy Dead Code:** `npm test` reports `No tests found`. Three source files are completely empty (`0` bytes: `ErrorBoundary.js`, `NetworkStatus.js`, `useTheme.js`), several chart modules are unused, `Settings.js` is a 1,363-line monolith, and `README.md` falsely claims React 19, Tailwind CSS, and Chart.js (none of which are in `frontend/package.json`).

---

## 2. Overall Project Scorecard

| Category | Score | Evidence-Based Explanation |
| :--- | :---: | :--- |
| **Architecture** | **4 / 10** | Basic MERN separation, but business logic is scattered across React components (`Dashboard.js`, `Reports.js`), `SettingsContext.js` duplicates `api.js`'s `request()` helper, and `Settings.js` is 1,363 lines. |
| **Code Quality** | **3.5 / 10** | Empty 0-byte files (`ErrorBoundary.js`, `NetworkStatus.js`, `useTheme.js`), dead chart components (`ScrollableChart.js`, `FixedAxisChart.js`, `TransactionCharts.js`), duplicated `request()` and `stats` calculations, and swallowed errors returning `{ success: false }` that callers ignore. |
| **Frontend** | **4.5 / 10** | Functional React 18 SPA, but uses `<a href="/transactions">` causing full reloads, lacks `<Route path="*">`, omits `/goals` from `MobileNav.js`, and has broken form/error synchronization. |
| **Backend** | **4 / 10** | Express routes work for happy paths, but lack input validation, pagination, rate limiting, and consistent error handling (routes bypass `errorHandler.js` and leak `e.message`). |
| **Database** | **3.5 / 10** | `Transaction` lacks any index on `userId` or `{ userId, date }`; `goals` are an untyped `Array` on `User` without subdocument schema or `markModified`; no atomic transactions; `delete-account` leaves orphaned `Session` records. |
| **Authentication** | **3 / 10** | Dual JWT + Session middleware (`auth.js`) lets legacy JWTs bypass session revocation; login/register return raw `sessionId` in JSON alongside `httpOnly` cookie; frontend ignores cookies/logout; user enumeration on `/login`. |
| **Security** | **2.5 / 10** | Wide-open CORS (`callback(null, true)` with `credentials: true`), JWTs in `localStorage`, no rate limiting on auth/AI, mass assignment in `PUT /goals/:id`, prompt injection and untrusted client stats in `/api/ai/*`, no `helmet`. |
| **Financial Accuracy** | **3 / 10** | `Number` floats (no integer cents/Decimal128), fake `savings = netBalance * 0.2`, `monthlyIncome`/`monthlyExpenses` summing all-time data, `NaN`/`Infinity` risks in `Reports.js`, negative/zero transaction amounts accepted by backend. |
| **Performance** | **4 / 10** | `GET /api/transactions` loads the entire collection with no pagination or DB index; `auth.js` writes `session.save()` on every request; frontend keeps all transactions in memory and re-filters/reduces on renders. |
| **Testing** | **0 / 10** | `react-scripts test` found **0 tests**; backend has no test script or test files; no CI/CD workflows exist. |
| **User Experience** | **4.5 / 10** | Clean layout and skeleton loaders, but broken password change toast, broken quick-add toast, missing search/category filters on Transactions, hardcoded `$`/`₹` symbols ignoring user currency, and `.txt` files disguised as PDF. |
| **Production Readiness** | **2 / 10** | Uncommitted local branch diverges from `origin/master`, CORS is wide open, zero tests, zero error monitoring, no rate limiting, and critical auth/settings flows are broken. |
| **Overall Average** | **3.4 / 10** | Not ready for real users or real financial data. |

---

## 3. Architecture Map

```mermaid
flowchart LR
    subgraph Client ["Frontend (React 18 SPA)"]
        Pages["Pages: Dashboard, Transactions, Reports, Goals, AIAssistant, Settings, Login"]
        Contexts["Contexts: Auth, Transaction, Goals, Settings, Toast"]
        ApiClient["services/api.js + duplicate request() in SettingsContext.js"]
        LS["localStorage (JWT token, theme)"]
        Pages --> Contexts
        Contexts --> ApiClient
        Contexts <--> LS
    end

    subgraph Server ["Backend (Node.js / Express)"]
        CORS["CORS (allows all origins + credentials:true)"]
        AuthMW["middleware/auth.js (JWT Bearer OR Session Cookie/Header)"]
        Routes["Routes: /api/auth, /api/transactions, /api/goals, /api/ai, /api/health"]
        ErrMW["middleware/errorHandler.js (mostly bypassed)"]
        CORS --> AuthMW --> Routes --> ErrMW
    end

    subgraph Data ["Data & External Services"]
        Mongo["MongoDB Atlas (Users, Transactions, Sessions)"]
        Groq["Groq API (llama-3.1-8b-instant)"]
    end

    ApiClient -- "HTTPS JSON + Bearer JWT (no credentials:include)" --> CORS
    Routes -- "Mongoose ODM" --> Mongo
    Routes -- "fetch()" --> Groq
```

---

## 4. Technology Stack

| Layer | Actual Discovered Stack | README.md Claims (Drift) |
| :--- | :--- | :--- |
| **Frontend** | React `^18.2.0`, `react-router-dom` `^6.8.0`, `react-scripts` `^5.0.1`, custom CSS (`styles/index.css`), custom inline SVGs | Claims React 19, Tailwind CSS, Chart.js (all false) |
| **Backend** | Node.js, Express `^4.18.2`, Mongoose `^8.0.0`, `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, `cookie-parser` `^1.4.7`, `cors` `^2.8.5`, `dotenv` `^16.3.1` | Matches except `cookie-parser` added on local branch |
| **Database** | MongoDB (via `MONGODB_URI` & `DB_NAME`) | MongoDB Atlas |
| **AI Service** | Groq Chat Completions API (`https://api.groq.com/openai/v1/chat/completions`, model `llama-3.1-8b-instant`) | Groq API |
| **Dev Tooling** | `nodemon` `^3.0.1`, `concurrently` `^7.6.0`, `typescript` `4.9.5` (unused) | — |

---

## 5. Feature Inventory

| Feature | Classification | Evidence |
| :--- | :--- | :--- |
| **User Registration & Login** | Implemented but not fully verified | Works structurally (`auth.js`, `Login.js`), but has user enumeration, username collision, and no live DB test run. |
| **Server-Side Sessions & Logout** | **Broken** (Disconnected) | Backend (`auth.js`, `Session.js`) implemented on local branch, but frontend (`api.js`, `AuthContext.js`) never sends `credentials: 'include'` and never calls `/api/auth/logout`. |
| **Transaction CRUD** | Partially implemented | Works for basic valid inputs, but lacks backend amount/date validation, pagination, search, and Edit Modal breaks on ISO date strings. |
| **Quick Add Transaction (Dashboard)** | **Broken** (Validation/Toast mismatch) | `Dashboard.js` marks description optional, backend `transactions.js` requires it (`400`), and `QuickAddTransaction` still shows success toast on failure. |
| **Dashboard Analytics & Savings** | Partially implemented | Renders period-filtered totals, but `savings` is a fake `netBalance * 0.2` formula and labels say "Monthly" for all-time data. |
| **Budgets** | **Not implemented** | No budget model, routes, or UI exist anywhere in the codebase. |
| **Financial Goals** | Partially implemented | Create/list work, but `PUT /api/goals/:id` mutates `user.goals[idx]` without `markModified('goals')`, UI lacks Delete button, and buttons hardcode `+$100`/`+$500`. |
| **Reports & Charts** | Partially implemented | Custom SVG charts render, but `CashFlowForecast` and `FinancialHealthScore` divide by zero on empty/zero-expense data; exports ignore `selectedPeriod`. |
| **Data Export (CSV / Excel / JSON / PDF)** | Partially implemented | CSV lacks quote/formula escaping; Excel exports HTML `.xls`; `exportToPDF` exports `.txt`; JSON import ignores `transactions`. |
| **Change Password** | **Broken** | `Settings.js:876` passes an object to `changePassword(current, new)`, `SettingsContext.js:244` sends `POST` instead of `PUT`, and UI shows success toast on failure. |
| **Clear Data & Delete Account** | Partially implemented | `delete-account` leaves `Session` records in DB; `clear-data` does not reset `categories` in DB or clear `transactions`/`goals` in React state without reload. |
| **AI Assistant & Daily Insights** | Partially implemented | Calls Groq API, but trusts client-sent `userStats`/`transactions` instead of DB, hardcodes `$`, and returns HTTP `200` on failure. |

---

## 6. Critical Bugs

### BUG-01: Password Change Silently Fails 100% of the Time
- **Severity:** Critical
- **Category:** Authentication / Frontend-Backend Contract
- **Location:** `frontend/src/pages/Settings.js:875-886`, `frontend/src/context/SettingsContext.js:242-255`, `backend/routes/auth.js:226`
- **Evidence:**
  - `Settings.js:876` calls `await changePassword({ currentPassword: ..., newPassword: ... })` (passing 1 object).
  - `SettingsContext.js:242` expects `(currentPassword, newPassword)` and sends `api.post('/auth/change-password', ...)` (`POST`).
  - `backend/routes/auth.js:226` defines `router.put('/change-password', ...)` (`PUT`).
  - `SettingsContext.js:250` catches the `404` error and returns `{ success: false, error }` without throwing, so `Settings.js:881` clears the form and displays `toast.success('Password updated successfully')`.
- **Expected Behavior:** Password updates in MongoDB and errors surface to the user.
- **Actual Behavior:** Request 404s, password never changes, user is told it succeeded.
- **Recommended Fix:** Align `SettingsContext.changePassword` to use `api.put('/auth/change-password', { currentPassword, newPassword }, { token })`, pass two strings from `Settings.js`, check `result.success`, and revoke active sessions on password change.

### BUG-02: Goal Updates Risk Silent Data Loss in Mongoose
- **Severity:** Critical
- **Category:** Database / Data Integrity
- **Location:** `backend/models/User.js:34`, `backend/routes/goals.js:55-64`
- **Evidence:** `User.js` defines `goals: { type: Array, default: [] }` (untyped array). `goals.js:59` performs `user.goals[idx] = { ...user.goals[idx], ...req.body }; await user.save();` without `user.markModified('goals')`.
- **Expected Behavior:** Goal progress and edits persist reliably.
- **Actual Behavior:** Mongoose does not reliably detect in-place index replacement on untyped `Array` fields, risking silent loss of updates.
- **Recommended Fix:** Define a proper Mongoose subdocument schema for `goals` (or a separate `Goal` collection) and use atomic `$set` updates or `markModified('goals')`.

### BUG-03: Quick Add Transaction Fails When Description Is Omitted, Yet Shows Success Toast
- **Severity:** High
- **Category:** Transactions / UX
- **Location:** `frontend/src/pages/Dashboard.js:26-44, 160-165`, `frontend/src/context/TransactionContext.js:51-68`, `backend/routes/transactions.js:18-20`
- **Evidence:** `Dashboard.js:163` labels description `Description (optional)` and `handleSubmit` only checks `amount` and `category`. Backend `transactions.js:18` requires `description` and returns `400`. `TransactionContext.addTransaction` catches the error and returns `{ success: false }`, so `Dashboard.js:40` still executes `success('Transaction added successfully!')`.
- **Recommended Fix:** Either make `description` optional on the backend or required in `QuickAddTransaction`, and check `const res = await addTransaction(...)` before showing a success toast.

### BUG-04: `PUT /api/auth/preferences` Wipes Unspecified Preference Fields
- **Severity:** High
- **Category:** Backend / Data Loss
- **Location:** `backend/routes/auth.js:200-210`, `frontend/src/context/SettingsContext.js:217-226`
- **Evidence:** `Settings.js` calls `updatePreferences({ [key]: value })` (a partial patch). Backend `auth.js:203` overwrites the entire object: `{ preferences: { theme, language, dateFormat, currencyDisplay, defaultTransactionType } }`, setting the other 4 keys to `undefined`.
- **Recommended Fix:** Use dot-notation `$set` (`preferences.theme`, etc.) for only defined fields in `PUT /api/auth/preferences`.

### BUG-05: Division by Zero (`NaN` / `Infinity`) in Reports Analytics
- **Severity:** Medium
- **Category:** Financial Calculations
- **Location:** `frontend/src/pages/Reports.js:331-332, 402`
- **Evidence:**
  - `Reports.js:331-332`: `Object.values(monthlyTrends).reduce(...) / Object.keys(monthlyTrends).length` produces `NaN` if `monthlyTrends` is empty.
  - `Reports.js:402`: `((totalIncome - totalExpenses) * 6 / (totalExpenses * 6)) * 100` divides by `0` (`Infinity` or `NaN`) when `totalIncome > 0` and `totalExpenses === 0`.
- **Recommended Fix:** Guard all denominators with `> 0` checks before dividing.

### BUG-06: Edit Transaction Modal Breaks Existing Date & Swallows Errors
- **Severity:** Medium
- **Category:** Transactions / Frontend
- **Location:** `frontend/src/pages/Transactions.js:88-97, 421-428`
- **Evidence:** `startEdit` copies `transaction.date` (ISO string `YYYY-MM-DDTHH:mm:ss.sssZ` from MongoDB) directly into `<input type="date">`, which requires `YYYY-MM-DD` and otherwise renders blank. `handleUpdateTransaction` also ignores `{ success: false }` from `updateTransaction`.
- **Recommended Fix:** Format `transaction.date` to `YYYY-MM-DD` in `startEdit`, and check `result.success` before closing the modal.

### BUG-07: JSON Import Ignores Transactions; CSV Import Breaks on Quoted Commas
- **Severity:** Medium
- **Category:** Data Portability
- **Location:** `frontend/src/pages/Settings.js:306-378`
- **Evidence:** `exportData` (`line 277`) exports `{ profile, preferences, categories, transactions }`, but `importData` (`lines 308-314`) only imports `profile`, `preferences`, and `categories`. CSV import (`line 336`) uses `line.split(',')`, corrupting descriptions containing commas, and `hasValidHeaders` (`line 322`) uses `.some()` instead of `.every()`.
- **Recommended Fix:** Use a proper RFC-4180 CSV parser, validate all required headers with `.every()`, and import `data.transactions` in JSON mode.

---

## 7. Security Findings

| ID | Severity | Title & Location | Details & Remediation |
| :--- | :---: | :--- | :--- |
| **SEC-01** | **Critical** | **Wide-Open CORS with Credentials** (`backend/server.js:19-28`) | `origin` callback returns `callback(null, true)` even when `!allowedOrigins.includes(origin)`, while `credentials: true` is enabled. Any malicious site can read authenticated API responses. **Fix:** Return `callback(new Error('Not allowed by CORS'))` for unlisted origins in production. |
| **SEC-02** | **Critical** | **Session Revocation Bypass via Legacy JWT & `localStorage`** (`backend/middleware/auth.js:11-22`, `frontend/src/context/AuthContext.js:14`) | Frontend stores JWT in `localStorage` (XSS-accessible) and never uses cookies or `/api/auth/logout`. Even if a user revokes sessions via `/api/auth/sessions/revoke-all`, any 7-day JWT remains valid because `auth.js` does not check `Session` or user existence for JWTs. **Fix:** Remove JWT fallback or bind JWTs to a revocable `sessionId`, migrate frontend to `credentials: 'include'` `httpOnly` cookies, and call `/api/auth/logout`. |
| **SEC-03** | **High** | **Raw `sessionId` Exposed in Auth JSON Body** (`backend/routes/auth.js:58, 82`) | `/register` and `/login` return `sessionId: rawSessionId` in the JSON body alongside the `httpOnly` cookie, defeating `httpOnly` protection if stored client-side. **Fix:** Remove `sessionId` from JSON responses. |
| **SEC-04** | **High** | **No Rate Limiting on Auth or AI Endpoints** (`backend/routes/auth.js`, `backend/routes/ai.js`) | `/login`, `/register`, `/change-password`, and `/api/ai/*` have zero rate limiting, enabling brute-force password attacks and Groq API quota exhaustion. **Fix:** Add `express-rate-limit` per IP/account. |
| **SEC-05** | **High** | **Mass Assignment in `PUT /api/goals/:id`** (`backend/routes/goals.js:59`) | Spreads raw `req.body` into `user.goals[idx]`, allowing clients to overwrite `id`, `createdAt`, or inject arbitrary fields. **Fix:** Whitelist allowed fields (`name`, `description`, `target`, `deadline`, `category`, `currentAmount`, `progress`). |
| **SEC-06** | **Medium** | **User Enumeration on Login** (`backend/routes/auth.js:70-71`) | Returns `404 User not found` vs `401 Wrong password`, allowing attackers to enumerate registered emails/usernames. **Fix:** Return `401 Invalid credentials` for both. |
| **SEC-07** | **Medium** | **Untrusted Client Data & Prompt Injection in AI Routes** (`backend/routes/ai.js:11-45, 110-135`) | `/api/ai/chat` and `/api/ai/insights` accept `userStats` and `transactions` from `req.body` instead of querying MongoDB, and interpolate `message` directly into prompts. **Fix:** Query `Transaction` from MongoDB by `req.userId` and sanitize/bound user inputs. |
| **SEC-08** | **Medium** | **Missing Security Headers & Weak Password Policy** (`backend/server.js`, `backend/routes/auth.js:40, 226`) | No `helmet` middleware. Backend accepts empty/1-char passwords on `/register` and `/change-password` (6-char check is only in `Login.js`). **Fix:** Add `helmet()` and enforce minimum password length/complexity on backend. |
| **SEC-09** | **Low** | **CSV Formula Injection** (`frontend/src/utils/exportUtils.js:27-44`) | Unescaped cells starting with `=`, `+`, `-`, `@` can execute formulas in Excel. **Fix:** Prefix formula-triggering values with `'` and escape internal `"`. |

---

## 8. Financial Logic Audit

1. **Floating-Point Precision (`Number` instead of Integer Cents / `Decimal128`):**
   - `Transaction.js:7` stores `amount` as JS `Number` (IEEE 754 float). `TransactionContext.js` and `Dashboard.js` sum amounts directly with `.reduce((sum, t) => sum + t.amount, 0)`. Repeated decimal additions (e.g., `0.1 + 0.2`) accumulate floating-point drift.
2. **Sign & Amount Validation Gaps:**
   - `TransactionContext.js:55` coerces expense amounts to negative (`-Math.abs(parseFloat(amount))`) and income to positive.
   - However, `backend/routes/transactions.js:24` stores `Number(amount)` with **no validation** for `NaN`, `Infinity`, `0`, or negative numbers, and `PUT /:id` omits `{ runValidators: true }`, allowing invalid `type` values.
3. **Misleading Dashboard & Context Calculations:**
   - `TransactionContext.getStats()` (`lines 97-109`) names all-time sums `monthlyIncome` and `monthlyExpenses`, and fabricates `savings: netBalance > 0 ? netBalance * 0.2 : 0`.
   - `Dashboard.js:206-217` repeats the same fake `savings` calculation and titles cards `Monthly Income` / `Monthly Expenses` even when `selectedPeriod` is `all`, `week`, or `year`.
   - `Dashboard.js:261` filters categories by `t.type === 'expense'`, whereas `Reports.js:26` filters by `t.amount < 0` — inconsistent predicates.
4. **Timezone & Date Boundary Inconsistencies:**
   - `dateFilters.js:12` constructs `startOfToday` in browser local time (`new Date(now.getFullYear(), ...)`), while `Dashboard.js:37` saves `new Date().toISOString().split('T')[0]` (UTC date). Near midnight in non-UTC timezones (e.g., `Asia/Kolkata` +05:30), a transaction added between 00:00 and 05:30 local time is stamped with *yesterday's* UTC date.
5. **Currency Formatting & Hardcoding:**
   - `SettingsContext.js:69-176` defaults `compact = true`, turning `₹1,550` into `₹1.6K` (losing exact financial precision) and formatting negative compact numbers as `₹-1.5K`.
   - `Dashboard.js:135` hardcodes `₹`, while `Goals.js:179-197`, `exportUtils.js`, and `backend/routes/ai.js:33` hardcode `$`, ignoring the user's `currency` setting.

---

## 9. Database Audit

- **Missing Indexes (`backend/models/Transaction.js`):** `userId` has no `index: true`, and there is no compound index `{ userId: 1, date: -1 }`. Every `GET /api/transactions` performs a collection scan as data grows.
- **Unstructured Goals (`backend/models/User.js:34`):** `goals` is an untyped `Array` embedded in `User`. Concurrent `POST /goals` or `PUT /goals/:id` requests suffer from read-modify-write race conditions (last write wins), and in-place mutations risk silent data loss without `markModified('goals')`.
- **Orphaned Sessions (`backend/routes/auth.js:255-267`):** `DELETE /delete-account` deletes `Transaction` and `User` documents, but leaves `Session` documents in MongoDB until TTL expiry.
- **Username Collision (`backend/routes/auth.js:42`):** `username = email.split('@')[0]` with `unique: true` causes `alice@gmail.com` and `alice@outlook.com` to collide.
- **No DB Transactions:** Multi-step operations (`clear-data`, `delete-account`) run sequential queries without a MongoDB session/transaction.

---

## 10. API Audit

| Method & Route | Auth | Validation | Issues / Risks |
| :--- | :---: | :--- | :--- |
| `GET /api/health` | None | None | Safe; returns DB readyState & uptime. |
| `POST /api/auth/register` | None | None | Crashes (`500`) if `email` missing; username collision; no password strength; returns raw `sessionId`; no rate limit. |
| `POST /api/auth/login` | None | None | Crashes (`500`) if `email` missing; user enumeration (`404` vs `401`); returns raw `sessionId`; no rate limit. |
| `GET /api/auth/me` | `auth` | None | Unused by frontend. |
| `POST /api/auth/logout` | `auth` | None | Only revokes `req.sessionId`; ignores legacy JWT; unused by frontend. |
| `GET /api/auth/sessions` | `auth` | None | Unused by frontend. |
| `DELETE /api/auth/sessions/:id` | `auth` | None | Invalid ObjectId causes `500` CastError; unused by frontend. |
| `POST /api/auth/sessions/revoke-all` | `auth` | None | Does not invalidate legacy JWTs; unused by frontend. |
| `GET /api/auth/profile` | `auth` | None | OK (`-password`). |
| `PUT /api/auth/profile` | `auth` | `runValidators` | Allows arbitrary `profilePicture` base64 size; no phone/DOB validation. |
| `PUT /api/auth/preferences` | `auth` | `runValidators` | Overwrites entire `preferences` object, wiping omitted fields to `undefined`. |
| `PUT /api/auth/categories` | `auth` | `runValidators` | Replaces entire `categories`; no item validation. |
| `PUT /api/auth/change-password` | `auth` | None | No `newPassword` validation; doesn't revoke sessions; frontend calls `POST`. |
| `DELETE /api/auth/clear-data` | `auth` | Password check | Leaves `categories` unchanged in DB; non-atomic. |
| `DELETE /api/auth/delete-account` | `auth` | Password check | Leaves orphaned `Session` docs; non-atomic. |
| `GET /api/transactions` | `auth` | None | No pagination, no filtering, unindexed `userId` query. |
| `POST /api/transactions` | `auth` | Basic truthiness | Accepts `amount <= 0` or `NaN` (`500`); invalid `date`/`type` returns `500` instead of `400`. |
| `PUT /api/transactions/:id` | `auth` | None | Missing `{ runValidators: true }`; accepts invalid `type`, `amount <= 0`; invalid `:id` returns `500`. |
| `DELETE /api/transactions/:id` | `auth` | None | Invalid `:id` returns `500` CastError. |
| `GET /api/goals` | `auth` | None | Loads full `User` doc (including password hash in memory). |
| `POST /api/goals` | `auth` | Basic truthiness | Accepts `NaN` or `<= 0` `target`; race condition on `user.save()`. |
| `PUT /api/goals/:id` | `auth` | None | Mass assignment (`...req.body`); missing `markModified('goals')`; race condition. |
| `DELETE /api/goals/:id` | `auth` | None | Race condition on `user.save()`. |
| `POST /api/ai/chat` | `auth` | `message` required | Trusts client `userStats`/`transactions`; prompt injection; hardcodes `$`; returns `200` on error. |
| `POST /api/ai/insights` | `auth` | None | Same as `/chat`; no check for missing `GROQ_API_KEY`. |

---

## 11. Frontend and UX Audit

- **Navigation & Routing Bugs:** `App.js:97-105` has no `<Route path="*">` fallback (unknown paths render a blank main area). `Dashboard.js:393` and `Reports.js:119` use `<a href="/transactions">` instead of `<Link to="/transactions">`, forcing full page reloads. `MobileNav.js:7-13` omits `/goals` and renders empty `icon: ''` strings.
- **Broken Feedback Loops:** `Dashboard.js:40`, `Transactions.js:84, 96`, and `Settings.js:96, 173, 881` ignore `{ success: false }` return values and show false success toasts or close modals on failure.
- **Missing Core UX:** `Transactions.js` has no search input, no category filter, and no income/expense filter. `Goals.js` has no empty state and no delete button despite `deleteGoal` existing in `GoalsContext.js`.
- **Dead / Empty Files:** `ErrorBoundary.js` (0 bytes), `NetworkStatus.js` (0 bytes), `useTheme.js` (0 bytes), plus unused chart components (`ScrollableChart.js`, `FixedAxisChart.js`, `TransactionCharts.js`, `Icons.js`).
- **Accessibility:** Modals in `Transactions.js` and `Settings.js` lack `role="dialog"`, `aria-modal="true"`, Escape-key handling, and focus trapping.

---

## 12. Performance Audit

- **Frontend Build Size:** `npm run build` succeeded (`main.f69eae42.js` = `81.61 kB` gzipped, `main.42b27501.css` = `7.24 kB` gzipped). Bundle size is lean, though `App.js` eagerly imports all 7 pages without `React.lazy` code splitting.
- **Unbounded Queries & In-Memory Processing:** `GET /api/transactions` returns all transactions at once. With thousands of transactions, both MongoDB (unindexed `userId` scan) and React (`filterTransactionsByPeriod` + `useInfiniteScroll` slicing in memory) will degrade.
- **Unnecessary DB Writes:** `backend/middleware/auth.js:48-49` executes `session.save()` on every single authenticated API request to update `lastActivityAt`.
- **Excessive Re-fetching / Re-renders:** `Dashboard.js` and `Reports.js` compute `getChartData()`, `getCategoryBreakdown()`, and `getMonthlyTrends()` on every render without `useMemo` (unlike `filteredTransactions` in `Dashboard.js`).

---

## 13. Dependencies and Configuration

- **Unused / Mismatched Dependencies:** `frontend/package.json` includes `"typescript": "4.9.5"` in `devDependencies` even though no TypeScript files exist. `README.md` claims React 19, Tailwind CSS, and Chart.js, none of which are installed.
- **Environment Configuration Drift:** `backend/.env.example` lists `FRONTEND_URL`, which is absent from `backend/.env`; `backend/.env` contains `DB_NAME` and `REACT_APP_API_URL`, which are absent from `backend/.env.example`.
- **Vulnerability Audit:** `npm audit` failed in both `backend/` and `frontend/` due to sandbox network isolation (`getaddrinfo EAI_AGAIN registry.npmjs.org`).

---

## 14. Testing Report

| Check | Command Executed | Actual Result |
| :--- | :--- | :--- |
| **Backend Syntax** | `node -c backend/server.js && node -c backend/middleware/auth.js && node -c backend/routes/auth.js && node -c backend/routes/transactions.js && node -c backend/routes/goals.js && node -c backend/routes/ai.js` | **Passed** (`Backend syntax OK`) |
| **Frontend Tests** | `cd frontend && npm test -- --watchAll=false --passWithNoTests` | **0 tests found** (exited 0 due to `--passWithNoTests`) |
| **Frontend Build** | `cd frontend && npm run build` | **Passed** (`81.61 kB` JS, `7.24 kB` CSS gzipped; warnings about outdated `caniuse-lite`) |
| **Dependency Audit** | `npm audit --json` (backend & frontend) | **Failed** (`EAI_AGAIN registry.npmjs.org` — no network in sandbox) |

**Critical Missing Test Coverage:**
1. Transaction CRUD, negative/zero/NaN amount rejection, and user ownership isolation (`user A` vs `user B`).
2. Financial aggregations (period boundaries, timezone edge cases, floating-point totals, zero-expense division guards).
3. Auth lifecycle (registration collision, login enumeration, JWT vs session revocation, logout, password change).
4. Goal updates (`markModified` persistence, mass-assignment rejection).
5. Settings partial preference updates and CSV/JSON import/export round-trips.

---

## 15. Local vs GitHub vs Production Comparison

- **Local Working Directory vs `origin/master` (`0d52b68`):**
  - Local is on branch `feature/server-side-sessions` with **uncommitted changes** (`git diff --stat origin/master`: `227 insertions(+), 16 deletions(-)` across `backend/middleware/auth.js`, `backend/package.json`, `backend/package-lock.json`, `backend/routes/auth.js`, `backend/server.js`, plus untracked `backend/models/Session.js` and `frontend/build/`).
  - **Architectural Drift:** The local branch introduces server-side `Session` management on the backend, while `origin/master` uses stateless JWTs and the local frontend has **not** been updated to use cookies or `/api/auth/logout`.
- **Live Vercel Production (`https://krushal-finance-tracker.vercel.app/`):**
  - Could not be inspected directly because Chrome DevTools MCP was not connected and external network access is disabled in the sandbox.

---

## 16. Issues Ranked by Priority

- **P0 — Critical (Fix Immediately):**
  1. Fix wide-open CORS in `backend/server.js:19-28` (reject unlisted origins).
  2. Unify authentication: remove JWT bypass or bind JWTs to revocable sessions, migrate frontend to `httpOnly` cookie (`credentials: 'include'`), and wire `/api/auth/logout` (`SEC-02`, `SEC-03`).
  3. Fix `changePassword` (`Settings.js:876`, `SettingsContext.js:244`) so password updates actually work and errors are shown (`BUG-01`).
  4. Fix `goals` persistence (`User.js:34`, `goals.js:59`) with a subdocument schema / `markModified('goals')` and whitelist fields (`BUG-02`, `SEC-05`).
- **P1 — High (Fix Before Real-World Usage):**
  5. Add backend input validation (`amount > 0`, finite numbers, valid `date`, `runValidators: true` on `PUT`, password strength, email format).
  6. Add `express-rate-limit` on `/api/auth/*` and `/api/ai/*`, plus `helmet()` (`SEC-04`, `SEC-08`).
  7. Fix `PUT /api/auth/preferences` partial-update overwrite (`BUG-04`).
  8. Fix financial calculation correctness: remove fake `savings = netBalance * 0.2`, fix `monthlyIncome` labels vs all-time totals, guard `Reports.js` divisions by zero (`BUG-05`), and store/round currency safely.
  9. Fix `QuickAddTransaction` (`BUG-03`), `Edit Transaction` date formatting (`BUG-06`), and error propagation across all contexts.
  10. Query MongoDB directly in `/api/ai/chat` and `/api/ai/insights` instead of trusting `req.body` (`SEC-07`).
- **P2 — Medium (Important Improvements):**
  11. Add MongoDB index `{ userId: 1, date: -1 }` on `Transaction` and implement backend pagination + filtering.
  12. Fix JSON transaction import, CSV quote/formula handling (`BUG-07`, `SEC-09`), and remove fake `.txt` PDF export.
  13. Fix user enumeration on `/login` (`SEC-06`), username collision on `/register`, and orphaned `Session` cleanup on `delete-account`.
  14. Add automated backend + frontend test suite for auth, ownership isolation, and financial math.
- **P3 — Low (Maintenance & Polish):**
  15. Delete 0-byte files (`ErrorBoundary.js`, `NetworkStatus.js`, `useTheme.js`) and unused chart/package artifacts (`typescript`).
  16. Split `Settings.js` (1,363 lines) into focused tab components, add `<Route path="*">`, replace `<a href>` with `<Link>`, and update `README.md` to match reality.

---

## 17. Recommended Remediation Roadmap

| Phase | Focus | Target Modules | Expected Impact |
| :--- | :--- | :--- | :--- |
| **Phase A** | Critical Security & Data Integrity | `server.js`, `middleware/auth.js`, `routes/auth.js`, `AuthContext.js`, `api.js`, `models/User.js`, `routes/goals.js` | Closes CORS bypass, unifies session revocation, prevents goal data loss and mass assignment. |
| **Phase B** | Financial Calculation Correctness | `TransactionContext.js`, `Dashboard.js`, `Reports.js`, `SettingsContext.js`, `routes/transactions.js` | Eliminates fake savings/monthly labels, `NaN`/`Infinity` crashes, negative/zero amounts, and currency mismatches. |
| **Phase C** | Core Feature Reliability | `Settings.js`, `SettingsContext.js`, `Transactions.js`, `exportUtils.js`, `routes/ai.js` | Fixes password change, partial preference updates, edit-date bug, CSV/JSON import, and AI data trust. |
| **Phase D** | Architecture & Code Quality | `Settings.js`, `App.js`, `MobileNav.js`, dead files, `README.md` | Removes 0-byte/dead code, fixes routing/navigation, and breaks up 1,363-line monolith. |
| **Phase E** | Performance | `models/Transaction.js`, `routes/transactions.js`, `middleware/auth.js`, `Reports.js` | Adds `{ userId: 1, date: -1 }` index, pagination, throttled session activity writes, and memoized charts. |
| **Phase F** | UI/UX & Accessibility | `Transactions.js`, `Goals.js`, `Dashboard.js`, modals | Adds search/category filters, goal deletion, empty states, and accessible modal semantics. |
| **Phase G** | Testing & Deployment Hardening | Backend & Frontend test suites, `.env.example`, Git workflow | Establishes regression coverage for financial/auth logic and reconciles local branch with `origin/master` and Vercel. |

---

## 18. Final Verdict

1. **Is this project technically sound?** **No.** Core flows (password change, session logout, partial preferences, goal updates) have confirmed bugs, and financial metrics mix fake formulas with unvalidated inputs.
2. **Is it safe to use with real financial data?** **No.** Wide-open CORS (`credentials: true`), `localStorage` JWTs, unrevocable legacy tokens, and missing rate limiting/validation make it unsafe for real user data.
3. **Is it ready for production?** **No.** It has zero automated tests, uncommitted/divergent local auth changes, and multiple silent-failure UX bugs.
4. **What are its biggest weaknesses?** Broken authentication/session boundary, unvalidated financial inputs and misleading calculations, silent error swallowing in React contexts, and zero test coverage.
5. **What are its strongest engineering decisions?** Using `bcryptjs` for password hashing, scoping `Transaction` queries by `req.userId`, using SHA-256 hashed tokens with a MongoDB TTL index in the new `Session` model, and keeping the production frontend bundle lean (`81.61 kB` gzipped).
6. **What are the five most important improvements?** (1) Fix CORS & unify `httpOnly` session auth; (2) Fix `changePassword` & error propagation; (3) Fix `goals` schema/persistence & `preferences` partial updates; (4) Add backend validation, indexes, and rate limiting; (5) Fix financial math (`savings`, `monthly` labels, `Reports.js` division by zero) and add tests.
7. **Would you approve this project in a professional engineering code review?** **No — Request Changes (Reject for Production).**

