import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import RouteErrorBoundary from './RouteErrorBoundary';

const failureRef = { shouldThrow: true };

function Bomb() {
  if (failureRef.shouldThrow) {
    throw new Error('ChunkLoadError: Loading chunk 999 failed');
  }
  return <div>Recovered Route Content</div>;
}

describe('RouteErrorBoundary (PE-04)', () => {
  let container;
  let root;

  beforeEach(() => {
    failureRef.shouldThrow = true;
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

  it('catches lazy route/chunk errors, renders fallback UI, and recovers on Try Again', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    act(() => {
      root.render(
        <RouteErrorBoundary>
          <Bomb />
        </RouteErrorBoundary>
      );
    });

    expect(container.textContent).toContain('Unable to load page');
    expect(container.textContent).toContain('ChunkLoadError: Loading chunk 999 failed');

    failureRef.shouldThrow = false;
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Try Again');
    expect(retryBtn).toBeTruthy();

    act(() => {
      retryBtn.click();
    });

    expect(container.textContent).toContain('Recovered Route Content');
    spy.mockRestore();
  });
});
