import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTransactions } from '../context/TransactionContext';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { TransactionSkeleton, PageSkeleton, StatsSkeleton } from '../components/SkeletonLoader';
import { extractCalendarDate, getLocalDateString, getPeriodDateRange } from '../utils/dateFilters';
import { validatePositiveAmountInput } from '../utils/financeCalculations';

function Transactions() {
  const {
    paginatedTransactions,
    pagination,
    serverSummary,
    loading,
    loadingMore,
    error,
    fetchTransactionsPage,
    addTransaction,
    updateTransaction,
    deleteTransaction
  } = useTransactions();
  const { formatCurrency, categories, formatDate } = useSettings();
  const { user } = useAuth();
  const toast = useToast();
  const timeZone = user?.timezone;
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [deletingTransaction, setDeletingTransaction] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const cancelDeleteRef = useRef(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filterCategoryOptions = useMemo(() => {
    if (typeFilter === 'income') return categories?.income || [];
    if (typeFilter === 'expense') return categories?.expense || [];
    return Array.from(new Set([...(categories?.income || []), ...(categories?.expense || [])]));
  }, [categories, typeFilter]);

  useEffect(() => {
    if (categoryFilter && !filterCategoryOptions.includes(categoryFilter)) {
      setCategoryFilter('');
    }
  }, [categoryFilter, filterCategoryOptions]);

  const activeFilters = useMemo(() => {
    const range = getPeriodDateRange(selectedPeriod, new Date(), timeZone);
    const startDate = customStartDate || range?.startDate || '';
    const endDate = customEndDate || range?.endDate || '';
    return {
      ...(typeFilter ? { type: typeFilter } : {}),
      ...(categoryFilter ? { category: categoryFilter } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {})
    };
  }, [selectedPeriod, timeZone, typeFilter, categoryFilter, debouncedSearch, customStartDate, customEndDate]);

  const hasActiveFilters = Boolean(
    selectedPeriod !== 'all' || searchInput || typeFilter || categoryFilter || customStartDate || customEndDate
  );

  const clearFilters = () => {
    setSelectedPeriod('all');
    setSearchInput('');
    setDebouncedSearch('');
    setTypeFilter('');
    setCategoryFilter('');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  useEffect(() => {
    fetchTransactionsPage({ page: 1, limit: 25, ...activeFilters });
  }, [fetchTransactionsPage, activeFilters]);

  const stats = serverSummary;


  const [newTransaction, setNewTransaction] = useState({
    description: '',
    category: '',
    amount: '',
    date: getLocalDateString(new Date(), timeZone),
    type: 'expense'
  });





  const loadMoreRef = useRef();

  // Initialize loading state
  useEffect(() => {
    if (!loading) {
      setIsInitialLoad(false);
    }
  }, [loading]);

  const hasMore = pagination?.hasMore || false;
  const scrollLoading = loadingMore;
  const displayedItems = paginatedTransactions;
  const totalCount = pagination?.total ?? paginatedTransactions.length;
  const progress = totalCount > 0 ? Math.min(100, (displayedItems.length / totalCount) * 100) : 0;

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !scrollLoading) {
          fetchTransactionsPage({
            page: (pagination?.page || 1) + 1,
            limit: pagination?.limit || 25,
            append: true,
            ...activeFilters
          });
        }
      },
      { threshold: 1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, scrollLoading, fetchTransactionsPage, pagination?.page, pagination?.limit, activeFilters]);

  useEffect(() => {
    if (!showAddModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        setShowAddModal(false);
        setEditingTransaction(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal, loading]);

  useEffect(() => {
    if (!deletingTransaction) return;
    cancelDeleteRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) {
        setDeletingTransaction(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deletingTransaction, isDeleting]);

  // Show initial loading skeleton
  if (isInitialLoad && loading) {
    return <PageSkeleton />;
  }

  const handleAddTransaction = async () => {
    if (!newTransaction.description || !newTransaction.category || !newTransaction.amount) {
      toast.error('Please fill all required fields');
      return;
    }
    const amountCheck = validatePositiveAmountInput(newTransaction.amount);
    if (!amountCheck.valid) {
      toast.error(amountCheck.error);
      return;
    }
    const result = await addTransaction({ ...newTransaction, amount: amountCheck.value });
    if (!result?.success) {
      toast.error(result?.error || 'Failed to add transaction');
      return;
    }
    setNewTransaction({
      description: '',
      category: '',
      amount: '',
      date: getLocalDateString(new Date(), timeZone),
      type: 'expense'
    });
    setShowAddModal(false);
  };

  const startEdit = (transaction) => {
    setEditingTransaction({
      ...transaction,
      amount: Math.abs(transaction.amount),
      date: extractCalendarDate(transaction.date, timeZone)
    });
    setShowAddModal(true);
  };

  const handleUpdateTransaction = async () => {
    if (!editingTransaction.description || !editingTransaction.category || !editingTransaction.amount) {
      toast.error('Please fill all required fields');
      return;
    }
    const amountCheck = validatePositiveAmountInput(editingTransaction.amount);
    if (!amountCheck.valid) {
      toast.error(amountCheck.error);
      return;
    }
    const result = await updateTransaction({ ...editingTransaction, amount: amountCheck.value });
    if (!result?.success) {
      toast.error(result?.error || 'Failed to update transaction');
      return;
    }
    setEditingTransaction(null);
    setShowAddModal(false);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTransaction || isDeleting) return;
    setIsDeleting(true);
    try {
      const result = await deleteTransaction(deletingTransaction._id || deletingTransaction.id);
      if (result?.success) {
        toast.success('Transaction deleted successfully');
        setDeletingTransaction(null);
      } else {
        toast.error(result?.error || 'Failed to delete transaction');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to delete transaction');
    } finally {
      setIsDeleting(false);
    }
  };

  const { totalIncome, totalExpenses, netBalance } = stats;

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <div className="transaction-header" style={{ marginBottom: '0.5rem' }}>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>
            Transactions
          </h1>
          <div className="transaction-actions">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="form-input period-selector"
            >
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="lastMonth">Last Month</option>
              <option value="year">This Year</option>
              <option value="all">All Time</option>
            </select>
            <button
              onClick={() => setShowAddModal(true)}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              Add Transaction
            </button>
          </div>
        </div>
        <p style={{ color: 'var(--gray-500)' }}>
          Manage your transactions
        </p>
      </div>

      {/* Summary Cards */}
      {loading && paginatedTransactions.length === 0 ? (
        <StatsSkeleton />
      ) : (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Total Income</span>
              <span className="stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="m16 6 2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z"/></svg></span>
            </div>
            <div className="stat-value" style={{ color: 'var(--income-green)' }}>{formatCurrency(totalIncome)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Total Expenses</span>
              <span className="stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="m16 18 2.29-2.29-4.88-4.88-4 4L2 7.41 3.41 6l6 6 4-4 6.3 6.29L22 12v6z"/></svg></span>
            </div>
            <div className="stat-value" style={{ color: 'var(--expense-red)' }}>{formatCurrency(totalExpenses)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Net Balance</span>
              <span className="stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg></span>
            </div>
            <div className="stat-value" style={{ color: netBalance >= 0 ? 'var(--income-green)' : 'var(--expense-red)' }}>
              {formatCurrency(netBalance)}
            </div>

          </div>
        </div>
      )}



      {/* Search & Filter Bar (UX-03) */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div className="auto-grid-min200" style={{ gap: '0.75rem', alignItems: 'end' }}>
          <div>
            <label htmlFor="tx-search" className="form-label" style={{ fontSize: '0.75rem' }}>Search</label>
            <input
              id="tx-search"
              type="text"
              className="form-input"
              placeholder="Search description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="tx-type-filter" className="form-label" style={{ fontSize: '0.75rem' }}>Type</label>
            <select
              id="tx-type-filter"
              className="form-input"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div>
            <label htmlFor="tx-category-filter" className="form-label" style={{ fontSize: '0.75rem' }}>Category</label>
            <select
              id="tx-category-filter"
              className="form-input"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {filterCategoryOptions.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tx-start-date" className="form-label" style={{ fontSize: '0.75rem' }}>From Date</label>
            <input
              id="tx-start-date"
              type="date"
              className="form-input"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="tx-end-date" className="form-label" style={{ fontSize: '0.75rem' }}>To Date</label>
            <input
              id="tx-end-date"
              type="date"
              className="form-input"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
            />
          </div>
          {hasActiveFilters && (
            <div>
              <button
                type="button"
                onClick={clearFilters}
                className="btn btn-secondary"
                style={{ width: '100%' }}
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Transactions List */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.125rem', fontWeight: '600', margin: 0 }}>
            Transactions ({totalCount})
          </h3>
          {progress > 0 && progress < 100 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#6b7280' }}>
              <div style={{ 
                width: '60px', 
                height: '4px', 
                background: '#e5e7eb', 
                borderRadius: '2px',
                overflow: 'hidden'
              }}>
                <div style={{
                  width: `${progress}%`,
                  height: '100%',
                  background: '#3b82f6',
                  transition: 'width 0.3s ease'
                }} />
              </div>
              <span>{Math.round(progress)}%</span>
            </div>
          )}
        </div>
        
        {loading ? (
          <div>
            {[...Array(5)].map((_, i) => <TransactionSkeleton key={i} />)}
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#dc2626' }}>
            {error}
          </div>
        ) : displayedItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--gray-500)' }}>
            <h3 style={{ marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
              {hasActiveFilters ? 'No transactions match your filters' : 'No transactions found'}
            </h3>
            <p style={{ fontSize: '0.875rem', marginBottom: hasActiveFilters ? '1rem' : 0 }}>
              {hasActiveFilters ? 'Try adjusting your search or filter criteria.' : 'Add your first transaction to get started.'}
            </p>
            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="btn btn-secondary">
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div>
            {displayedItems.map((transaction, index) => (
              <div 
                key={transaction._id} 
                className="transaction-item"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '1rem 0',
                  borderBottom: '1px solid var(--gray-200)',
                  animationDelay: `${index * 50}ms`
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: transaction.amount > 0 ? '#dcfce7' : '#fee2e2'
                  }}>
                    {transaction.amount > 0 ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--income-green)">
                        <path d="M7 14l5-5 5 5z"/>
                      </svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--expense-red)">
                        <path d="M7 10l5 5 5-5z"/>
                      </svg>
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '1rem', marginBottom: '0.25rem' }}>
                      {transaction.description}
                    </div>
                    <div style={{ color: 'var(--gray-500)', fontSize: '0.875rem' }}>
                      {transaction.category} {formatDate(transaction.date)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{
                    fontWeight: '700',
                    fontSize: '1.125rem',
                    color: transaction.amount > 0 ? 'var(--income-green)' : 'var(--expense-red)'
                  }}>
                    {formatCurrency(transaction.amount)}
                  </div>
                  <div className="transaction-item-actions" style={{ display: 'flex', gap: '0.25rem' }}>
                    <button
                      type="button"
                      className="touch-target"
                      onClick={() => startEdit(transaction)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--trust-blue)', padding: '0.5rem 0.75rem' }}
                      title="Edit"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="touch-target"
                      onClick={() => setDeletingTransaction(transaction)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.875rem', color: 'var(--danger-red)', padding: '0.5rem 0.75rem' }}
                      title="Delete"
                      disabled={loading || isDeleting}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
            
            {scrollLoading && (
              <div>
                {[...Array(3)].map((_, i) => <TransactionSkeleton key={`loading-${i}`} delay={i * 100} />)}
              </div>
            )}
            
            {hasMore && (
              <div ref={loadMoreRef} style={{ height: '20px', margin: '1rem 0' }} />
            )}
            
            {!hasMore && displayedItems.length > 0 && (
              <div style={{ 
                textAlign: 'center', 
                padding: '1rem', 
                color: 'var(--gray-500)', 
                fontSize: '0.875rem',
                borderTop: '1px solid var(--gray-200)',
                marginTop: '1rem'
              }}>
                All {totalCount} transactions loaded
              </div>
            )}
            
            {displayedItems.length === 0 && !loading && (
              <div style={{ 
                textAlign: 'center', 
                padding: '3rem 1rem',
                color: 'var(--gray-500)'
              }}>
                <h3 style={{ marginBottom: '0.5rem' }}>No transactions found</h3>
                <p>Try adjusting your search or filter criteria</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Transaction Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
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
        }}>
          <div className="modal" style={{
            background: 'var(--bg-primary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            padding: '2rem',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '90%',
            maxHeight: '90vh',
            overflow: 'auto'
          }}>
            <h3 id="tx-modal-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1.5rem' }}>
              {editingTransaction ? 'Edit Transaction' : 'Add New Transaction'}
            </h3>
            
            <div className="form-grid" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label htmlFor="tx-modal-type" className="form-label">Type</label>
                <select
                  id="tx-modal-type"
                  value={editingTransaction ? editingTransaction.type : newTransaction.type}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (editingTransaction) {
                      setEditingTransaction(prev => ({ ...prev, type: value, category: '' }));
                    } else {
                      setNewTransaction(prev => ({ ...prev, type: value, category: '' }));
                    }
                  }}
                  className="form-input"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>
              
              <div className="form-group">
                <label htmlFor="tx-modal-desc" className="form-label">Description</label>
                <input
                  id="tx-modal-desc"
                  type="text"
                  placeholder="Enter description"
                  value={editingTransaction ? editingTransaction.description : newTransaction.description}
                  onChange={(e) => {
                    if (editingTransaction) {
                      setEditingTransaction(prev => ({ ...prev, description: e.target.value }));
                    } else {
                      setNewTransaction(prev => ({ ...prev, description: e.target.value }));
                    }
                  }}
                  className="form-input"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="tx-modal-cat" className="form-label">Category</label>
                <select
                  id="tx-modal-cat"
                  value={editingTransaction ? editingTransaction.category : newTransaction.category}
                  onChange={(e) => {
                    if (editingTransaction) {
                      setEditingTransaction(prev => ({ ...prev, category: e.target.value }));
                    } else {
                      setNewTransaction(prev => ({ ...prev, category: e.target.value }));
                    }
                  }}
                  className="form-input"
                >
                  <option value="">Select category</option>
                  {categories[editingTransaction ? editingTransaction.type : newTransaction.type].map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label htmlFor="tx-modal-amount" className="form-label">Amount</label>
                <input
                  id="tx-modal-amount"
                  type="number"
                  placeholder="0.00"
                  min="0.01"
                  step="0.01"
                  value={editingTransaction ? editingTransaction.amount : newTransaction.amount}
                  onChange={(e) => {
                    if (editingTransaction) {
                      setEditingTransaction(prev => ({ ...prev, amount: e.target.value }));
                    } else {
                      setNewTransaction(prev => ({ ...prev, amount: e.target.value }));
                    }
                  }}
                  className="form-input"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="tx-modal-date" className="form-label">Date</label>
                <input
                  id="tx-modal-date"
                  type="date"
                  value={editingTransaction ? editingTransaction.date : newTransaction.date}
                  onChange={(e) => {
                    if (editingTransaction) {
                      setEditingTransaction(prev => ({ ...prev, date: e.target.value }));
                    } else {
                      setNewTransaction(prev => ({ ...prev, date: e.target.value }));
                    }
                  }}
                  className="form-input"
                />
              </div>
            </div>
            
            <div className="transaction-actions modal-actions" style={{ justifyContent: 'flex-end', marginTop: '2rem' }}>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingTransaction(null);
                  setNewTransaction({
                    description: '',
                    category: '',
                    amount: '',
                    date: new Date().toISOString().split('T')[0],
                    type: 'expense'
                  });
                }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={editingTransaction ? handleUpdateTransaction : handleAddTransaction}
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? 'Processing...' : (editingTransaction ? 'Update' : 'Add')} Transaction
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTransaction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-transaction-title"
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
            <h3 id="delete-transaction-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
              Delete Transaction
            </h3>
            <p style={{ color: 'var(--gray-500)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Are you sure you want to permanently delete this transaction? This action cannot be undone.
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
              <div style={{ fontWeight: '600' }}>{deletingTransaction.description}</div>
              <div style={{ color: 'var(--gray-500)', marginTop: '0.25rem' }}>
                {deletingTransaction.category} • {formatCurrency(deletingTransaction.amount)}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={() => !isDeleting && setDeletingTransaction(null)}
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

export default Transactions;