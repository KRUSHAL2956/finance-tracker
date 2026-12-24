import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { GoalsProvider, useGoals } from './GoalsContext';

const mockGetGoals = jest.fn();
const mockUpdateGoal = jest.fn();

jest.mock('./AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: true })
}));

jest.mock('../services/api', () => ({
  api: {
    getGoals: (...args) => mockGetGoals(...args),
    createGoal: jest.fn(),
    updateGoal: (...args) => mockUpdateGoal(...args),
    deleteGoal: jest.fn()
  }
}));

describe('GoalsContext incrementProgress error handling & precision', () => {
  let container;
  let root;
  let ctxRef;

  function Probe() {
    ctxRef = useGoals();
    return null;
  }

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

  it('uses minor-unit arithmetic and rethrows API errors instead of swallowing', async () => {
    mockGetGoals.mockResolvedValueOnce([
      { id: 'g1', name: 'Trip', target: 10, currentAmount: 0.1, progress: 1 },
      { id: 'g-bad', name: 'Bad', target: 0, currentAmount: 0, progress: 0 }
    ]);

    await act(async () => {
      root.render(
        <GoalsProvider>
          <Probe />
        </GoalsProvider>
      );
    });

    // Valid increment: 0.1 + 0.2 === 0.3
    mockUpdateGoal.mockResolvedValueOnce({ id: 'g1', name: 'Trip', target: 10, currentAmount: 0.3, progress: 3 });
    await act(async () => {
      await ctxRef.incrementProgress('g1', 0.2);
    });
    expect(mockUpdateGoal).toHaveBeenCalledWith('g1', { currentAmount: 0.3, progress: 3 });

    // API rejection must propagate to caller
    mockUpdateGoal.mockRejectedValueOnce(new Error('Server error'));
    await expect(
      act(async () => {
        await ctxRef.incrementProgress('g1', 1);
      })
    ).rejects.toThrow('Server error');

    // Invalid target === 0 must reject without calling API
    await expect(
      act(async () => {
        await ctxRef.incrementProgress('g-bad', 5);
      })
    ).rejects.toThrow('Goal target must be greater than 0');
    expect(mockUpdateGoal).toHaveBeenCalledTimes(2);
  });
});

