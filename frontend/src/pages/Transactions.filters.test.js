import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import Transactions from './Transactions';

const mockFetchTransactionsPage = jest.fn();
let mockPaginatedItems = [];

jest.mock('../context/TransactionContext', () => ({
  useTransactions: () => ({
    paginatedTransactions: mockPaginatedItems,
    pagination: { page: 1, limit: 25, total: mockPaginatedItems.length, totalPages: 1, hasMore: false },
    serverSummary: { totalIncome: 0, totalExpenses: 0, netBalance: 0 },
    loading: false,
    loadingMore: false,
    error: null,
    fetchTransactionsPage: mockFetchTransactionsPage,
    addTransaction: jest.fn(),
    updateTransaction: jest.fn(),
    deleteTransaction: jest.fn()
  })
}));

jest.mock('../context/SettingsContext', () => ({
  useSettings: () => ({
    formatCurrency: (v) => `$${Number(v).toFixed(2)}`,
    categories: { income: ['Salary'], expense: ['Food', 'Transport'] },
    formatDate: (d) => d
  })
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { timezone: 'UTC' } })
}));

jest.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: jest.fn(), error: jest.fn() })
}));

function setReactInputValue(el, value) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Transactions Search & Filters (UX-03)', () => {
  let container;
  let root;

  beforeAll(() => {
    global.IntersectionObserver = class {
      observe() {}
      disconnect() {}
    };
  });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockPaginatedItems = [];
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    jest.useRealTimers();
  });

  it('triggers debounced search, type, category, date filters, reset, and no-results state', async () => {
    await act(async () => {
      root.render(<Transactions />);
    });

    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({ page: 1, limit: 25 });

    // Type filter
    const typeSelect = container.querySelector('#tx-type-filter');
    await act(async () => {
      setReactInputValue(typeSelect, 'expense');
    });
    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({ page: 1, limit: 25, type: 'expense' });

    // Category filter
    const catSelect = container.querySelector('#tx-category-filter');
    await act(async () => {
      setReactInputValue(catSelect, 'Food');
    });
    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({ page: 1, limit: 25, type: 'expense', category: 'Food' });

    // Date filters
    const startInput = container.querySelector('#tx-start-date');
    const endInput = container.querySelector('#tx-end-date');
    await act(async () => {
      setReactInputValue(startInput, '2026-12-01');
      setReactInputValue(endInput, '2026-12-24');
    });
    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({
      page: 1,
      limit: 25,
      type: 'expense',
      category: 'Food',
      startDate: '2026-12-01',
      endDate: '2026-12-24'
    });

    // Debounced search
    const searchInput = container.querySelector('#tx-search');
    await act(async () => {
      setReactInputValue(searchInput, 'coffee');
    });
    // Not called immediately before 300ms debounce
    expect(mockFetchTransactionsPage).not.toHaveBeenLastCalledWith(expect.objectContaining({ search: 'coffee' }));

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({
      page: 1,
      limit: 25,
      type: 'expense',
      category: 'Food',
      startDate: '2026-12-01',
      endDate: '2026-12-24',
      search: 'coffee'
    });

    // No-results empty state
    expect(container.textContent).toContain('No transactions match your filters');

    // Clear Filters resets everything and page=1
    const clearBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Clear Filters');
    await act(async () => {
      clearBtn.click();
    });
    expect(mockFetchTransactionsPage).toHaveBeenLastCalledWith({ page: 1, limit: 25 });
  });
});

