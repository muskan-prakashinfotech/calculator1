import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KEY_FLASH_CLASS } from './keyboard';
import { mountCalculator, type MountedCalculator } from './mount';
import { DISPLAY_CHARS_PROPERTY } from './render';

// Vitest replaces CSS imports (even `?raw`) with an empty string, and @types/node is not installed,
// so the stylesheet is read with Node's fs through `process.getBuiltinModule`. Vitest runs from
// the project root.
const nodeProcess = (
  globalThis as unknown as {
    process: {
      cwd(): string;
      getBuiltinModule(id: 'node:fs'): { readFileSync(path: string, enc: 'utf8'): string };
    };
  }
).process;
const css = nodeProcess
  .getBuiltinModule('node:fs')
  .readFileSync(`${nodeProcess.cwd()}/src/style.css`, 'utf8');

/**
 * jsdom does no layout, so these tests check the CSS rules that keep long values inside the display
 * (the font size is computed from the screen width and the character count), and that the UI feeds
 * those rules the right character count for real long results. The fit itself was also measured in
 * headless Chrome at a 320px viewport.
 */

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`, 'm').exec(css);
  if (match === null) throw new Error(`no CSS rule for ${selector}`);
  return match[1].replace(/\s+/g, ' ');
}

describe('style.css: display scaling and narrow layout', () => {
  it('keeps the display on one line and clips instead of overflowing the card', () => {
    const display = rule('.display');
    expect(display).toMatch(/white-space: nowrap/);
    expect(display).toMatch(/overflow: hidden/);
    expect(display).toMatch(/text-align: right/);
    expect(display).toMatch(/font-family: ui-monospace/);
  });

  it('sizes the display font from the screen width and the character count', () => {
    expect(rule('.calculator__screen')).toMatch(/container-type: inline-size/);
    expect(rule('.display')).toMatch(
      /font-size: min\( var\(--display-max-font\), calc\(100cqi \/ \(var\(--display-chars, 1\) \* var\(--mono-char-width\)\)\) \)/,
    );
  });

  it('assumes a monospace character width at least as wide as common monospace fonts', () => {
    const width = /--mono-char-width:\s*([\d.]+)/.exec(css);
    expect(width).not.toBeNull();
    // Menlo, DejaVu Sans Mono and Consolas advance 0.55–0.602em per character.
    expect(Number(width?.[1])).toBeGreaterThanOrEqual(0.61);
  });

  it('supports viewports down to 320px', () => {
    expect(rule('body')).toMatch(/min-width: 320px/);
    expect(css).toMatch(/@media \(max-width: 360px\)/);
    expect(rule('.keypad')).toMatch(/grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
    expect(rule('.key')).toMatch(/min-width: 0/);
  });

  it('gives digit, operator, function and equals keys distinct colours', () => {
    const backgrounds = ['.key--digit', '.key--operator', '.key--function', '.key--equals'].map(
      (selector) => /background: ([^;]+);/.exec(rule(selector))?.[1],
    );
    expect(backgrounds.every((value) => value !== undefined)).toBe(true);
    expect(new Set(backgrounds).size).toBe(4);
  });

  it('shows the pending operator key differently', () => {
    expect(rule('.key--operator.is-active')).toMatch(/background:/);
  });
});

describe('style.css: keyboard focus and key-press feedback', () => {
  it('draws a visible ring around keys with keyboard focus', () => {
    const focus = rule('.key:focus-visible');
    expect(focus).toMatch(/outline: 3px solid var\(--focus-ring\)/);
    expect(focus).toMatch(/outline-offset: 2px/);
    expect(focus).toMatch(/z-index: 1/);
    expect(css).toMatch(/--focus-ring: #[0-9a-f]{6};/i);
  });

  it(`highlights a key pressed on the keyboard (.${KEY_FLASH_CLASS}) like a clicked one`, () => {
    expect(css).toMatch(new RegExp(`\\.key:active,\\s*\\.key\\.${KEY_FLASH_CLASS}\\s*\\{`));
    const pressed = rule(`.key.${KEY_FLASH_CLASS}`);
    expect(pressed).toMatch(/filter: brightness\(/);
    expect(pressed).toMatch(/transform: translateY\(/);
  });

  it('keeps the highlight but drops its movement with reduced motion', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/.exec(css)?.[1];
    expect(reduced).toMatch(
      new RegExp(`\\.key:active,\\s*\\.key\\.${KEY_FLASH_CLASS}\\s*\\{\\s*transform: none;`),
    );
  });
});

describe('long results from the engine', () => {
  let mountPoint: HTMLElement;
  let calculator: MountedCalculator;

  const press = (...names: string[]) => {
    for (const name of names) {
      mountPoint.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)?.click();
    }
  };
  const display = () => mountPoint.querySelector<HTMLElement>('.display') as HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    mountPoint = document.querySelector<HTMLElement>('#app') as HTMLElement;
    calculator = mountCalculator(mountPoint);
  });

  afterEach(() => {
    calculator.destroy();
    document.body.innerHTML = '';
  });

  it('passes the full length of an exponent result to the CSS', () => {
    // 1 ÷ 3 = ÷ 1000000000 = gives 3.33333333333e-10; ± makes it 18 characters.
    press('1', 'divide', '3', 'equals', 'divide', '1', ...'000000000'.split(''), 'equals');
    expect(display().textContent).toBe('3.33333333333e-10');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('17');

    press('toggle sign');
    expect(display().textContent).toBe('-3.33333333333e-10');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('18');
  });

  it('updates the character count back down when the value gets shorter', () => {
    press('1', 'divide', '3', 'equals');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe(
      String(display().textContent?.length),
    );
    press('clear all');
    expect(display().textContent).toBe('0');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('1');
  });
});
