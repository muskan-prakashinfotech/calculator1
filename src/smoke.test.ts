import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('smoke', () => {
  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders the calculator into #app', async () => {
    await import('./main');
    expect(document.querySelector('#app .calculator .display')?.textContent).toBe('0');
  });
});
