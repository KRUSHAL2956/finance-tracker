import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import Login from './Login';

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: jest.fn(),
    register: jest.fn()
  })
}));

jest.mock('../context/ToastContext', () => ({
  useToast: () => ({ success: jest.fn(), error: jest.fn() })
}));

describe('Login Accessibility & Remember Me Removal (UX-06, UX-10)', () => {
  let container;
  let root;

  beforeEach(() => {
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

  it('removes misleading Remember me checkbox and binds accessible labels and touch targets', async () => {
    await act(async () => {
      root.render(<Login onLogin={jest.fn()} />);
    });

    expect(container.textContent).not.toContain('Remember me');
    expect(container.querySelector('input[name="rememberMe"]')).toBeNull();

    const emailLabel = container.querySelector('label[for="login-email"]');
    const emailInput = container.querySelector('#login-email');
    expect(emailLabel).toBeTruthy();
    expect(emailInput).toBeTruthy();

    const pwToggle = container.querySelector('button[aria-label="Show password"]');
    expect(pwToggle).toBeTruthy();
    expect(pwToggle.classList.contains('touch-target')).toBe(true);

    await act(async () => {
      pwToggle.click();
    });
    expect(container.querySelector('button[aria-label="Hide password"]')).toBeTruthy();
  });
});

