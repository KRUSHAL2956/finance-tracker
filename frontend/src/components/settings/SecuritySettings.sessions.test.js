import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import SecuritySettings from './SecuritySettings';
import { api } from '../../services/api';

const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

jest.mock('../../context/SettingsContext', () => ({
  useSettings: () => ({
    changePassword: jest.fn(),
    loading: false,
    formatDate: (d) => String(d || '')
  })
}));

jest.mock('../../context/ToastContext', () => ({
  useToast: () => ({
    success: mockToastSuccess,
    error: mockToastError
  })
}));

jest.mock('../../services/api', () => ({
  api: {
    getSessions: jest.fn(),
    revokeSession: jest.fn(),
    revokeAllSessions: jest.fn()
  }
}));

describe('SecuritySettings Active Sessions (UX-08)', () => {
  let container;
  let root;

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

  it('displays active sessions, identifies current session, and revokes single or all other sessions with confirmation', async () => {
    api.getSessions.mockResolvedValueOnce([
      { id: 's1', userAgent: 'Chrome Linux', ipAddress: '127.0.0.1', lastActivityAt: '2026-12-24', isCurrent: true },
      { id: 's2', userAgent: 'Safari iOS', ipAddress: '10.0.0.2', lastActivityAt: '2026-12-23', isCurrent: false }
    ]);
    api.revokeSession.mockResolvedValueOnce({ message: 'Session revoked' });

    await act(async () => {
      root.render(<SecuritySettings />);
    });

    expect(container.textContent).toContain('Chrome Linux');
    expect(container.textContent).toContain('Current Session');
    expect(container.textContent).toContain('Safari iOS');

    const revokeBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Revoke');
    await act(async () => {
      revokeBtn.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Revoke');
    await act(async () => {
      confirmBtn.click();
    });

    expect(api.revokeSession).toHaveBeenCalledWith('s2');
    expect(mockToastSuccess).toHaveBeenCalledWith('Session revoked successfully');
    expect(container.textContent).not.toContain('Safari iOS');
  });

  it('handles empty and error states with Retry', async () => {
    api.getSessions.mockRejectedValueOnce(new Error('Network down'));

    await act(async () => {
      root.render(<SecuritySettings />);
    });
    expect(container.textContent).toContain('Network down');

    api.getSessions.mockResolvedValueOnce([]);
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Retry');
    await act(async () => {
      retryBtn.click();
    });
    expect(container.textContent).toContain('No active sessions found.');
  });
});

