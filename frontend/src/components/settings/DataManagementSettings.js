import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useTransactions } from '../../context/TransactionContext';
import { useToast } from '../../context/ToastContext';
import { parseCSVTransactions, parseJSONImport } from '../../utils/exportUtils';

const modalOverlayStyle = {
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
};

const modalCardStyle = {
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border-color)',
  padding: '2rem',
  borderRadius: '12px',
  maxWidth: '400px',
  width: '90%'
};

const cancelBtnStyle = {
  padding: '0.75rem 1.5rem',
  background: 'var(--bg-secondary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border-color)',
  borderRadius: '6px',
  cursor: 'pointer'
};

export default function DataManagementSettings() {
  const { user, updateProfile, logout } = useAuth();
  const { preferences, categories, updatePreferences, updateCategories, clearData, deleteAccount } = useSettings();
  const { ensureAllTransactions, addTransaction } = useTransactions();
  const toast = useToast();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [showClearDataConfirm, setShowClearDataConfirm] = useState(false);
  const [pendingImportFile, setPendingImportFile] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [clearDataConfirmText, setClearDataConfirmText] = useState('');
  const [clearDataPassword, setClearDataPassword] = useState('');

  useEffect(() => {
    if (!showExportConfirm && !showImportConfirm && !showDeleteConfirm && !showClearDataConfirm) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowExportConfirm(false);
        setShowImportConfirm(false);
        setPendingImportFile(null);
        setShowDeleteConfirm(false);
        setShowClearDataConfirm(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showExportConfirm, showImportConfirm, showDeleteConfirm, showClearDataConfirm]);

  const exportData = async () => {
    const fullTransactions = await ensureAllTransactions();
    const data = {
      profile: user,
      preferences,
      categories,
      transactions: fullTransactions,
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportConfirm(false);
  };

  const handleImportFile = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setPendingImportFile(file);
    setShowImportConfirm(true);
    event.target.value = '';
  };

  const importData = () => {
    if (!pendingImportFile) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const existingTransactions = await ensureAllTransactions();
        const fileContent = e.target.result;
        const fileName = pendingImportFile.name.toLowerCase();

        if (fileName.endsWith('.json')) {
          const parsed = parseJSONImport(fileContent, existingTransactions);
          if (!parsed.valid) {
            toast.error(parsed.error || 'Invalid JSON file');
            return;
          }
          if (parsed.profile) {
            const profRes = await updateProfile(parsed.profile);
            if (!profRes?.success) {
              toast.error(profRes?.error || 'Failed to import profile');
              return;
            }
          }
          if (parsed.preferences) {
            const prefRes = await updatePreferences(parsed.preferences);
            if (!prefRes?.success) {
              toast.error(prefRes?.error || 'Failed to import preferences');
              return;
            }
          }
          if (parsed.categories) {
            const catRes = await updateCategories({
              income: parsed.categories.income || categories.income,
              expense: parsed.categories.expense || categories.expense
            });
            if (!catRes?.success) {
              toast.error(catRes?.error || 'Failed to import categories');
              return;
            }
          }

          let importCount = 0;
          let failedCount = 0;
          for (const tx of parsed.transactions) {
            const txRes = await addTransaction(tx);
            if (txRes?.success) importCount += 1;
            else failedCount += 1;
          }

          toast.success(
            `JSON imported: ${importCount} transaction(s) added` +
            (parsed.skippedDuplicates ? `, ${parsed.skippedDuplicates} duplicate(s) skipped` : '') +
            (parsed.invalidTransactions + failedCount ? `, ${parsed.invalidTransactions + failedCount} invalid/failed` : '')
          );
        } else if (fileName.endsWith('.csv')) {
          const parsed = parseCSVTransactions(fileContent, existingTransactions);
          if (!parsed.valid) {
            toast.error(parsed.error || 'Invalid CSV file');
            return;
          }
          if (parsed.transactions.length === 0) {
            toast.error(
              parsed.skippedDuplicates > 0
                ? `All ${parsed.skippedDuplicates} transaction(s) were duplicates.`
                : 'No valid transactions found in CSV file'
            );
            return;
          }

          let importCount = 0;
          let failedCount = 0;
          for (const tx of parsed.transactions) {
            const result = await addTransaction(tx);
            if (result?.success) importCount += 1;
            else failedCount += 1;
          }

          if (importCount === 0) {
            toast.error('Failed to import transactions from CSV');
            return;
          }

          toast.success(
            `CSV imported: ${importCount} transaction(s) added` +
            (parsed.skippedDuplicates ? `, ${parsed.skippedDuplicates} duplicate(s) skipped` : '') +
            (parsed.invalidRows + failedCount ? `, ${parsed.invalidRows + failedCount} invalid/failed` : '')
          );
        } else {
          toast.error('Unsupported file format. Please select a JSON or CSV file.');
        }
      } catch (error) {
        console.error('Import error:', error);
        toast.error('Failed to import data. Please check the file format.');
      }
    };
    reader.readAsText(pendingImportFile);
    setShowImportConfirm(false);
    setPendingImportFile(null);
  };

  return (
    <div>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '2rem', color: 'var(--gray-900)' }}>Account Management</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div style={{ padding: '1.5rem', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--gray-900)' }}>Data Management</h3>
          <div className="grid-two-tight">
            <button onClick={() => setShowExportConfirm(true)} className="btn btn-primary" style={{ justifyContent: 'center' }}>
              Export All Data
            </button>
            <label className="btn btn-secondary data-management-btn" style={{ justifyContent: 'center', cursor: 'pointer', border: '1px solid #d1d5db' }}>
              Import Data
              <input type="file" accept=".json,.csv" onChange={handleImportFile} style={{ display: 'none' }} />
            </label>
          </div>
          <p style={{ marginTop: '1rem', marginBottom: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            <Link to="/privacy" style={{ color: 'var(--primary-color, #4f46e5)', textDecoration: 'underline' }}>
              Privacy Policy &amp; AI Data Disclosure
            </Link>
          </p>
        </div>

        <div style={{ padding: '1.5rem', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--gray-900)' }}>Danger Zone</h3>
          <div className="grid-two-tight">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              style={{ padding: '0.75rem 1.5rem', background: 'var(--gray-900)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.875rem', fontWeight: '500' }}
            >
              Delete Account
            </button>
            <button
              onClick={() => setShowClearDataConfirm(true)}
              className="data-management-btn"
              style={{ padding: '0.75rem 1.5rem', border: '1px solid #d1d5db', borderRadius: '6px', cursor: 'pointer', fontSize: '0.875rem', fontWeight: '500' }}
            >
              Clear All Data
            </button>
          </div>
        </div>
      </div>

      {showExportConfirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="export-modal-title" style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 id="export-modal-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem', color: '#3b82f6' }}>Export Data</h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--gray-500)' }}>This will download all your data including:</p>
            <ul style={{ marginBottom: '1.5rem', color: 'var(--gray-500)', paddingLeft: '1.5rem' }}>
              <li>Profile information</li>
              <li>Preferences and settings</li>
              <li>Custom categories</li>
              <li>All transactions</li>
            </ul>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setShowExportConfirm(false)} style={cancelBtnStyle}>Cancel</button>
              <button type="button" onClick={exportData} style={{ padding: '0.75rem 1.5rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Export Data</button>
            </div>
          </div>
        </div>
      )}

      {showImportConfirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="import-modal-title" style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 id="import-modal-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem', color: '#f59e0b' }}>Import Data</h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--gray-500)' }}>Import data from JSON or CSV files:</p>
            <ul style={{ marginBottom: '1.5rem', color: 'var(--gray-500)', paddingLeft: '1.5rem' }}>
              <li><strong>JSON:</strong> Profile, preferences, categories, and transactions</li>
              <li><strong>CSV:</strong> Transaction data (Date, Description, Amount, Category)</li>
            </ul>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => { setShowImportConfirm(false); setPendingImportFile(null); }} style={cancelBtnStyle}>Cancel</button>
              <button type="button" onClick={importData} style={{ padding: '0.75rem 1.5rem', background: '#f59e0b', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Import Data</button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-acct-title" style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 id="delete-acct-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--gray-900)' }}>Delete Account</h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--gray-500)' }}>Are you sure you want to delete your account? This action cannot be undone.</p>
            <div style={{ marginBottom: '1.5rem' }}>
              <label htmlFor="delete-acct-pw" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--gray-900)' }}>Enter your password:</label>
              <input id="delete-acct-pw" type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Enter your password" className="form-input" style={{ marginBottom: '1rem' }} />
              <label htmlFor="delete-acct-confirm" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--gray-900)' }}>Type "DELETE" to confirm:</label>
              <input id="delete-acct-confirm" type="text" value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="Type DELETE here" className="form-input" />
            </div>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); setDeletePassword(''); }} style={cancelBtnStyle}>Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (deleteConfirmText === 'DELETE' && deletePassword) {
                    const result = await deleteAccount(deletePassword);
                    if (result.success) {
                      toast.success('Account deleted successfully');
                      setShowDeleteConfirm(false);
                      setDeleteConfirmText('');
                      setDeletePassword('');
                      await logout();
                    } else {
                      toast.error(result.error || 'Failed to delete account');
                    }
                  }
                }}
                disabled={deleteConfirmText !== 'DELETE' || !deletePassword}
                style={{ padding: '0.75rem 1.5rem', background: deleteConfirmText === 'DELETE' ? 'var(--expense-red)' : 'var(--gray-400)', color: 'white', border: 'none', borderRadius: '6px', cursor: deleteConfirmText === 'DELETE' ? 'pointer' : 'not-allowed' }}
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearDataConfirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="clear-data-title" style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 id="clear-data-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem', color: 'var(--gray-900)' }}>Clear All Data</h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--gray-500)' }}>This will permanently delete all your transactions, goals, and custom categories.</p>
            <div style={{ marginBottom: '1.5rem' }}>
              <label htmlFor="clear-data-pw" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--gray-900)' }}>Enter your password:</label>
              <input id="clear-data-pw" type="password" value={clearDataPassword} onChange={(e) => setClearDataPassword(e.target.value)} placeholder="Enter your password" className="form-input" style={{ marginBottom: '1rem' }} />
              <label htmlFor="clear-data-confirm" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: 'var(--gray-900)' }}>Type "CLEAR" to confirm:</label>
              <input id="clear-data-confirm" type="text" value={clearDataConfirmText} onChange={(e) => setClearDataConfirmText(e.target.value)} placeholder="Type CLEAR here" className="form-input" />
            </div>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => { setShowClearDataConfirm(false); setClearDataConfirmText(''); setClearDataPassword(''); }} style={cancelBtnStyle}>Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (clearDataConfirmText === 'CLEAR' && clearDataPassword) {
                    const result = await clearData(clearDataPassword);
                    if (result.success) {
                      toast.success('All data cleared successfully');
                      setShowClearDataConfirm(false);
                      setClearDataConfirmText('');
                      setClearDataPassword('');
                      window.location.reload();
                    } else {
                      toast.error(result.error || 'Failed to clear data');
                    }
                  }
                }}
                disabled={clearDataConfirmText !== 'CLEAR' || !clearDataPassword}
                style={{ padding: '0.75rem 1.5rem', background: clearDataConfirmText === 'CLEAR' ? 'var(--expense-red)' : 'var(--gray-400)', color: 'white', border: 'none', borderRadius: '6px', cursor: clearDataConfirmText === 'CLEAR' ? 'pointer' : 'not-allowed' }}
              >
                Clear All Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

