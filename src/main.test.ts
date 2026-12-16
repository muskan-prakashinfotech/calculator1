import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('main entry point', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('mounts the calculator into #app, replacing its content', async () => {
    document.body.innerHTML = '<div id="app"><span id="stale">stale</span></div>';
    await import('./main');

    const app = document.querySelector('#app');
    expect(app?.querySelector('#stale')).toBeNull();
    expect(app?.children).toHaveLength(1);
    expect(app?.querySelector('.calculator .display')?.textContent).toBe('0');
    expect(app?.querySelectorAll('.keypad button').length).toBeGreaterThan(0);
  });

  it('runs the dispatch loop: clicking keys updates the display', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import('./main');

    const click = (name: string) =>
      document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)?.click();
    for (const name of ['6', 'multiply', '7', 'equals']) click(name);
    expect(document.querySelector('.display')?.textContent).toBe('42');
  });

  it('listens for keys on the document: 1 2 * 3 Enter shows 36', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const addListener = vi.spyOn(document, 'addEventListener');
    await import('./main');

    expect(addListener.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
    for (const key of ['1', '2', '*', '3', 'Enter']) {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
    }
    expect(document.querySelector('.display')?.textContent).toBe('36');
  });

  it('logs an error and does not throw when #app is missing', async () => {
    document.body.innerHTML = '';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(import('./main')).resolves.toBeDefined();

    expect(errorSpy).toHaveBeenCalledWith('Calculator: mount element #app was not found.');
    expect(document.querySelector('.calculator')).toBeNull();
  });
});
