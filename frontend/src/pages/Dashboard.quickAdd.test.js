import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';

const mockAddTransaction = jest.fn();
let mockCategories = { income: ['Salary', 'Bonus'], expense: ['Groceries', 'Dining'] };

jest.mock('../context/TransactionContext', () => ({
  useTransactions: () => ({
    transactions: [],
    loading: false,
    ensureAllTransactions: jest.fn(),
    addTransaction: mockAddTransaction
  })
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Tester', timezone: 'UTC' } })
}));

jest.mock('../context/SettingsContext', () => ({
  useSettings: () => ({
    formatCurrency: (v) => `$${Number(v).toFixed(2)}`,
    getCurrencySymbol: () => '$',
    formatDate: (d) => d,
    categories: mockCategories
  })
}));

jest.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: jest.fn(), error: jest.fn() })
}));

jest.mock('../components/DashboardCharts', () => ({
  QuickExpenseChart: () => <div>Chart</div>
}));

function setReactSelectValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Dashboard Dynamic Quick Add Categories (UX-09)', () => {
  let container;
  let root;

  beforeEach(() => {
    jest.clearAllMocks();
    mockCategories = { income: ['Salary', 'Bonus'], expense: ['Groceries', 'Dining'] };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('populates categories from SettingsContext, clears stale deleted category, and handles empty list', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      );
    });

    const selects = container.querySelectorAll('select');
    const quickAddSelect = selects[1]; // 0 is period selector, 1 is QuickAdd category
    const optionValues = Array.from(quickAddSelect.options).map((o) => o.value);
    expect(optionValues).toEqual(['', 'Groceries', 'Dining']);

    // Select Groceries
    await act(async () => {
      setReactSelectValue(quickAddSelect, 'Groceries');
    });
    expect(quickAddSelect.value).toBe('Groceries');

    // Simulate removing Groceries in Settings -> stale selection must be cleared
    mockCategories = { income: ['Salary', 'Bonus'], expense: ['Dining'] };
    await act(async () => {
      root.render(
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      );
    });
    expect(quickAddSelect.value).toBe('');

    // Empty category list disables select gracefully
    mockCategories = { income: [], expense: [] };
    await act(async () => {
      root.render(
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      );
    });
    expect(quickAddSelect.disabled).toBe(true);
    expect(quickAddSelect.options[0].textContent).toBe('No categories available');
  });
});

