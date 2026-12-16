import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('main placeholder', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('renders a heading and a placeholder note into #app', async () => {
    document.body.innerHTML = '<div id="app"><span>stale</span></div>';
    await import('./main');

    const app = document.querySelector('#app');
    expect(app?.querySelector('h1')?.textContent).toBe('Calculator');
    expect(app?.querySelector('p')?.textContent).toBe('Coming soon.');
    // Existing children are replaced, not appended to.
    expect(app?.querySelector('span')).toBeNull();
    expect(app?.children).toHaveLength(2);
  });

  it('logs an error and does not throw when #app is missing', async () => {
    document.body.innerHTML = '';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(import('./main')).resolves.toBeDefined();

    expect(errorSpy).toHaveBeenCalledWith('Calculator: mount element #app was not found.');
    expect(document.querySelector('h1')).toBeNull();
  });
});
