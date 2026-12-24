# Project Feature Matrix

**Generated:** 2026-12-24

| Feature | Frontend | Backend API | Database | Tests | Actual Status |
|---|---|---|---|---|---|
| **User Registration** | `Login.js`, `AuthContext.js` | `POST /api/auth/register` (`auth.js`) | `User`, `Session` | `phaseA`, `phaseG2`, `Login.ux.test.js` | **Implemented but partially verified** (live prod untested; `username` email-prefix collision bug exists) |
| **User Login & Session Restore** | `Login.js`, `AuthContext.js` (`api.me`) | `POST /api/auth/login`, `GET /api/auth/me` | `User`, `Session` | `phaseA`, `phaseG2` | **Fully implemented and verified** (locally) |
| **Logout & Active Sessions** | `Header.js`, `SecuritySettings.js` | `POST /logout`, `GET /sessions`, `DELETE /sessions/:id`, `POST /sessions/revoke-all` | `Session` (`revokedAt`) | `phaseA`, `SecuritySettings.sessions.test.js` | **Fully implemented and verified** (locally) |
| **Password Change** | `SecuritySettings.js` | `PUT /api/auth/change-password` | `User`, `Session` | `phaseC.core.test.js` | **Fully implemented and verified** |
| **Profile & Preferences** | `ProfileSettings.js`, `PreferencesSettings.js`, `SettingsContext.js` | `PUT /api/auth/profile`, `PUT /api/auth/preferences` | `User` | `phaseC.core.test.js`, `ThemeAndA11y.test.js` | **Fully implemented and verified** |
| **Categories Management** | `CategorySettings.js`, `SettingsContext.js` | `PUT /api/auth/categories` | `User.categories` | `phaseC.core.test.js`, `Dashboard.quickAdd.test.js` | **Fully implemented and verified** |
| **Clear Data & Delete Account** | `DataManagementSettings.js`, `SettingsContext.js` | `DELETE /api/auth/clear-data`, `DELETE /api/auth/delete-account` | `User`, `Transaction`, `Session` | `phaseA`, `phaseC.core.test.js` | **Implemented but partially verified** (`delete-account` lacks `password` type guard on missing body) |
| **Transactions CRUD** | `Transactions.js`, `Dashboard.js`, `TransactionContext.js` | `GET/POST/PUT/DELETE /api/transactions` | `Transaction` | `phaseB`, `phaseC`, `Transactions.delete.test.js` | **Fully implemented and verified** |
| **Transaction Search, Filter & Pagination** | `Transactions.js` (`IntersectionObserver`), `TransactionContext.js` | `GET /api/transactions?page=&limit=...`, `GET /api/transactions/summary` | `Transaction` (compound indexes) | `phaseE.performance.test.js`, `Transactions.filters.test.js` | **Implemented but partially verified** (backend `endDate` uses UTC vs frontend `Asia/Kolkata`) |
| **Dashboard Summaries & Quick Add** | `Dashboard.js`, `DashboardCharts.js`, `financeCalculations.js` | `GET /api/transactions/summary`, `POST /api/transactions` | `Transaction` | `phaseB.calculations`, `Dashboard.quickAdd.test.js` | **Fully implemented and verified** |
| **Reports, Charts & Forecast** | `Reports.js`, `Charts.js`, `AnalyticsCharts.js` | `GET /api/transactions` (via `ensureAllTransactions`) | `Transaction` | `phaseB.remediation.test.mjs`, `phaseE` | **Fully implemented and verified** |
| **Data Import & Export (CSV/XLS/JSON)** | `DataManagementSettings.js`, `Reports.js`, `exportUtils.js` | `GET /api/transactions`, `POST /api/transactions` | `Transaction` | `phaseC.importExport.test.mjs`, `phaseE` | **Fully implemented and verified** |
| **Financial Goals** | `Goals.js`, `GoalsContext.js` | `GET/POST/PUT/DELETE /api/goals` | `User.goals` (embedded array) | `phaseC.core.test.js`, `Goals.ux.test.js` | **Partially implemented / Weak backend validation** (`POST`/`PUT` accept invalid numbers; `DELETE` returns 200 on missing ID; `incrementProgress` swallows errors) |
| **AI Chat & Insights** | `AIAssistant.js`, `api.js` | `POST /api/ai/chat`, `POST /api/ai/insights` | `Transaction`, `User` | `phaseG2.security.test.js` (mocked Groq) | **Implemented but partially verified** (live Groq API & production rate behavior unverified) |
| **Privacy Policy & AI Disclosure** | `PrivacyPolicy.js`, `Login.js`, `DataManagementSettings.js` | None (static route `/privacy`) | None | `PrivacyPolicy.test.js` | **Partially implemented** (3 unresolved owner/contact/retention placeholders) |
| **Rate Limiting & Security Headers** | `api.js` (`credentials`, `X-CSRF-Token`) | `rateLimit.js`, `securityHeaders.js` | None (in-memory `Map`) | `phaseG2.security.test.js` | **Implemented but partially verified** (per-process `Map`, no `maxEntries` cap) |
| **Structured Logging & Health Check** | `RouteErrorBoundary.js`, `Toast.js` | `logger.js`, `requestLogger.js`, `errorHandler.js`, `GET /api/health` | Mongoose `readyState` | `phaseG3.operational.test.js`, `RouteErrorBoundary.test.js` | **Fully implemented and verified** (locally) |

