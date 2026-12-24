import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { SettingsProvider, useSettings } from './SettingsContext';
import Header from '../components/Header';
import ToastContainer from '../components/Toast';

let mockAuthState = {
  user: { currency: 'USD', preferences: { theme: 'dark', dateFormat: 'YYYY-MM-DD', currencyDisplay: 'symbol' } },
  isAuthenticated: true
};

jest.mock('./AuthContext', () => ({
  useAuth: () => mockAuthState
}));

jest.mock('./ToastContext', () => ({
  useToast: () => ({
    toasts: [{ id: 't1', message: 'Saved', type: 'success' }],
    remove: jest.fn()
  })
}));

jest.mock('../services/api', () => ({
  api: {
    updatePreferences: jest.fn().mockResolvedValue({ theme: 'light' })
  }
}));

describe('Theme Sync, Dark-Mode CSS Tokens & Accessibility (UX-04, UX-06, UX-07, UX-10)', () => {
  let container;
  let root;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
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

  it('syncs user preference theme to document, localStorage, and themeChange event', async () => {
    const events = [];
    const handler = (e) => events.push(e.detail);
    window.addEventListener('themeChange', handler);

    let ctxRef;
    function Probe() {
      ctxRef = useSettings();
      return <div>{ctxRef.preferences.theme}</div>;
    }

    await act(async () => {
      root.render(
        <SettingsProvider>
          <Probe />
        </SettingsProvider>
      );
    });

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(events).toContain('dark');

    await act(async () => {
      await ctxRef.updatePreferences({ theme: 'light' });
    });

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(events).toContain('light');
    window.removeEventListener('themeChange', handler);
  });

  it('verifies Header, Toast, and CSS rules for focus-visible, touch-target, and skeleton tokens', async () => {
    const indexCss = fs.readFileSync(path.join(process.cwd(), 'src/styles/index.css'), 'utf8');
    expect(indexCss).toContain(':focus-visible');
    expect(indexCss).toContain('.touch-target');
    expect(indexCss).toContain('min-width: 44px');
    expect(indexCss).toContain('--skeleton-base: #262626');

    await act(async () => {
      root.render(
        <MemoryRouter>
          <Header theme="light" onToggleTheme={jest.fn()} />
          <ToastContainer />
        </MemoryRouter>
      );
    });

    expect(container.querySelector('button[aria-label="Switch to dark mode"]')).toBeTruthy();
    const menuBtn = container.querySelector('button[aria-label="Account menu"]');
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      menuBtn.click();
    });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    expect(container.querySelector('[aria-live="polite"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="Dismiss notification"]')).toBeTruthy();
  });
});

