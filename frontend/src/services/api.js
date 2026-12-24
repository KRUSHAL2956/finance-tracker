// API client for backend communication using httpOnly cookie-based sessions + CSRF token
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

async function request(path, { method = 'GET', body, silentStatuses = [] } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (STATE_CHANGING_METHODS.has(method.toUpperCase()) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body ? JSON.stringify(body) : undefined,
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      const err = new Error(data.message || data || res.statusText);
      err.status = res.status;
      err.silent = silentStatuses.includes(res.status);
      throw err;
    }

    return data;
  } catch (error) {
    if (!error?.silent) {
      console.error('API Error:', error);
    }
    throw error;
  }
}

export const api = {
  // Auth
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) => request('/auth/register', { method: 'POST', body: { name, email, password } }),
  me: () => request('/auth/me', { silentStatuses: [401] }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  getSessions: () => request('/auth/sessions'),
  revokeSession: (id) => request(`/auth/sessions/${id}`, { method: 'DELETE' }),
  revokeAllSessions: () => request('/auth/sessions/revoke-all', { method: 'POST' }),
  getProfile: () => request('/auth/profile'),
  updateProfile: (data) => request('/auth/profile', { method: 'PUT', body: data }),
  updatePreferences: (data) => request('/auth/preferences', { method: 'PUT', body: data }),
  updateCategories: (data) => request('/auth/categories', { method: 'PUT', body: data }),

  // Transactions
  getTransactions: (params) => {
    const qs = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString() : '';
    return request(qs ? `/transactions?${qs}` : '/transactions');
  },
  getTransactionSummary: (params) => {
    const qs = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString() : '';
    return request(qs ? `/transactions/summary?${qs}` : '/transactions/summary');
  },
  createTransaction: (data) => request('/transactions', { method: 'POST', body: data }),
  updateTransaction: (id, data) => request(`/transactions/${id}`, { method: 'PUT', body: data }),
  deleteTransaction: (id) => request(`/transactions/${id}`, { method: 'DELETE' }),

  // Goals
  getGoals: () => request('/goals'),
  createGoal: (data) => request('/goals', { method: 'POST', body: data }),
  updateGoal: (id, data) => request(`/goals/${id}`, { method: 'PUT', body: data }),
  deleteGoal: (id) => request(`/goals/${id}`, { method: 'DELETE' }),

  // AI Assistant
  aiChat: (message) =>
    request('/ai/chat', {
      method: 'POST',
      body: { message },
    }),
  aiInsights: (period = 'month') =>
    request('/ai/insights', {
      method: 'POST',
      body: { period },
    }),

  // Generic methods
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};

export default api;
