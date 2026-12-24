# Finance Tracker

A personal finance web application for tracking income, expenses, savings goals, and spending trends with an AI financial assistant.

[![CI](https://github.com/KRUSHAL2956/finance-tracker/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/KRUSHAL2956/finance-tracker/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)

- **Repository:** https://github.com/KRUSHAL2956/finance-tracker
- **Live App:** https://krushal-finance-tracker.vercel.app/

## Overview

Finance Tracker was built to replace scattered spreadsheets and notes with a single place to manage everyday money. It is designed for students and individuals who want a clear view of where their money goes each month, how much they are saving, and how close they are to their goals.

The app keeps calculations consistent across the dashboard, reports, and exports by avoiding floating-point drift, and uses server-side cookie sessions so user data stays isolated per account.

## Features

**Authentication and Account Management**
- Register, log in, log out, and stay signed in across page refreshes using `HttpOnly` cookie sessions with CSRF protection.
- View and revoke active sessions, change your password, clear account data, or delete your account.

**Dashboard and Financial Overview**
- View all-time net balance alongside current-month income, expenses, net savings, and savings rate.
- Add transactions quickly from the dashboard and inspect recent activity.

**Income and Expense Tracking**
- Create, edit, and delete income and expense entries with amount and date validation.
- Search by description, filter by type, category, or date range, and browse paginated lists.
- Customize income and expense categories in Settings.

**Financial Goals**
- Create savings goals with target amounts, deadlines, and categories.
- Update goal contributions, track progress percentages, and delete goals.

**Analytics and Reports**
- Review weekly, monthly, yearly, and all-time breakdowns using responsive SVG pie and bar charts.
- Compare monthly income vs. expenses and view cash-flow forecasts when at least two months of history exist.

**AI Financial Assistant**
- Ask questions about your finances or generate period insights powered by Groq (`llama-3.1-8b-instant`).
- Responses are grounded in your own stored transactions rather than client-supplied summaries.

**Import and Export**
- Export transactions to CSV, Excel (`.xls`), or JSON.
- Import CSV and JSON files with header checks and duplicate detection.

**Responsive Interface and Themes**
- Switch between light and dark themes synced to your user preferences.
- Works across desktop and mobile screens with keyboard-accessible dialogs and toast notifications.

## Screenshots

No screenshots are included in the repository yet. Screenshots of the dashboard, transactions view, reports, and dark mode can be added here later.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Create React App |
| Backend | Node.js, Express 4, `cookie-parser`, `cors` |
| Database | MongoDB, Mongoose 8 |
| Authentication | `HttpOnly` server-side sessions, CSRF tokens, `bcryptjs` |
| AI Integration | Groq Chat Completions API (`llama-3.1-8b-instant`) |
| Testing | Node.js `node --test`, Jest & React Testing Library |
| Deployment | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

## Project Architecture

```mermaid
flowchart LR
    User["User Browser"] -->|"HTTPS"| Frontend["React Frontend (Vercel)"]
    Frontend -->|"/api/* Rewrite Proxy"| Backend["Express Backend (Render)"]
    Backend -->|"Mongoose"| DB[("MongoDB Atlas")]
    Backend -->|"Chat & Insights"| AI["Groq API"]
```

In production, Vercel rewrites `/api/:path*` to the Render backend so session cookies are handled on the same origin.

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- MongoDB (local instance or MongoDB Atlas connection string)
- Git

### Installation and Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/KRUSHAL2956/finance-tracker.git
   cd finance-tracker
   ```

2. Install dependencies for both backend and frontend:

   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   cd ..
   ```

3. Configure environment variables:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Update `backend/.env` with your `MONGODB_URI` (and `GROQ_API_KEY` if you want to use the AI assistant locally).

4. Start the backend server (ensure local MongoDB is running if not using Atlas):

   ```bash
   cd backend
   npm run dev
   ```

5. Start the frontend development server in a separate terminal:

   ```bash
   cd frontend
   npm start
   ```

   The app will open at `http://localhost:3000` and proxy API requests to `http://localhost:5000`.

## Environment Variables

Configure backend variables in [`backend/.env`](backend/.env.example) and frontend variables in [`frontend/.env`](frontend/.env.example). Never commit `.env` files or real credentials.

| Variable | Side | Purpose | Required |
|---|---|---|---|
| `MONGODB_URI` | Backend | MongoDB connection string | Yes |
| `DB_NAME` | Backend | Optional database name override | No |
| `PORT` | Backend | Server port (defaults to `5000`) | No |
| `NODE_ENV` | Backend | `development` or `production` | In production |
| `FRONTEND_URL` | Backend | Allowed frontend origin for CORS | In production |
| `GROQ_API_KEY` | Backend | API key for the Groq AI assistant | For AI features |
| `GROQ_TIMEOUT_MS` | Backend | AI request timeout in ms (default `10000`) | No |
| `AUTH_RATE_LIMIT_MAX` | Backend | Auth requests per 15-min window (default `25`) | No |
| `AI_RATE_LIMIT_MAX` | Backend | AI requests per 15-min window (default `30`) | No |
| `LOG_LEVEL` | Backend | Logger level (`error`, `warn`, `info`, `debug`, `silent`) | No |
| `REACT_APP_API_URL` | Frontend | Build-time API base URL (`http://localhost:5000/api` locally, `/api` on Vercel) | Recommended |

## API Overview

All endpoints are mounted under `/api`:

- **Health (`/api/health`):** Reports server uptime and MongoDB connection status.
- **Authentication (`/api/auth`):** Registration, login, logout, session restoration (`/me`), active session management, profile, preferences, categories, password changes, data clearing, and account deletion.
- **Transactions (`/api/transactions`):** Paginated transaction listing with search and filters, server-side summary totals (`/summary`), and CRUD operations.
- **Goals (`/api/goals`):** Create, list, update, and delete savings goals.
- **AI (`/api/ai`):** Financial chat (`/chat`) and period insights (`/insights`) backed by Groq.

## Testing

Run backend tests sequentially (so test suites sharing `TEST_MONGODB_URI` do not interfere with each other):

```bash
for f in backend/tests/*.test.*; do
  node --test "$f"
done
```

Run frontend tests and verify the production build:

```bash
cd frontend
npm test -- --watchAll=false
npm run build
```

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs backend syntax checks, backend test suites, frontend Jest tests, and the frontend production build on pushes and pull requests to `master`.

## Deployment

- **Frontend (Vercel):** Set the root directory to `frontend`, build command to `npm run build`, output directory to `build`, and `REACT_APP_API_URL=/api`. API traffic is proxied to Render via [`frontend/vercel.json`](frontend/vercel.json).
- **Backend (Render):** Set the root directory to `backend`, build command to `npm install`, start command to `npm start`, health check path to `/api/health`, and configure `NODE_ENV=production`, `MONGODB_URI`, `FRONTEND_URL`, and `GROQ_API_KEY`.
- **Database (MongoDB Atlas):** Provision a cluster, create a database user with read/write access, allow Render's outbound connections in Network Access, and set the connection URI in `MONGODB_URI`.

## Author

**Krushal Hirpara** — [GitHub](https://github.com/KRUSHAL2956)
