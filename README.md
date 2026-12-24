# Finance Tracker

**Krushal Hirpara**

A personal finance management application built with React 18, Express, and MongoDB. Users can track income and expenses, manage savings goals, view period-filtered analytics, import/export data, and query an AI financial assistant powered by Groq.

## Key Features

- **Transaction Management:** Create, edit, and delete income and expense transactions with strict amount/date validation and integer minor-unit arithmetic.
- **Dashboard & Analytics:** Period-filtered summaries (`This Week`, `This Month`, `Last Month`, `This Year`, `All Time`) with custom SVG charts, timezone-safe calendar filtering, and data-driven insights.
- **Savings Goals:** Create savings goals and track progress.
- **Data Portability:** Export transactions to CSV, Excel-compatible HTML (`.xls`), or JSON; import JSON backups and RFC-4180 CSV files with duplicate detection and formula-injection sanitization.
- **AI Financial Assistant:** Financial Q&A and insights via Groq API (`llama-3.1-8b-instant`).
- **Authentication & Security:** `httpOnly` cookie-based server-side sessions (`Session` model with SHA-256 hashed tokens and MongoDB TTL expiry), per-session CSRF token validation (`X-CSRF-Token`), `bcryptjs` password hashing, per-route rate limiting (`rateLimit.js`), security headers (`securityHeaders.js`), structured JSON logging (`logger.js`), and explicit CORS origin allowlisting.

## Technology Stack

- **Frontend:** React `^18.2.0`, React Router DOM `^6.8.0`, Create React App (`react-scripts` `^5.0.1`), custom CSS (`src/styles/`), custom inline SVG charts.
- **Backend:** Node.js, Express `^4.18.2`, Mongoose `^8.0.0`, `bcryptjs` `^2.4.3`, `cookie-parser` `^1.4.7`, `cors` `^2.8.5`, `dotenv` `^16.3.1`.
- **Database:** MongoDB (via `MONGODB_URI` and optional `DB_NAME`).
- **External Services:** Groq Chat Completions API (`GROQ_API_KEY`).

## Project Structure

```
finance-tracker/
├── backend/
│   ├── middleware/          # auth.js, errorHandler.js, rateLimit.js, requestLogger.js, securityHeaders.js
│   ├── models/              # User.js, Transaction.js, Session.js
│   ├── routes/              # auth.js, transactions.js, goals.js, ai.js
│   ├── tests/               # Node.js integration & unit tests (Phases A–G3)
│   ├── utils/               # logger.js (structured JSON logging & redaction)
│   └── server.js            # Express app, CORS, health check, graceful shutdown
└── frontend/
    └── src/
        ├── components/      # Charts, AnalyticsCharts, DashboardCharts, Header, Sidebar, MobileNav, RouteErrorBoundary, Toast, SkeletonLoader, settings/*
        ├── context/         # AuthContext, TransactionContext, GoalsContext, SettingsContext, ToastContext
        ├── hooks/           # useContainerSize
        ├── pages/           # Dashboard, Transactions, Reports, Goals, AIAssistant, Settings, Login, PrivacyPolicy
        ├── services/        # api.js (centralized fetch client with credentials & CSRF)
        └── utils/           # dateFilters.js, financeCalculations.js, exportUtils.js
```

## Environment Variables

### Backend (`backend/.env`)
- `PORT` — API server port (default `5000`)
- `MONGODB_URI` — MongoDB connection string
- `DB_NAME` — Optional database name override
- `FRONTEND_URL` — Allowed frontend origin for CORS (in addition to localhost and production Vercel URL)
- `GROQ_API_KEY` — Groq API key for `/api/ai/*`
- `GROQ_TIMEOUT_MS` — Upstream Groq request timeout in ms (default `10000`)
- `AUTH_RATE_LIMIT_MAX` — Max auth requests per 15-minute window per IP (default `25`)
- `AI_RATE_LIMIT_MAX` — Max AI requests per 15-minute window per user/IP (default `30`)
- `LOG_LEVEL` — `error`, `warn`, `info` (default), `debug`, or `silent`
- `NODE_ENV` — `development` or `production` (controls `Secure` and `SameSite=None` cookie flags, HSTS, and sanitized 500 errors)

### Frontend (`frontend/.env`)
- `REACT_APP_API_URL` — Backend API base URL (e.g. `http://localhost:5000/api`)

## Local Development

```bash
# Install dependencies
cd frontend && npm run install-all

# Run backend & frontend concurrently (from frontend/)
npm run dev
```

## Testing & Build

```bash
# Run backend + utility unit/integration tests (requires local mongod on port 27099 or TEST_MONGODB_URI)
node --test backend/tests/*.js backend/tests/*.mjs

# Run frontend Jest tests
cd frontend && npm test -- --watchAll=false

# Frontend production build
cd frontend && npm run build
```

## Deployment

- **Frontend:** Vercel (`cd frontend && npm run build`)
- **Backend:** Render or Node host (`cd backend && npm start`, with `NODE_ENV=production` and `FRONTEND_URL` configured)
- **Database:** MongoDB Atlas
