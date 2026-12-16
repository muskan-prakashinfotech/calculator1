import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action } from '../engine/types';
import { BUTTONS, findButton } from './buttons';
import {
  createKeydownHandler,
  hasShortcutModifier,
  KEY_BINDINGS,
  KEY_FLASH_CLASS,
  KEY_FLASH_MS,
  keyToAction,
  keyToButtonId,
} from './keyboard';
import { mountCalculator, type MountedCalculator } from './mount';

describe('keyToAction', () => {
  it.each('0123456789'.split(''))('maps %s to its digit', (digit) => {
    expect(keyToAction(digit)).toEqual({ type: 'digit', digit });
  });

  it.each<[string, Action]>([
    ['.', { type: 'decimal' }],
    [',', { type: 'decimal' }],
    ['+', { type: 'operator', operator: 'add' }],
    ['-', { type: 'operator', operator: 'subtract' }],
    ['*', { type: 'operator', operator: 'multiply' }],
    ['/', { type: 'operator', operator: 'divide' }],
    ['Enter', { type: 'equals' }],
    ['=', { type: 'equals' }],
    ['Backspace', { type: 'backspace' }],
    ['Escape', { type: 'clearAll' }],
    ['Delete', { type: 'clearEntry' }],
    ['%', { type: 'percent' }],
    ['F9', { type: 'toggleSign' }],
    ['_', { type: 'toggleSign' }],
  ])('maps %s to %o', (key, action) => {
    expect(keyToAction(key)).toEqual(action);
  });

  it.each([
    'a',
    'x',
    'X',
    ' ',
    'Tab',
    'Shift',
    'Control',
    'ArrowUp',
    'F1',
    'F5',
    'Esc',
    'enter',
    'Unidentified',
    '',
    'toString',
    'constructor',
    '__proto__',
  ])('maps %j to nothing', (key) => {
    expect(keyToAction(key)).toBeNull();
    expect(keyToButtonId(key)).toBeNull();
  });

  it('binds every key to an existing button, and gives that button its action', () => {
    for (const [key, id] of Object.entries(KEY_BINDINGS)) {
      const button = findButton(id);
      expect(button, `${key} -> ${id}`).toBeDefined();
      expect(keyToButtonId(key)).toBe(id);
      expect(keyToAction(key)).toBe(button?.action);
    }
  });

  it('reaches every key of the keypad except the memory keys', () => {
    const bound = new Set(Object.values(KEY_BINDINGS));
    const unbound = BUTTONS.filter((button) => !bound.has(button.id)).map((button) => button.id);
    expect(unbound).toEqual(['memory-clear', 'memory-recall', 'memory-subtract', 'memory-add']);
  });
});

describe('hasShortcutModifier', () => {
  const none = { ctrlKey: false, metaKey: false, altKey: false };

  it('is false with no modifier (Shift does not count)', () => {
    expect(hasShortcutModifier(none)).toBe(false);
  });

  it.each(['ctrlKey', 'metaKey', 'altKey'] as const)('is true with %s', (modifier) => {
    expect(hasShortcutModifier({ ...none, [modifier]: true })).toBe(true);
  });
});

describe('keyboard input (DOM)', () => {
  let mountPoint: HTMLElement;
  let calculator: MountedCalculator;
  let onKeydown: (event: KeyboardEvent) => void;

  function display(): string {
    return mountPoint.querySelector('.display')?.textContent ?? '';
  }

  function button(id: string): HTMLButtonElement {
    const found = mountPoint.querySelector<HTMLButtonElement>(`button[data-key="${id}"]`);
    if (found === null) throw new Error(`no button ${id}`);
    return found;
  }

  /** Dispatches a cancelable, bubbling `keydown` on `target` and returns the event. */
  function keydown(
    key: string,
    init: KeyboardEventInit = {},
    target: EventTarget = document.body,
  ): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  }

  function type(...keys: string[]): void {
    for (const key of keys) keydown(key);
  }

  beforeEach(() => {
    document.body.innerHTML =
      '<div id="app"></div><input id="field" /><a id="link" href="#x">x</a>';
    mountPoint = document.querySelector<HTMLElement>('#app') as HTMLElement;
    calculator = mountCalculator(mountPoint);
    onKeydown = createKeydownHandler(calculator);
    document.addEventListener('keydown', onKeydown);
  });

  afterEach(() => {
    document.removeEventListener('keydown', onKeydown);
    calculator.destroy();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('1 2 * 3 Enter shows 36', () => {
    type('1', '2', '*', '3', 'Enter');
    expect(display()).toBe('36');
  });

  it('Escape resets the display to 0', () => {
    type('7', '+', '8');
    keydown('Escape');
    expect(display()).toBe('0');
    expect(calculator.getState().pendingOperator).toBeNull();
  });

  it('Backspace removes the last digit', () => {
    type('1', '2', '3');
    keydown('Backspace');
    expect(display()).toBe('12');
  });

  it('runs the other keys: decimal, comma, operators, =, %, Delete, F9 and _', () => {
    type('1', ',', '5', '+', '2', '.', '5', '=');
    expect(display()).toBe('4');
    type('-', '1', '=');
    expect(display()).toBe('3');
    type('/', '4', '=');
    expect(display()).toBe('0.75');
    type('F9');
    expect(display()).toBe('-0.75');
    type('_');
    expect(display()).toBe('0.75');

    keydown('Escape');
    type('2', '0', '0', '+', '1', '0', '%');
    expect(display()).toBe('20');
    keydown('Delete');
    expect(display()).toBe('0');
    type('5', 'Enter');
    expect(display()).toBe('205');
  });

  it('treats repeated Enter as repeated equals', () => {
    type('2', '+', '3', 'Enter');
    keydown('Enter', { repeat: true });
    expect(display()).toBe('8');
  });

  it('prevents the default action of mapped keys, such as / (quick-find)', () => {
    const slash = keydown('/');
    expect(slash.defaultPrevented).toBe(true);
    expect(calculator.getState().pendingOperator).toBe('divide');

    for (const key of Object.keys(KEY_BINDINGS)) {
      expect(keydown(key).defaultPrevented, key).toBe(true);
    }
  });

  it('leaves unmapped keys alone', () => {
    for (const key of ['a', 'Tab', ' ', 'ArrowDown', 'F5', 'Shift']) {
      expect(keydown(key).defaultPrevented, key).toBe(false);
    }
    expect(display()).toBe('0');
  });

  it.each<[string, KeyboardEventInit]>([
    ['c', { ctrlKey: true }],
    ['r', { metaKey: true }],
    ['1', { ctrlKey: true }],
    ['/', { ctrlKey: true }],
    ['+', { ctrlKey: true }],
    ['-', { metaKey: true }],
    ['0', { metaKey: true }],
    ['Enter', { altKey: true }],
    ['Backspace', { altKey: true }],
    ['F9', { ctrlKey: true, altKey: true }],
  ])('does not intercept %s with %o', (key, modifiers) => {
    type('4');
    const event = keydown(key, modifiers);
    expect(event.defaultPrevented).toBe(false);
    expect(display()).toBe('4');
    expect(calculator.getState().pendingOperator).toBeNull();
  });

  it('accepts keys typed with Shift, such as + * % and _', () => {
    type('6');
    expect(keydown('*', { shiftKey: true }).defaultPrevented).toBe(true);
    type('7');
    keydown('=');
    expect(display()).toBe('42');
  });

  it('ignores keys during IME composition', () => {
    const event = keydown('1', { isComposing: true });
    expect(event.defaultPrevented).toBe(false);
    expect(display()).toBe('0');
  });

  it('ignores keys typed into text fields and contenteditable regions', () => {
    const field = document.querySelector<HTMLInputElement>('#field') as HTMLInputElement;
    field.focus();
    for (const key of ['1', '/', 'Backspace', 'Enter', 'Escape']) {
      expect(keydown(key, {}, field).defaultPrevented, key).toBe(false);
    }

    const area = document.createElement('textarea');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const nonEditable = document.createElement('div');
    nonEditable.setAttribute('contenteditable', 'false');
    document.body.append(area, editable, nonEditable);

    expect(keydown('2', {}, area).defaultPrevented).toBe(false);
    expect(keydown('3', {}, editable).defaultPrevented).toBe(false);
    expect(display()).toBe('0');

    // contenteditable="false" is not an editable field, and dispatching on document works too.
    expect(keydown('4', {}, nonEditable).defaultPrevented).toBe(true);
    expect(keydown('2', {}, document).defaultPrevented).toBe(true);
    expect(display()).toBe('42');
  });

  describe('Enter on a focused button', () => {
    it('is left to the browser, so the focused digit is entered once', () => {
      type('1');
      const seven = button('digit-7');
      seven.focus();

      const event = keydown('Enter', {}, seven);
      expect(event.defaultPrevented).toBe(false);
      expect(display()).toBe('1');
      expect(button('equals').classList.contains(KEY_FLASH_CLASS)).toBe(false);

      // The browser turns Enter on a focused button into a click with detail 0.
      seven.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
      expect(display()).toBe('17');
      expect(document.activeElement).toBe(seven);
    });

    it('presses the focused key, not =', () => {
      type('2', '+', '3');
      const plus = button('add');
      plus.focus();
      keydown('Enter', {}, plus);
      expect(display()).toBe('3');
      expect(calculator.getState().pendingOperator).toBe('add');
    });

    it('is left alone on a focused link too', () => {
      const link = document.querySelector<HTMLAnchorElement>('#link') as HTMLAnchorElement;
      link.focus();
      expect(keydown('Enter', {}, link).defaultPrevented).toBe(false);
      expect(display()).toBe('0');
    });

    it('other keys still work while a button has focus', () => {
      button('digit-7').focus();
      const event = keydown('5', {}, button('digit-7'));
      expect(event.defaultPrevented).toBe(true);
      expect(display()).toBe('5');
    });

    it('a mouse click drops the focus, so a later Enter means =', () => {
      type('2', '+');
      const three = button('digit-3');
      three.focus();
      three.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
      expect(document.activeElement).not.toBe(three);

      keydown('Enter', {}, document.activeElement ?? document.body);
      expect(display()).toBe('5');
    });
  });

  describe('key-press highlight', () => {
    it('highlights the matching button briefly', () => {
      vi.useFakeTimers();
      keydown('7');
      expect(button('digit-7').classList.contains(KEY_FLASH_CLASS)).toBe(true);

      vi.advanceTimersByTime(KEY_FLASH_MS - 1);
      expect(button('digit-7').classList.contains(KEY_FLASH_CLASS)).toBe(true);
      vi.advanceTimersByTime(1);
      expect(button('digit-7').classList.contains(KEY_FLASH_CLASS)).toBe(false);
    });

    it.each([
      ['Enter', 'equals'],
      [',', 'decimal'],
      ['_', 'toggle-sign'],
      ['Escape', 'clear-all'],
      ['Delete', 'clear-entry'],
      ['*', 'multiply'],
    ])('%s highlights the %s button', (key, id) => {
      vi.useFakeTimers();
      keydown(key);
      const highlighted = [...mountPoint.querySelectorAll(`.${KEY_FLASH_CLASS}`)];
      expect(highlighted).toEqual([button(id)]);
    });

    it('restarts the highlight when the key is pressed again', () => {
      vi.useFakeTimers();
      keydown('8');
      vi.advanceTimersByTime(KEY_FLASH_MS - 10);
      keydown('8');
      vi.advanceTimersByTime(KEY_FLASH_MS - 10);
      expect(button('digit-8').classList.contains(KEY_FLASH_CLASS)).toBe(true);
      vi.advanceTimersByTime(10);
      expect(button('digit-8').classList.contains(KEY_FLASH_CLASS)).toBe(false);
    });

    it('highlights even when the key changes nothing', () => {
      vi.useFakeTimers();
      keydown('Backspace');
      expect(display()).toBe('0');
      expect(button('backspace').classList.contains(KEY_FLASH_CLASS)).toBe(true);
    });

    it('does not highlight anything for ignored keys', () => {
      keydown('1', { ctrlKey: true });
      keydown('q');
      expect(mountPoint.querySelectorAll(`.${KEY_FLASH_CLASS}`)).toHaveLength(0);
    });
  });
});
