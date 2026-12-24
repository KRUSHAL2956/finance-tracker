import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import Transactions from './Transactions';

const mockDeleteTransaction = jest.fn();
const mockFetchTransactionsPage = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

jest.mock('../context/TransactionContext', () => ({
  useTransactions: () => ({
    paginatedTransactions: [
      { _id: 'tx-1', id: 'tx-1', description: 'Coffee', category: 'Food', amount: -5.5, type: 'expense', date: '2026-12-24' },
      { _id: 'tx-2', id: 'tx-2', description: 'Salary', category: 'Salary', amount: 1000, type: 'income', date: '2026-12-20' }
    ],
    pagination: { page: 1, limit: 25, total: 2, totalPages: 1, hasMore: false },
    serverSummary: { totalIncome: 1000, totalExpenses: 5.5, netBalance: 994.5 },
    loading: false,
    loadingMore: false,
    error: null,
    fetchTransactionsPage: mockFetchTransactionsPage,
    addTransaction: jest.fn(),
    updateTransaction: jest.fn(),
    deleteTransaction: mockDeleteTransaction
  })
}));

jest.mock('../context/SettingsContext', () => ({
  useSettings: () => ({
    formatCurrency: (v) => `$${Number(v).toFixed(2)}`,
    categories: { income: ['Salary'], expense: ['Food'] },
    formatDate: (d) => d
  })
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { timezone: 'UTC' } })
}));

jest.mock('../context/ToastContext', () => ({
  useToast: () => ({
    success: mockToastSuccess,
    error: mockToastError
  })
}));

describe('Transactions Delete Confirmation (UX-02)', () => {
  let container;
  let root;

  beforeAll(() => {
    global.IntersectionObserver = class {
      observe() {}
      disconnect() {}
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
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

  it('requires confirmation before deleting and never calls API on Cancel or Escape', async () => {
    await act(async () => {
      root.render(<Transactions />);
    });

    const deleteButtons = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === 'Delete');
    expect(deleteButtons.length).toBe(2);

    // Click Delete on first row -> opens dialog without calling API
    await act(async () => {
      deleteButtons[0].click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Coffee');
    expect(mockDeleteTransaction).not.toHaveBeenCalled();

    // Click Cancel -> closes dialog without calling API
    const cancelBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Cancel');
    await act(async () => {
      cancelBtn.click();
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(mockDeleteTransaction).not.toHaveBeenCalled();

    // Open again and press Escape -> closes without calling API
    await act(async () => {
      deleteButtons[0].click();
    });
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(mockDeleteTransaction).not.toHaveBeenCalled();
  });

  it('deletes only selected transaction on confirm and shows success or error toast', async () => {
    mockDeleteTransaction.mockResolvedValueOnce({ success: true });

    await act(async () => {
      root.render(<Transactions />);
    });

    const rowDeleteBtns = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === 'Delete');
    await act(async () => {
      rowDeleteBtns[0].click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Delete');

    await act(async () => {
      confirmBtn.click();
    });

    expect(mockDeleteTransaction).toHaveBeenCalledTimes(1);
    expect(mockDeleteTransaction).toHaveBeenCalledWith('tx-1');
    expect(mockToastSuccess).toHaveBeenCalledWith('Transaction deleted successfully');
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    // Failed deletion preserves dialog and shows error toast
    mockDeleteTransaction.mockResolvedValueOnce({ success: false, error: 'Database error' });
    const rowDeleteBtns2 = Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === 'Delete');
    await act(async () => {
      rowDeleteBtns2[1].click();
    });
    const dialog2 = container.querySelector('[role="dialog"]');
    const confirmBtn2 = Array.from(dialog2.querySelectorAll('button')).find((b) => b.textContent === 'Delete');
    await act(async () => {
      confirmBtn2.click();
    });

    expect(mockDeleteTransaction).toHaveBeenCalledWith('tx-2');
    expect(mockToastError).toHaveBeenCalledWith('Database error');
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
  });
});

