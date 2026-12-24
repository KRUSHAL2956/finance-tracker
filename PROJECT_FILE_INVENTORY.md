# Project File Inventory

**Generated:** 2026-12-24  
**Scope:** Complete repository file tree and inventory of source, test, configuration, and documentation files (`node_modules/`, `.git/`, and `frontend/build/` excluded from file listing).

---

## 1. Complete File Tree

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── .gitignore
├── AUDIT_REPORT.md
├── PHASE_B_REVIEW.md
├── PHASE_C_REPORT.md
├── PHASE_D_REPORT.md
├── PHASE_E_CLOSURE_REPORT.md
├── PHASE_E_INDEPENDENT_REVIEW.md
├── PHASE_E_REPORT.md
├── PHASE_F2_REPORT.md
├── PHASE_F3_REPORT.md
├── PHASE_F4_REPORT.md
├── PHASE_F5_REPORT.md
├── PHASE_F_UI_UX_AUDIT.md
├── PHASE_G1_PRODUCTION_READINESS_AUDIT.md
├── PHASE_G2_SECURITY_REMEDIATION_REPORT.md
├── PHASE_G3_OPERATIONAL_READINESS_REPORT.md
├── PHASE_G4_FINAL_PRODUCTION_READINESS_REPORT.md
├── README.md
├── backend/
│   ├── .env (untracked)
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   ├── rateLimit.js
│   │   ├── requestLogger.js
│   │   └── securityHeaders.js
│   ├── models/
│   │   ├── Session.js
│   │   ├── Transaction.js
│   │   └── User.js
│   ├── routes/
│   │   ├── ai.js
│   │   ├── auth.js
│   │   ├── goals.js
│   │   └── transactions.js
│   ├── tests/
│   │   ├── phaseA.security.test.js
│   │   ├── phaseB.calculations.test.mjs
│   │   ├── phaseB.remediation.test.mjs
│   │   ├── phaseB.validation.test.js
│   │   ├── phaseC.core.test.js
│   │   ├── phaseC.importExport.test.mjs
│   │   ├── phaseE.performance.test.js
│   │   ├── phaseG2.security.test.js
│   │   └── phaseG3.operational.test.js
│   └── utils/
│       └── logger.js
└── frontend/
    ├── .env (untracked)
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── public/
    │   └── index.html
    └── src/
        ├── App.js
        ├── index.js
        ├── components/
        │   ├── AnalyticsCharts.js
        │   ├── Charts.js
        │   ├── DashboardCharts.js
        │   ├── Header.js
        │   ├── MobileNav.js
        │   ├── RouteErrorBoundary.js
        │   ├── RouteErrorBoundary.test.js
        │   ├── Sidebar.js
        │   ├── SkeletonLoader.js
        │   ├── Toast.js
        │   └── settings/
        │       ├── CategorySettings.js
        │       ├── DataManagementSettings.js
        │       ├── PreferencesSettings.js
        │       ├── ProfileSettings.js
        │       ├── SecuritySettings.js
        │       └── SecuritySettings.sessions.test.js
        ├── context/
        │   ├── AuthContext.js
        │   ├── GoalsContext.js
        │   ├── SettingsContext.js
        │   ├── ThemeAndA11y.test.js
        │   ├── ToastContext.js
        │   └── TransactionContext.js
        ├── hooks/
        │   ├── useContainerSize.js
        │   └── useInfiniteScroll.js
        ├── pages/
        │   ├── AIAssistant.js
        │   ├── Dashboard.js
        │   ├── Dashboard.quickAdd.test.js
        │   ├── Goals.js
        │   ├── Goals.ux.test.js
        │   ├── Login.js
        │   ├── Login.ux.test.js
        │   ├── PrivacyPolicy.js
        │   ├── PrivacyPolicy.test.js
        │   ├── Reports.js
        │   ├── Settings.js
        │   ├── Transactions.delete.test.js
        │   ├── Transactions.filters.test.js
        │   └── Transactions.js
        ├── services/
        │   └── api.js
        ├── styles/
        │   ├── AIAssistant.css
        │   ├── Login.css
        │   ├── index.css
        │   └── responsiveLayout.test.js
        └── utils/
            ├── dateFilters.js
            ├── exportUtils.js
            └── financeCalculations.js
```

---

## 2. Important File Inventory

### Backend

| File Path | Purpose | Layer | Dependencies | Status | Quality | Concerns |
|---|---|---|---|---|---|---|
| `backend/server.js` | Express bootstrap, CORS, security headers, DB connect, health, graceful shutdown | Backend | `express`, `mongoose`, `cors`, `cookie-parser`, `dotenv`, `middleware/*`, `utils/logger` | Active | Good | Serves `frontend/build` in prod if present even when frontend is hosted separately on Vercel |
| `backend/middleware/auth.js` | `httpOnly` `session_id` cookie verification, SHA-256 lookup, CSRF check, throttled `lastActivityAt` | Backend | `crypto`, `models/Session`, `models/User` | Active | Good | Performs `Session.findOne` + `User.exists` on every authenticated request |
| `backend/middleware/rateLimit.js` | In-memory window rate limiter with periodic cleanup | Backend | None | Active | Acceptable | Per-process `Map`; no `maxEntries` cap for high-cardinality IP floods within one window |
| `backend/middleware/securityHeaders.js` | Sets CSP, HSTS (prod), `X-Frame-Options`, `CORP`, etc. | Backend | None | Active | Good | Zero-dependency Helmet equivalent |
| `backend/middleware/requestLogger.js` | Attaches `X-Request-Id` and logs `http_request` JSON | Backend | `crypto`, `utils/logger` | Active | Good | None |
| `backend/middleware/errorHandler.js` | Centralized JSON error response + sanitized 500s in prod | Backend | `utils/logger` | Active | Good | Non-prod mode returns raw `err.message` |
| `backend/utils/logger.js` | Structured JSON logger with string sanitization & key redaction | Backend | None | Active | Good | None |
| `backend/models/User.js` | User schema, bcrypt pre-save hook, preferences, categories, embedded `goals` | Database | `mongoose`, `bcryptjs` | Active | Acceptable | `goals` is an untyped `Array`; `username` derived from email prefix causes cross-domain collisions |
| `backend/models/Session.js` | Server-side session schema with TTL index (`expiresAt`) & compound index | Database | `mongoose` | Active | Good | None |
| `backend/models/Transaction.js` | Financial transaction schema with finite non-zero validator & compound indexes | Database | `mongoose` | Active | Good | Uses `Number` (JS IEEE-754) rather than `Decimal128`, mitigated by 2-decimal rounding & integer minor-unit math |
| `backend/routes/auth.js` | Register, login, `/me`, logout, sessions, profile, preferences, categories, password, clear-data, delete-account | Backend | `User`, `Session`, `Transaction`, `auth`, `rateLimit` | Active | Acceptable | `username = email.split('@')[0]` collision; `delete-account` lacks `req.body` / `password` type guard |
| `backend/routes/transactions.js` | Paginated/filtered CRUD + `/summary` MongoDB minor-unit aggregation | Backend | `Transaction`, `mongoose`, `auth` | Active | Good | Date-only `endDate` uses UTC `T23:59:59.999Z` vs frontend `Asia/Kolkata` |
| `backend/routes/goals.js` | Embedded user goal CRUD | Backend | `User`, `auth`, `crypto` | Active | **Problematic** | Lacks numeric validation on `POST`/`PUT` (`target`, `currentAmount`, `progress`); `DELETE` returns `200` on missing ID |
| `backend/routes/ai.js` | Groq AI chat & insights using DB-derived context + `AbortController` timeout | Backend | `Transaction`, `User`, `auth`, `rateLimit`, `fetch` | Active | Good | Dependent on `GROQ_API_KEY`; external calls unverified live |

### Frontend

| File Path | Purpose | Layer | Dependencies | Status | Quality | Concerns |
|---|---|---|---|---|---|---|
| `frontend/src/App.js` | Top-level providers, theme init, `/privacy` fallback, lazy routes + `RouteErrorBoundary` | Frontend | `react-router-dom`, contexts, lazy pages | Active | Acceptable | Unauthenticated state uses `showLogin` boolean alongside router `useLocation()` |
| `frontend/src/services/api.js` | Centralized `fetch` client with `credentials: 'include'` and `X-CSRF-Token` | Frontend | None | Active | Good | Falls back to `http://localhost:5000/api` if `REACT_APP_API_URL` unset |
| `frontend/src/context/AuthContext.js` | Auth state, `/me` session restore, login/register/logout/profile | Frontend | `api`, `setCsrfToken` | Active | Good | None |
| `frontend/src/context/TransactionContext.js` | Paginated list, `serverSummary`, lazy `ensureAllTransactions` for charts/exports | Frontend | `api`, `AuthContext`, `financeCalculations` | Active | Good | Holds both paginated and full-export state in one context |
| `frontend/src/context/SettingsContext.js` | Theme, currency formatting, date formatting, categories, clearData, deleteAccount | Frontend | `AuthContext`, `api` | Active | Acceptable | Duplicates fallback currency/date formatting logic |
| `frontend/src/context/GoalsContext.js` | Goal list state & CRUD wrappers | Frontend | `api`, `AuthContext` | Active | **Problematic** | `incrementProgress` swallows errors, uses float math, and divides by `goal.target` without `> 0` guard |
| `frontend/src/context/ToastContext.js` | Global toast notification queue | Frontend | None | Active | Good | None |
| `frontend/src/hooks/useContainerSize.js` | `ResizeObserver` hook for SVG charts | Frontend | React | Active | Good | None |
| `frontend/src/hooks/useInfiniteScroll.js` | Legacy client-side slice pagination hook | Frontend | React | **Unused** | Poor | Dead code; not imported anywhere (`Transactions.js` uses `IntersectionObserver` directly) |
| `frontend/src/pages/Transactions.js` | Transaction list, search/filters, infinite scroll, create/edit/delete modals (797 lines) | Frontend | Contexts, `SkeletonLoader` | Active | **Problematic** | Oversized component (797 lines) mixing filtering, infinite scroll, and 2 modals |
| `frontend/src/pages/Reports.js` | Period analytics, charts, cash-flow forecast, exports (584 lines) | Frontend | Contexts, `Charts`, `AnalyticsCharts`, `exportUtils` | Active | Acceptable | Oversized (584 lines); triggers `ensureAllTransactions()` on mount |
| `frontend/src/pages/Dashboard.js` | Summary cards, Quick Add, recent transactions, mini chart (496 lines) | Frontend | Contexts, `DashboardCharts`, `SkeletonLoader` | Active | Acceptable | Oversized (496 lines) |
| `frontend/src/pages/Goals.js` | Savings goals UI, custom progress input, delete confirmation (451 lines) | Frontend | `GoalsContext`, `SettingsContext`, `ToastContext` | Active | Acceptable | Relies on `GoalsContext.incrementProgress` |
| `frontend/src/pages/AIAssistant.js` | AI chat & insights UI (461 lines) | Frontend | `api`, `SettingsContext`, `ToastContext` | Active | Acceptable | Inline chat state not persisted across navigation |
| `frontend/src/pages/Settings.js` | Tabbed container for 5 settings subcomponents (85 lines) | Frontend | `components/settings/*` | Active | Good | Refactored cleanly in Phase D |
| `frontend/src/pages/Login.js` | Sign in / Sign up form + `/privacy` link (265 lines) | Frontend | `AuthContext`, `ToastContext` | Active | Good | None |
| `frontend/src/pages/PrivacyPolicy.js` | Privacy Policy & Groq AI disclosure (106 lines) | Frontend | `react-router-dom` | Active | Incomplete | Contains 3 unresolved placeholders (`[OWNER_NAME]`, `[CONTACT_EMAIL]`, `[BACKUP_RETENTION_PERIOD]`) |
| `frontend/src/components/Charts.js` | `PieChart`, `BarChart`, `LineChart` custom SVGs (495 lines) | Frontend | `useContainerSize`, `SettingsContext` | Active | Acceptable | Large custom SVG file; `LineChart` unused |
| `frontend/src/components/AnalyticsCharts.js` | `FinancialHealthScore`, `CashFlowForecast` (622 lines) | Frontend | `SettingsContext` | Active | Acceptable | Large component file (622 lines) |
| `frontend/src/components/DashboardCharts.js` | `QuickExpenseChart` (331 lines) | Frontend | `SettingsContext`, `useContainerSize` | Active | Acceptable | Overlaps visually with `Charts.js` |
| `frontend/src/utils/financeCalculations.js` | Minor-unit arithmetic, `isIncomeTransaction`, `calculateAccountStats` (280 lines) | Frontend | `dateFilters` | Active | Good | Well-structured, single source of truth for frontend math |
| `frontend/src/utils/dateFilters.js` | `Asia/Kolkata` timezone-safe date parsing & period bounds (166 lines) | Frontend | None | Active | Good | Frontend uses IST while backend `endDate` uses UTC |
| `frontend/src/utils/exportUtils.js` | CSV/Excel/JSON export & RFC-4180 CSV/JSON import with formula neutralization (389 lines) | Frontend | `financeCalculations` | Active | Good | None |
| `frontend/src/styles/index.css` | Global stylesheet + dark theme + responsive rules (2,071 lines) | Frontend | None | Active | **Problematic** | Monolithic 2,071-line CSS file |

### CI/CD & Config

| File Path | Purpose | Layer | Status | Quality | Concerns |
|---|---|---|---|---|---|
| `.github/workflows/ci.yml` | GitHub Actions CI (syntax, tests, build) | Config | Untested on GitHub | Acceptable | Triggers on `main`, while repo uses `master` / `feature/server-side-sessions` |
| `backend/.env.example` | Backend env template | Config | Active | Good | Matches source code |
| `frontend/.env.example` | Frontend env template | Config | Active | Good | Matches source code |
| `README.md` | Project documentation | Docs | Outdated | **Problematic** | Outdated relative to Phases E–G3 (missing middleware, `/privacy`, rate-limit env vars, CI) |

