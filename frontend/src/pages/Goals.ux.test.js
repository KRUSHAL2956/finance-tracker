import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import Goals from './Goals';

const mockAddGoal = jest.fn();
const mockUpdateGoal = jest.fn();
const mockDeleteGoal = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
let mockGoals = [];

jest.mock('../context/GoalsContext', () => ({
  useGoals: () => ({
    goals: mockGoals,
    loading: false,
    addGoal: mockAddGoal,
    updateGoal: mockUpdateGoal,
    deleteGoal: mockDeleteGoal
  })
}));

jest.mock('../context/SettingsContext', () => ({
  useSettings: () => ({
    formatCurrency: (v) => `$${Number(v).toFixed(2)}`
  })
}));

jest.mock('../context/ToastContext', () => ({
  useToast: () => ({
    success: mockToastSuccess,
    error: mockToastError
  })
}));

function setReactInputValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Goals UX (UX-05)', () => {
  let container;
  let root;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGoals = [];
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

  it('shows empty state when no goals exist', async () => {
    await act(async () => {
      root.render(<Goals />);
    });
    expect(container.textContent).toContain('No savings goals yet');
  });

  it('validates custom amount input and updates progress only on valid positive number', async () => {
    mockGoals = [{ id: 'g1', name: 'Emergency Fund', category: 'savings', currentAmount: 100, target: 1000, progress: 10 }];
    mockUpdateGoal.mockResolvedValueOnce({ ...mockGoals[0], currentAmount: 350, progress: 35 });

    await act(async () => {
      root.render(<Goals />);
    });

    const input = container.querySelector('#goal-custom-g1');
    const addBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Add');

    // Zero / negative rejected
    await act(async () => {
      setReactInputValue(input, '0');
    });
    await act(async () => {
      addBtn.click();
    });
    expect(mockUpdateGoal).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith('Please enter a valid positive amount greater than 0');

    // Valid positive amount
    await act(async () => {
      setReactInputValue(input, '250');
    });
    await act(async () => {
      addBtn.click();
    });
    expect(mockUpdateGoal).toHaveBeenCalledWith('g1', { currentAmount: 350, progress: 35 });
    expect(mockToastSuccess).toHaveBeenCalledWith('Goal progress updated');
  });

  it('requires confirmation to delete goal, handles Cancel, success, and failure', async () => {
    mockGoals = [{ id: 'g1', name: 'Laptop', category: 'purchase', currentAmount: 200, target: 1000, progress: 20 }];

    await act(async () => {
      root.render(<Goals />);
    });

    const deleteBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Delete');
    await act(async () => {
      deleteBtn.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(mockDeleteGoal).not.toHaveBeenCalled();

    // Cancel
    const cancelBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Cancel');
    await act(async () => {
      cancelBtn.click();
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(mockDeleteGoal).not.toHaveBeenCalled();

    // Failed delete keeps modal open
    mockDeleteGoal.mockRejectedValueOnce(new Error('Delete failed'));
    await act(async () => {
      deleteBtn.click();
    });
    const dialog2 = container.querySelector('[role="dialog"]');
    const confirmBtn2 = Array.from(dialog2.querySelectorAll('button')).find((b) => b.textContent === 'Delete');
    await act(async () => {
      confirmBtn2.click();
    });
    expect(mockToastError).toHaveBeenCalledWith('Delete failed');
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();

    // Successful delete closes modal
    mockDeleteGoal.mockResolvedValueOnce(undefined);
    await act(async () => {
      confirmBtn2.click();
    });
    expect(mockToastSuccess).toHaveBeenCalledWith('Goal deleted successfully');
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});

