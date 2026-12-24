import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import PrivacyPolicy from './PrivacyPolicy';

describe('PrivacyPolicy & AI Disclosure', () => {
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

  it('discloses Groq AI usage, session cookies, account deletion, and explicit placeholders', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PrivacyPolicy />
        </MemoryRouter>
      );
    });

    const text = container.textContent;
    expect(text).toContain('Privacy Policy & AI Data Disclosure');
    expect(text).toContain('Groq AI');
    expect(text).toContain('session_id');
    expect(text).toContain('Delete Account');
    expect(text).toContain('[CONTACT_EMAIL]');
    expect(text).toContain('[OWNER_NAME]');
  });
});

