import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { calculateAccountStats, validatePositiveAmountInput } from '../utils/financeCalculations';

const TransactionContext = createContext();

export const useTransactions = () => {
  const context = useContext(TransactionContext);
  if (!context) {
    throw new Error('useTransactions must be used within a TransactionProvider');
  }
  return context;
};

const DEFAULT_PAGINATION = { page: 1, limit: 25, total: 0, totalPages: 1, hasMore: false };
const DEFAULT_SUMMARY = { totalIncome: 0, totalExpenses: 0, netBalance: 0, netSavings: 0, savingsRate: 0, count: 0 };

function normalizeTx(t) {
  return { ...t, id: t._id, _id: t._id };
}

export const TransactionProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [paginatedTransactions, setPaginatedTransactions] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [allTransactions, setAllTransactions] = useState([]);
  const [hasLoadedAll, setHasLoadedAll] = useState(false);
  const [serverSummary, setServerSummary] = useState(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const inFlightAllRef = useRef(null);
  const activeFilterRef = useRef({});
  const pageRequestSeqRef = useRef(0);

  // Load only page 1 (25 items) + server-side summary on authentication
  useEffect(() => {
    let cancelled = false;
    const fetchInitial = async () => {
      if (!isAuthenticated) {
        setPaginatedTransactions([]);
        setPagination(DEFAULT_PAGINATION);
        setAllTransactions([]);
        setHasLoadedAll(false);
        setServerSummary(DEFAULT_SUMMARY);
        inFlightAllRef.current = null;
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [pageData, summaryData] = await Promise.all([
          api.getTransactions({ page: 1, limit: 25 }),
          api.getTransactionSummary()
        ]);
        if (cancelled) return;

        const list = Array.isArray(pageData) ? pageData : (pageData?.transactions || []);
        setPaginatedTransactions(list.map(normalizeTx));
        if (pageData?.pagination) {
          setPagination(pageData.pagination);
        }
        if (summaryData && typeof summaryData === 'object') {
          setServerSummary(summaryData);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to fetch transactions:', err);
          setError(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Fetch paginated list with optional date/type/category/search filters
  const fetchTransactionsPage = useCallback(async ({ page = 1, limit = 25, append = false, ...filters } = {}) => {
    if (!isAuthenticated) return [];
    const reqId = ++pageRequestSeqRef.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);

    const effectiveFilters = (filters.startDate || filters.endDate) && !filters.timeZone && user?.timezone
      ? { ...filters, timeZone: user.timezone }
      : filters;

    if (page === 1 && !append) {
      activeFilterRef.current = effectiveFilters;
    }

    try {
      const [pageData, summaryData] = await Promise.all([
        api.getTransactions({ page, limit, ...effectiveFilters }),
        page === 1 && !append ? api.getTransactionSummary(effectiveFilters) : Promise.resolve(null)
      ]);

      // Ignore stale out-of-order responses from superseded filter requests
      if (reqId !== pageRequestSeqRef.current) {
        return [];
      }

      const rawList = Array.isArray(pageData) ? pageData : (pageData?.transactions || []);
      const formatted = rawList.map(normalizeTx);

      if (append) {
        setPaginatedTransactions((prev) => {
          const seen = new Set(prev.map((t) => t._id));
          return [...prev, ...formatted.filter((t) => !seen.has(t._id))];
        });
      } else {
        setPaginatedTransactions(formatted);
      }

      if (pageData?.pagination) {
        setPagination(pageData.pagination);
      }
      if (summaryData && typeof summaryData === 'object') {
        setServerSummary(summaryData);
      }
      return formatted;
    } catch (err) {
      if (reqId === pageRequestSeqRef.current) {
        setError(err.message);
      }
      return [];
    } finally {
      if (reqId === pageRequestSeqRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [isAuthenticated, user?.timezone]);

  // On-demand cached full dataset for analytics, charts, and exports (never truncated by pagination)
  const ensureAllTransactions = useCallback(async (force = false) => {
    if (!isAuthenticated) return [];
    if (hasLoadedAll && !force) return allTransactions;
    if (inFlightAllRef.current && !force) return inFlightAllRef.current;

    const promise = (async () => {
      try {
        const data = await api.getTransactions();
        const list = Array.isArray(data) ? data : (data?.transactions || []);
        const formatted = list.map(normalizeTx);
        setAllTransactions(formatted);
        setHasLoadedAll(true);
        return formatted;
      } catch (err) {
        console.error('Failed to load complete transactions:', err);
        setError(err.message);
        return allTransactions;
      } finally {
        inFlightAllRef.current = null;
      }
    })();

    inFlightAllRef.current = promise;
    return promise;
  }, [isAuthenticated, hasLoadedAll, allTransactions]);

  const addTransaction = useCallback(async (transaction) => {
    try {
      const check = validatePositiveAmountInput(transaction.amount);
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const data = {
        description: transaction.description,
        category: transaction.category,
        amount: check.value,
        type: transaction.type,
        date: transaction.date,
      };

      const created = normalizeTx(await api.createTransaction(data));
      setPaginatedTransactions((prev) => [created, ...prev]);
      setPagination((p) => ({ ...p, total: p.total + 1 }));
      if (hasLoadedAll) {
        setAllTransactions((prev) => [created, ...prev]);
      }
      api.getTransactionSummary(activeFilterRef.current).then((s) => s && setServerSummary(s)).catch(() => {});
      return { success: true, transaction: created };
    } catch (err) {
      console.error('Failed to add transaction:', err);
      return { success: false, error: err.message };
    }
  }, [hasLoadedAll]);

  const updateTransaction = useCallback(async (updatedTransaction) => {
    try {
      const check = validatePositiveAmountInput(updatedTransaction.amount);
      if (!check.valid) {
        return { success: false, error: check.error };
      }
      const data = {
        description: updatedTransaction.description,
        category: updatedTransaction.category,
        amount: check.value,
        type: updatedTransaction.type,
        date: updatedTransaction.date,
      };

      const updated = normalizeTx(await api.updateTransaction(updatedTransaction._id || updatedTransaction.id, data));
      const replace = (list) => list.map((t) => (t._id === updated._id || t.id === updated._id ? updated : t));
      setPaginatedTransactions(replace);
      if (hasLoadedAll) {
        setAllTransactions(replace);
      }
      api.getTransactionSummary(activeFilterRef.current).then((s) => s && setServerSummary(s)).catch(() => {});
      return { success: true };
    } catch (err) {
      console.error('Failed to update transaction:', err);
      return { success: false, error: err.message };
    }
  }, [hasLoadedAll]);

  const deleteTransaction = useCallback(async (id) => {
    try {
      await api.deleteTransaction(id);
      const remove = (list) => list.filter((t) => t._id !== id && t.id !== id);
      setPaginatedTransactions(remove);
      setPagination((p) => ({ ...p, total: Math.max(0, p.total - 1) }));
      if (hasLoadedAll) {
        setAllTransactions(remove);
      }
      api.getTransactionSummary(activeFilterRef.current).then((s) => s && setServerSummary(s)).catch(() => {});
      return { success: true };
    } catch (err) {
      console.error('Failed to delete transaction:', err);
      return { success: false, error: err.message };
    }
  }, [hasLoadedAll]);

  // Complete dataset view when loaded, falling back to loaded page only if full dataset hasn't been requested yet
  const transactions = hasLoadedAll ? allTransactions : paginatedTransactions;

  const getStats = useCallback(() => {
    if (hasLoadedAll) {
      return calculateAccountStats(allTransactions, { timeZone: user?.timezone });
    }
    return {
      totalBalance: serverSummary.netBalance,
      netBalance: serverSummary.netBalance,
      monthlyIncome: serverSummary.totalIncome,
      monthlyExpenses: serverSummary.totalExpenses,
      monthlyNetSavings: serverSummary.netSavings,
      savingsRate: serverSummary.savingsRate
    };
  }, [hasLoadedAll, allTransactions, user?.timezone, serverSummary]);

  const value = useMemo(() => ({
    transactions,
    paginatedTransactions,
    allTransactions,
    hasLoadedAll,
    pagination,
    serverSummary,
    loading,
    loadingMore,
    error,
    fetchTransactionsPage,
    ensureAllTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getStats
  }), [
    transactions,
    paginatedTransactions,
    allTransactions,
    hasLoadedAll,
    pagination,
    serverSummary,
    loading,
    loadingMore,
    error,
    fetchTransactionsPage,
    ensureAllTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getStats
  ]);

  return (
    <TransactionContext.Provider value={value}>
      {children}
    </TransactionContext.Provider>
  );
};

export default TransactionContext;
