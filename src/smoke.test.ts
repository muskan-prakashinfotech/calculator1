import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('smoke', () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders the placeholder into #app', async () => {
    await import('./main');
    expect(document.querySelector('#app h1')?.textContent).toBe('Calculator');
  });
});
