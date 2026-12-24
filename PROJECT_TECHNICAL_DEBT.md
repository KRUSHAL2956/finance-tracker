# Project Technical Debt Register

**Generated:** 2026-12-24

## 1. Dead Code & Unused Files
- `frontend/src/hooks/useInfiniteScroll.js` (28 lines): Client-side slice pagination hook that is not imported anywhere in `frontend/src/`. `Transactions.js` uses `IntersectionObserver` + server-side pagination instead.
- `LineChart` in `frontend/src/components/Charts.js`: Defined and exported alongside `PieChart` and `BarChart`, but never imported by any page.
- `backend/.env` retains an unused legacy `JWT_SECRET` variable (untracked).

## 2. Oversized Files & God Components
- `frontend/src/styles/index.css` (**2,071 lines**): Monolithic global stylesheet containing base tokens, layout, dashboard, transactions, reports, goals, settings, dark theme overrides, and responsive media queries.
- `frontend/src/pages/Transactions.js` (**797 lines**): Combines search/filter bar, infinite-scroll observer, summary strip, table/cards, create/edit modal, and delete confirmation modal in one file.
- `frontend/src/styles/AIAssistant.css` (**686 lines**): Separate large stylesheet.
- `frontend/src/components/AnalyticsCharts.js` (**622 lines**): Large combined SVG analytics component.
- `frontend/src/pages/Reports.js` (**584 lines**), `Dashboard.js` (**496 lines**), `Charts.js` (**495 lines**), `AIAssistant.js` (**461 lines**), `Goals.js` (**451 lines**).

## 3. Duplication & Inconsistent Patterns
- **Chart Implementations:** Three separate chart modules (`Charts.js`, `DashboardCharts.js`, `AnalyticsCharts.js`) implement custom inline SVG charts with overlapping tooltip/legend/formatting code.
- **Goals Architecture:** `User.goals` is an untyped embedded array on the `User` document (`backend/models/User.js:36`), unlike `Transaction` and `Session` which are dedicated Mongoose models with indexes and schema validation.
- **Goal Progress Math:** `GoalsContext.js:73-75` uses raw JavaScript floating-point addition rather than the integer minor-unit helpers in `financeCalculations.js`.
- **Error Propagation:** `GoalsContext.incrementProgress` catches and logs errors without rethrowing, whereas `addGoal`, `updateGoal`, and `deleteGoal` rethrow errors.
- **Date Filtering Timezone:** `frontend/src/utils/dateFilters.js` uses `Asia/Kolkata` (`+05:30`), while `backend/routes/transactions.js:49` interprets date-only `endDate` in UTC (`T23:59:59.999Z`).

## 4. Scalability & Operational Debt
- **In-Memory Rate Limiter (`backend/middleware/rateLimit.js`):** Per-process `Map` without a `maxEntries` cap and without Redis backing for multi-instance deployments.
- **Unpaginated Export Fetch:** `TransactionContext.ensureAllTransactions()` calls `GET /api/transactions` without `page`/`limit`, loading all transactions into memory at once for `Reports.js` and full exports.
- **Two DB Queries per Authenticated Request:** `backend/middleware/auth.js` runs `Session.findOne` and `User.exists` on every authenticated request.
- **Superficial Frontend Layout Test:** `frontend/src/styles/responsiveLayout.test.js` inspects CSS/JS source text via regex rather than rendering components or measuring layout overflow.
- **Documentation Drift:** `README.md` still references Phases A–C tests, omits `rateLimit.js`/`securityHeaders.js`/`logger.js`, omits `/privacy` and `PrivacyPolicy.js`, omits `GROQ_TIMEOUT_MS`/`AUTH_RATE_LIMIT_MAX`/`AI_RATE_LIMIT_MAX`/`LOG_LEVEL`, and lists dead `useInfiniteScroll`.

