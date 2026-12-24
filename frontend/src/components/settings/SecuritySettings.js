import React, { useState, useEffect, useCallback } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

export default function SecuritySettings() {
  const { changePassword, loading, formatDate } = useSettings();
  const toast = useToast();
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'single', session } | { type: 'all' }
  const [isRevoking, setIsRevoking] = useState(false);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const data = await api.getSessions();
      setSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      setSessionsError(err?.message || 'Failed to load active sessions');
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!confirmAction) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isRevoking) {
        setConfirmAction(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmAction, isRevoking]);

  const handleSubmit = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    try {
      const result = await changePassword(passwordData.currentPassword, passwordData.newPassword);
      if (result?.success) {
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        toast.success(result.message || 'Password updated successfully');
        loadSessions();
      } else {
        toast.error(result?.error || 'Failed to update password');
      }
    } catch (error) {
      console.error('Failed to change password:', error);
      toast.error('Failed to update password');
    }
  };

  const handleConfirmRevoke = async () => {
    if (!confirmAction || isRevoking) return;
    setIsRevoking(true);
    try {
      if (confirmAction.type === 'single') {
        await api.revokeSession(confirmAction.session.id);
        setSessions((prev) => prev.filter((s) => s.id !== confirmAction.session.id));
        toast.success('Session revoked successfully');
      } else {
        await api.revokeAllSessions();
        setSessions((prev) => prev.filter((s) => s.isCurrent));
        toast.success('All other sessions revoked successfully');
      }
      setConfirmAction(null);
    } catch (err) {
      toast.error(err?.message || 'Failed to revoke session');
    } finally {
      setIsRevoking(false);
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '2rem', color: 'var(--gray-900)' }}>Security Settings</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2.5rem' }}>
        <div className="form-group">
          <label htmlFor="sec-current-password" className="form-label">Current Password</label>
          <input
            id="sec-current-password"
            type="password"
            className="form-input"
            placeholder="Enter current password"
            value={passwordData.currentPassword}
            onChange={(e) => setPasswordData((prev) => ({ ...prev, currentPassword: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label htmlFor="sec-new-password" className="form-label">New Password</label>
          <input
            id="sec-new-password"
            type="password"
            className="form-input"
            placeholder="Enter new password"
            value={passwordData.newPassword}
            onChange={(e) => setPasswordData((prev) => ({ ...prev, newPassword: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label htmlFor="sec-confirm-password" className="form-label">Confirm New Password</label>
          <input
            id="sec-confirm-password"
            type="password"
            className="form-input"
            placeholder="Confirm new password"
            value={passwordData.confirmPassword}
            onChange={(e) => setPasswordData((prev) => ({ ...prev, confirmPassword: e.target.value }))}
          />
        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: 'fit-content' }}
          onClick={handleSubmit}
          disabled={loading || !passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword}
        >
          {loading ? 'Updating...' : 'Update Password'}
        </button>
      </div>

      {/* Active Sessions (UX-08) */}
      <div style={{ paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-primary)' }}>Active Sessions</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)', margin: 0 }}>
              Devices currently signed into your account
            </p>
          </div>
          {otherSessionsCount > 0 && (
            <button
              type="button"
              onClick={() => setConfirmAction({ type: 'all' })}
              disabled={isRevoking}
              className="btn btn-secondary"
              style={{ color: 'var(--expense-red)', borderColor: 'var(--expense-red)' }}
            >
              Revoke All Other Sessions
            </button>
          )}
        </div>

        {sessionsLoading ? (
          <div style={{ padding: '1rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>
            Loading active sessions...
          </div>
        ) : sessionsError ? (
          <div style={{ padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <span style={{ color: 'var(--expense-red)', fontSize: '0.875rem' }}>{sessionsError}</span>
            <button type="button" onClick={loadSessions} className="btn btn-secondary">
              Retry
            </button>
          </div>
        ) : sessions.length === 0 ? (
          <div style={{ padding: '1rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>
            No active sessions found.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {sessions.map((session) => (
              <div
                key={session.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '1rem',
                  background: 'var(--bg-secondary)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  gap: '1rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: '600', fontSize: '0.875rem', color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                      {session.userAgent || 'Unknown device'}
                    </span>
                    {session.isCurrent && (
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          padding: '0.125rem 0.5rem',
                          borderRadius: '12px',
                          background: 'var(--income-green)',
                          color: '#ffffff'
                        }}
                      >
                        Current Session
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                    {session.ipAddress ? `IP: ${session.ipAddress} • ` : ''}
                    Last active: {formatDate(session.lastActivityAt || session.createdAt)}
                  </div>
                </div>
                {!session.isCurrent && (
                  <button
                    type="button"
                    className="btn btn-secondary touch-target"
                    onClick={() => setConfirmAction({ type: 'single', session })}
                    disabled={isRevoking}
                    style={{ color: 'var(--expense-red)' }}
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revoke-session-title"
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
              border: '1px solid var(--border-color)',
              padding: '2rem',
              borderRadius: '12px',
              maxWidth: '420px',
              width: '90%'
            }}
          >
            <h3 id="revoke-session-title" style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.75rem' }}>
              {confirmAction.type === 'all' ? 'Revoke All Other Sessions' : 'Revoke Session'}
            </h3>
            <p style={{ color: 'var(--gray-500)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              {confirmAction.type === 'all'
                ? 'Are you sure you want to sign out all other devices? Your current session will remain active.'
                : `Sign out session "${confirmAction.session.userAgent || 'Unknown device'}"?`}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => !isRevoking && setConfirmAction(null)}
                disabled={isRevoking}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                disabled={isRevoking}
                style={{
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'var(--expense-red)',
                  color: '#ffffff',
                  fontWeight: '600',
                  cursor: isRevoking ? 'not-allowed' : 'pointer',
                  opacity: isRevoking ? 0.7 : 1
                }}
              >
                {isRevoking ? 'Revoking...' : 'Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
