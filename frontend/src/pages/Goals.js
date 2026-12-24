import React, { useState, useEffect, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';
import { useGoals } from '../context/GoalsContext';
import { useToast } from '../context/ToastContext';

function Goals() {
  const { formatCurrency } = useSettings();
  const { goals, loading, addGoal, updateGoal, deleteGoal } = useGoals();
  const toast = useToast();

  const [newGoal, setNewGoal] = useState({ name: '', target: '', category: 'savings' });
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [isSubmittingGoal, setIsSubmittingGoal] = useState(false);
  const [customAmounts, setCustomAmounts] = useState({});
  const [updatingGoalId, setUpdatingGoalId] = useState(null);
  const [deletingGoal, setDeletingGoal] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelDeleteRef = useRef(null);

  useEffect(() => {
    if (!deletingGoal) return;
    cancelDeleteRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) {
        setDeletingGoal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deletingGoal, isDeleting]);

  const handleAddGoal = async () => {
    if (!newGoal.name.trim() || !newGoal.target) {
      toast.error('Please enter a goal name and target amount');
      return;
    }
    const target = Number(newGoal.target);
    if (!Number.isFinite(target) || target <= 0) {
      toast.error('Target amount must be a positive number greater than 0');
      return;
    }
    setIsSubmittingGoal(true);
    try {
      await addGoal({
        name: newGoal.name.trim(),
        target,
        category: newGoal.category,
        description: `${newGoal.category} goal`,
        deadline: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
      });
      setNewGoal({ name: '', target: '', category: 'savings' });
      setShowAddGoal(false);
      toast.success('Goal added successfully');
    } catch (error) {
      toast.error(error?.message || 'Failed to add goal');
    } finally {
      setIsSubmittingGoal(false);
    }
  };

  const updateGoalProgress = async (id, amount) => {
    const goal = goals.find((g) => g.id === id);
    if (!goal || updatingGoalId === id) return;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount === 0) {
      toast.error('Please enter a valid non-zero amount');
      return false;
    }

    const newAmount = Math.max(0, (goal.currentAmount || 0) + numericAmount);
    const progress = goal.target > 0 ? Math.round((newAmount / goal.target) * 100) : 0;

    setUpdatingGoalId(id);
    try {
      await updateGoal(id, { currentAmount: newAmount, progress });
      toast.success('Goal progress updated');
      return true;
    } catch (error) {
      toast.error(error?.message || 'Failed to update goal progress');
      return false;
    } finally {
      setUpdatingGoalId(null);
    }
  };

  const handleCustomAmountSubmit = async (goalId) => {
    const raw = customAmounts[goalId];
    const parsed = Number(raw);
    if (raw === undefined || raw === '' || !Number.isFinite(parsed) || parsed <= 0) {
      toast.error('Please enter a valid positive amount greater than 0');
      return;
    }
    const ok = await updateGoalProgress(goalId, parsed);
    if (ok) {
      setCustomAmounts((prev) => ({ ...prev, [goalId]: '' }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingGoal || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteGoal(deletingGoal.id);
      toast.success('Goal deleted successfully');
      setDeletingGoal(null);
    } catch (error) {
      toast.error(error?.message || 'Failed to delete goal');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>Savings Goals</h1>
          <button
            onClick={() => setShowAddGoal(true)}
            className="btn btn-primary"
          >
            Add New Goal
          </button>
        </div>
        <p style={{ color: 'var(--gray-500)' }}>Track your financial goals and savings progress</p>
      </div>

      {showAddGoal && (
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Add New Goal</h3>
          <div className="grid-form-4">
            <div>
              <label className="form-label">Goal Name</label>
              <input
                type="text"
                className="form-input"
                value={newGoal.name}
                onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                placeholder="e.g., Emergency Fund"
              />
            </div>
            <div>
              <label className="form-label">Target Amount</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className="form-input"
                value={newGoal.target}
                onChange={(e) => setNewGoal({ ...newGoal, target: e.target.value })}
                placeholder="10000"
              />
            </div>
            <div>
              <label className="form-label">Category</label>
              <select
                className="form-input"
                value={newGoal.category}
                onChange={(e) => setNewGoal({ ...newGoal, category: e.target.value })}
              >
                <option value="savings">Savings</option>
                <option value="purchase">Purchase</option>
                <option value="investment">Investment</option>
                <option value="debt">Debt Payoff</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button onClick={handleAddGoal} className="btn btn-primary" disabled={isSubmittingGoal}>
                {isSubmittingGoal ? 'Adding...' : 'Add'}
              </button>
              <button onClick={() => setShowAddGoal(false)} className="btn btn-secondary" disabled={isSubmittingGoal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && goals.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--gray-500)' }}>
          Loading goals...
        </div>
      ) : goals.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>No savings goals yet</h3>
          <p style={{ color: 'var(--gray-500)', marginBottom: '1.5rem' }}>
            Create your first financial goal to start tracking savings milestones.
          </p>
          <button onClick={() => setShowAddGoal(true)} className="btn btn-primary">
            Add Your First Goal
          </button>
        </div>
      ) : (
        <div className="auto-grid-min350">
          {goals.map((goal) => {
            const progress = goal.progress || 0;
            const current = goal.currentAmount || 0;
            const remaining = goal.target - current;
            const isBusy = updatingGoalId === goal.id;

            return (
              <div key={goal.id} className="card">
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '600' }}>{goal.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        padding: '0.25rem 0.5rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        background: 'var(--gray-100)',
                        color: 'var(--gray-600)',
                        border: '1px solid var(--gray-200)'
                      }}>
                        {goal.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeletingGoal(goal)}
                        disabled={isDeleting}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--expense-red)',
                          cursor: 'pointer',
                          fontSize: '0.875rem',
                          fontWeight: '500'
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.875rem', color: 'var(--gray-600)' }}>Progress</span>
                      <span style={{ fontSize: '0.875rem', fontWeight: '600' }}>{progress.toFixed(1)}%</span>
                    </div>
                    <div style={{
                      width: '100%',
                      height: '8px',
                      background: 'var(--gray-200)',
                      borderRadius: '4px',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        width: `${Math.min(progress, 100)}%`,
                        height: '100%',
                        background: 'var(--gray-600)',
                        borderRadius: '4px',
                        transition: 'width 0.3s ease'
                      }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>Current</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--gray-700)' }}>
                        {formatCurrency(current)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>Target</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: '700' }}>
                        {formatCurrency(goal.target)}
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '0.75rem',
                    background: 'var(--gray-100)',
                    borderRadius: '8px',
                    marginBottom: '1rem',
                    border: '1px solid var(--gray-200)'
                  }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--gray-700)' }}>
                      {remaining > 0 ? `${formatCurrency(remaining)} remaining` : 'Goal achieved!'}
                    </div>
                  </div>

                  {progress < 100 && (
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                        <button
                          onClick={() => updateGoalProgress(goal.id, 100)}
                          className="btn btn-primary"
                          style={{ flex: 1, fontSize: '0.875rem' }}
                          disabled={isBusy}
                        >
                          +{formatCurrency(100)}
                        </button>
                        <button
                          onClick={() => updateGoalProgress(goal.id, 500)}
                          className="btn btn-primary"
                          style={{ flex: 1, fontSize: '0.875rem' }}
                          disabled={isBusy}
                        >
                          +{formatCurrency(500)}
                        </button>
                        <button
                          onClick={() => updateGoalProgress(goal.id, -100)}
                          className="btn btn-secondary"
                          style={{ flex: 1, fontSize: '0.875rem' }}
                          disabled={isBusy || current <= 0}
                        >
                          {formatCurrency(-100)}
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor={`goal-custom-${goal.id}`}
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            color: 'var(--gray-600)',
                            marginBottom: '0.5rem',
                            display: 'block'
                          }}
                        >
                          Add Custom Amount
                        </label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            id={`goal-custom-${goal.id}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="Enter custom amount"
                            className="form-input"
                            style={{ flex: 1, fontSize: '0.875rem' }}
                            value={customAmounts[goal.id] ?? ''}
                            onChange={(e) => setCustomAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))}
                            onKeyPress={(e) => {
                              if (e.key === 'Enter') {
                                handleCustomAmountSubmit(goal.id);
                              }
                            }}
                            disabled={isBusy}
                          />
                          <button
                            type="button"
                            onClick={() => handleCustomAmountSubmit(goal.id)}
                            className="btn btn-primary"
                            style={{ fontSize: '0.875rem' }}
                            disabled={isBusy}
                          >
                            {isBusy ? 'Saving...' : 'Add'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {deletingGoal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-goal-title"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}
        >
          <div
            className="modal"
            style={{
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              padding: '2rem',
              borderRadius: '12px',
              border: '1px solid var(--border-color)',
              maxWidth: '420px',
              width: '90%'
            }}
          >
            <h3 id="delete-goal-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
              Delete Goal
            </h3>
            <p style={{ color: 'var(--gray-500)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Are you sure you want to permanently delete this savings goal?
            </p>
            <div
              style={{
                padding: '0.75rem',
                borderRadius: '8px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                marginBottom: '1.5rem',
                fontSize: '0.875rem'
              }}
            >
              <div style={{ fontWeight: '600' }}>{deletingGoal.name}</div>
              <div style={{ color: 'var(--gray-500)', marginTop: '0.25rem' }}>
                {formatCurrency(deletingGoal.currentAmount || 0)} / {formatCurrency(deletingGoal.target)}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={() => !isDeleting && setDeletingGoal(null)}
                className="btn btn-secondary"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                style={{
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'var(--expense-red)',
                  color: '#ffffff',
                  fontWeight: '600',
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  opacity: isDeleting ? 0.7 : 1
                }}
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Goals;
