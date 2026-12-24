import React from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPolicy({ isStandalone = false }) {
  return (
    <div
      style={{
        maxWidth: '860px',
        margin: isStandalone ? '2rem auto' : '0 auto',
        padding: '1.5rem',
        color: 'var(--text-primary)',
      }}
    >
      <div
        style={{
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '2rem',
          lineHeight: 1.6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <h1 style={{ margin: 0, fontSize: '1.6rem' }}>Privacy Policy &amp; AI Data Disclosure</h1>
          <Link
            to={isStandalone ? '/' : '/settings'}
            style={{
              color: 'var(--primary-color, #4f46e5)',
              textDecoration: 'underline',
              fontSize: '0.95rem',
            }}
          >
            {isStandalone ? 'Back to Sign In' : 'Back to Settings'}
          </Link>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Operator: [OWNER_NAME] &middot; Contact: [CONTACT_EMAIL] &middot; Last updated: 2026-12-24
        </p>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>1. Account Information Collected</h2>
          <p style={{ margin: 0 }}>
            When you register or update your profile, the application stores your name, email address, a salted password hash (bcrypt), and your configured currency, theme, date format, and transaction categories. Raw passwords are never stored in plaintext or logged.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>2. Financial Data Stored</h2>
          <p style={{ margin: 0 }}>
            Transactions you add or import (description, category, amount, type, and date) and financial goals (title, target amount, current amount, target date, and category) are stored in the application database and associated strictly with your account ID.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>3. Purpose of Processing</h2>
          <p style={{ margin: 0 }}>
            Your data is processed to display balances, summaries, charts, reports, goal progress, and data exports (CSV, Excel, JSON), and—when you explicitly use the AI Assistant—to generate personalized financial responses.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>4. Groq AI Integration &amp; External Data Sharing</h2>
          <p style={{ margin: '0 0 0.5rem 0' }}>
            When you submit a message in AI Assistant Chat or request AI Insights, the backend server sends your prompt along with an aggregated summary derived from your database records to <strong>Groq AI</strong> (<code>api.groq.com</code>).
          </p>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            <li>Sent to Groq: currency code, transaction count, total income, total expenses, net balance, savings rate, top 5 expense category totals, and your chat message.</li>
            <li>Not sent to Groq: your password, session cookies, CSRF tokens, or unaggregated raw transaction lists.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>5. Third-Party Service Providers</h2>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            <li><strong>Database Hosting:</strong> MongoDB / MongoDB Atlas (stores account, session, transaction, and goal records).</li>
            <li><strong>AI Provider:</strong> Groq (processes AI Assistant chat and insight requests).</li>
            <li><strong>Application Hosting:</strong> Vercel (frontend delivery) and configured backend API host.</li>
          </ul>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>6. Sessions &amp; Authentication</h2>
          <p style={{ margin: 0 }}>
            Authentication uses an <code>httpOnly</code> <code>session_id</code> cookie containing an opaque random token (stored server-side as a SHA-256 hash with a 7-day expiration) paired with an in-memory CSRF token for state-changing requests. You can view and revoke active sessions in Settings &rarr; Security. Theme preference may be cached locally in browser <code>localStorage</code>.
          </p>
        </section>

        <section style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>7. Data Retention &amp; Account Deletion</h2>
          <p style={{ margin: 0 }}>
            Your financial records remain stored until you delete individual items, use <strong>Clear All Data</strong> (which deletes all transactions and goals and resets categories/preferences), or use <strong>Delete Account</strong> (which permanently deletes your user profile, transactions, goals, and all active sessions). Infrastructure-level database backup retention follows the hosting configuration: [BACKUP_RETENTION_PERIOD].
          </p>
        </section>

        <section>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>8. Your Controls &amp; Contact</h2>
          <p style={{ margin: 0 }}>
            You can export your data (CSV, Excel, JSON), clear all financial records, revoke sessions, or permanently delete your account from Settings. For privacy questions or requests, contact: [CONTACT_EMAIL].
          </p>
        </section>
      </div>
    </div>
  );
}

