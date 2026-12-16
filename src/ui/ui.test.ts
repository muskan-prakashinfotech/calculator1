import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initialState, reduce } from '../engine/calculator';
import type { ActionType, CalculatorState } from '../engine/types';
import { BUTTONS, findButton } from './buttons';
import { mountCalculator, type MountedCalculator } from './mount';
import {
  ACTIVE_CLASS,
  activeOperator,
  createCalculatorView,
  DISPLAY_CHARS_PROPERTY,
  ERROR_CLASS,
  render,
} from './render';

let mountPoint: HTMLElement;
let calculator: MountedCalculator;

function display(): HTMLElement {
  const node = mountPoint.querySelector<HTMLElement>('.display');
  if (node === null) throw new Error('display not found');
  return node;
}

function memoryIndicator(): HTMLElement {
  const node = mountPoint.querySelector<HTMLElement>('.memory-indicator');
  if (node === null) throw new Error('memory indicator not found');
  return node;
}

/** The key with the given accessible name. */
function key(name: string): HTMLButtonElement {
  const matches = [...mountPoint.querySelectorAll<HTMLButtonElement>('button')].filter(
    (button) => button.getAttribute('aria-label') === name,
  );
  if (matches.length !== 1)
    throw new Error(`expected one key named "${name}", got ${matches.length}`);
  return matches[0];
}

/** Clicks the keys with the given accessible names, in order. */
function press(...names: string[]): void {
  for (const name of names) key(name).click();
}

function pressedOperators(): string[] {
  return [...mountPoint.querySelectorAll<HTMLButtonElement>('button[aria-pressed="true"]')].map(
    (button) => button.getAttribute('aria-label') ?? '',
  );
}

beforeEach(() => {
  document.body.innerHTML = '<div id="app"><p>stale</p></div>';
  mountPoint = document.querySelector<HTMLElement>('#app') as HTMLElement;
  calculator = mountCalculator(mountPoint);
});

afterEach(() => {
  calculator.destroy();
  document.body.innerHTML = '';
});

describe('calculator markup', () => {
  it('replaces the mount point content with the calculator', () => {
    expect(mountPoint.querySelector('p')).toBeNull();
    expect(mountPoint.children).toHaveLength(1);
    expect(mountPoint.firstElementChild).toBe(calculator.element);
  });

  it('shows every key of a pocket calculator', () => {
    const labels = [...mountPoint.querySelectorAll('button')].map((b) => b.textContent);
    const expected = [
      ...'0123456789'.split(''),
      '.',
      '+',
      '−',
      '×',
      '÷',
      '=',
      'AC',
      'CE',
      '⌫',
      '±',
      '%',
      'MC',
      'MR',
      'M+',
      'M−',
    ];
    expect([...labels].sort()).toEqual([...expected].sort());
  });

  it('makes every key a real <button type="button"> with an accessible name', () => {
    const keypad = mountPoint.querySelector('.keypad');
    const children = [...(keypad?.children ?? [])];
    expect(children).toHaveLength(BUTTONS.length);
    for (const child of children) {
      expect(child.tagName).toBe('BUTTON');
      expect(child.getAttribute('type')).toBe('button');
      expect(child.getAttribute('aria-label')?.trim()).not.toBe('');
    }
    const names = children.map((child) => child.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(['divide', 'clear all', 'equals', 'backspace']));
  });

  it('gives the keys distinct classes for digits, operators, functions, memory and equals', () => {
    expect(key('7').classList).toContain('key--digit');
    expect(key('decimal point').classList).toContain('key--digit');
    expect(key('divide').classList).toContain('key--operator');
    expect(key('clear all').classList).toContain('key--function');
    expect(key('percent').classList).toContain('key--function');
    expect(key('memory add').classList).toContain('key--memory');
    expect(key('equals').classList).toContain('key--equals');
  });

  it('makes the display a polite live region that starts at 0', () => {
    expect(display().getAttribute('role')).toBe('status');
    expect(display().getAttribute('aria-live')).toBe('polite');
    expect(display().getAttribute('aria-atomic')).toBe('true');
    expect(display().textContent).toBe('0');
  });

  it('places the wide = key with its grid area', () => {
    expect(key('equals').style.gridArea).not.toBe('');
  });
});

describe('clicking keys', () => {
  it('1 2 + 7 = shows 19', () => {
    press('1', '2', 'add', '7', 'equals');
    expect(display().textContent).toBe('19');
  });

  it('chains operations with immediate execution: 2 + 3 × 4 = shows 20', () => {
    press('2', 'add', '3', 'multiply', '4', 'equals');
    expect(display().textContent).toBe('20');
  });

  it('enters decimals and hides float noise: 0.1 + 0.2 = shows 0.3', () => {
    press('decimal point', '1', 'add', '0', 'decimal point', '2', 'equals');
    expect(display().textContent).toBe('0.3');
  });

  it('wires CE, backspace, ± and %', () => {
    press('1', '2', '3', 'backspace');
    expect(display().textContent).toBe('12');
    press('toggle sign');
    expect(display().textContent).toBe('-12');
    press('clear entry');
    expect(display().textContent).toBe('0');
    press('2', '0', '0', 'add', '1', '0', 'percent');
    expect(display().textContent).toBe('20');
    press('equals');
    expect(display().textContent).toBe('220');
  });

  it('AC clears the calculation', () => {
    press('9', 'multiply', '9', 'clear all');
    expect(display().textContent).toBe('0');
    expect(calculator.getState()).toBe(initialState);
  });

  it('shows Error on division by zero and marks the display', () => {
    press('5', 'divide', '0', 'equals');
    expect(display().textContent).toBe('Error');
    expect(display().classList).toContain(ERROR_CLASS);
    press('4');
    expect(display().textContent).toBe('4');
    expect(display().classList).not.toContain(ERROR_CLASS);
  });

  it('dispatches each key’s own action', () => {
    // From a state where every key has a visible effect, each click must give reduce(state, action).
    const start: CalculatorState = reduce(
      reduce(reduce(reduce(initialState, { type: 'digit', digit: '8' }), { type: 'memoryAdd' }), {
        type: 'operator',
        operator: 'add',
      }),
      { type: 'digit', digit: '5' },
    );
    for (const definition of BUTTONS) {
      calculator.destroy();
      calculator = mountCalculator(mountPoint, start);
      key(definition.ariaLabel).click();
      expect(calculator.getState(), definition.id).toEqual(reduce(start, definition.action));
    }
  });

  it('ignores clicks on the keypad outside the keys', () => {
    press('7');
    const before = calculator.getState();
    mountPoint.querySelector<HTMLElement>('.keypad')?.click();
    mountPoint.querySelector<HTMLElement>('.display')?.click();
    expect(calculator.getState()).toBe(before);
  });

  it('stops listening after destroy', () => {
    const button = key('7');
    calculator.destroy();
    button.click();
    expect(calculator.getState()).toBe(initialState);
    expect(mountPoint.children).toHaveLength(0);
  });

  it('dispatch() updates the state and the display', () => {
    calculator.dispatch({ type: 'digit', digit: '4' });
    calculator.dispatch({ type: 'digit', digit: '2' });
    expect(calculator.getState().display).toBe('42');
    expect(display().textContent).toBe('42');
  });
});

describe('memory indicator', () => {
  it('is hidden while the memory is empty', () => {
    expect(memoryIndicator().hidden).toBe(true);
  });

  it('is shown after M+ with a non-zero value and hidden again after MC', () => {
    press('5', 'memory add');
    expect(memoryIndicator().hidden).toBe(false);
    expect(memoryIndicator().textContent).toContain('M');
    press('clear all');
    expect(memoryIndicator().hidden).toBe(false);
    press('memory recall');
    expect(display().textContent).toBe('5');
    press('memory clear');
    expect(memoryIndicator().hidden).toBe(true);
  });

  it('stays hidden after M+ with zero, and hides when M− empties the memory', () => {
    press('memory add');
    expect(memoryIndicator().hidden).toBe(true);
    press('3', 'memory add');
    expect(memoryIndicator().hidden).toBe(false);
    press('memory subtract');
    expect(memoryIndicator().hidden).toBe(true);
  });
});

describe('pending operator highlight', () => {
  it('marks only the operator key, and none at first', () => {
    const operators = mountPoint.querySelectorAll('button[aria-pressed]');
    expect([...operators].map((b) => b.getAttribute('aria-label')).sort()).toEqual(
      ['add', 'divide', 'multiply', 'subtract'].sort(),
    );
    expect(pressedOperators()).toEqual([]);
  });

  it('is pressed until the next operand is typed', () => {
    press('1', 'add');
    expect(pressedOperators()).toEqual(['add']);
    expect(key('add').classList).toContain(ACTIVE_CLASS);
    expect(key('add').getAttribute('aria-pressed')).toBe('true');

    press('2');
    expect(pressedOperators()).toEqual([]);
    expect(key('add').classList).not.toContain(ACTIVE_CLASS);
    expect(key('add').getAttribute('aria-pressed')).toBe('false');
  });

  it('moves to the replacing operator', () => {
    press('1', 'add', 'multiply');
    expect(pressedOperators()).toEqual(['multiply']);
    expect(key('add').classList).not.toContain(ACTIVE_CLASS);
  });

  it('follows the chained operator and clears after =', () => {
    press('1', 'add', '2', 'subtract');
    expect(pressedOperators()).toEqual(['subtract']);
    press('3', 'equals');
    expect(pressedOperators()).toEqual([]);
  });

  it('clears when a computed operand (%, ±, MR) is entered', () => {
    press('2', '0', '0', 'add');
    press('percent');
    expect(pressedOperators()).toEqual([]);
    press('clear all', '5', 'multiply', 'toggle sign');
    expect(pressedOperators()).toEqual([]);
    press('clear all', '5', 'multiply', 'memory recall');
    expect(pressedOperators()).toEqual([]);
  });

  it('clears after AC and in the error state', () => {
    press('1', 'divide', 'clear all');
    expect(pressedOperators()).toEqual([]);
    press('1', 'divide', '0', 'divide');
    expect(display().textContent).toBe('Error');
    expect(pressedOperators()).toEqual([]);
  });
});

describe('display sizing', () => {
  it('exposes the character count so CSS can shrink long values', () => {
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('1');
    press('1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('12');
  });

  it('counts every character of a 15-character result', () => {
    calculator.destroy();
    calculator = mountCalculator(mountPoint, { ...initialState, display: '-1.23456789e+20' });
    expect(display().textContent).toBe('-1.23456789e+20');
    expect(display().style.getPropertyValue(DISPLAY_CHARS_PROPERTY)).toBe('15');
  });
});

describe('render', () => {
  it('throws a clear error for a root not built by createCalculatorView', () => {
    const root = document.createElement('div');
    expect(() => render(root, initialState)).toThrow(/\.display/);
  });

  it('does not rewrite an unchanged display, so it is not announced again', () => {
    const root = createCalculatorView(document);
    render(root, initialState);
    const textNode = root.querySelector('.display')?.firstChild;
    render(root, { ...initialState });
    expect(root.querySelector('.display')?.firstChild).toBe(textNode);
  });

  it('activeOperator() is null in the error state and with a computed operand', () => {
    const pending = reduce(reduce(initialState, { type: 'digit', digit: '5' }), {
      type: 'operator',
      operator: 'divide',
    });
    expect(activeOperator(pending)).toBe('divide');
    expect(activeOperator({ ...pending, operand: 2 })).toBeNull();
    expect(activeOperator({ ...pending, error: true })).toBeNull();
    expect(activeOperator({ ...pending, overwrite: false })).toBeNull();
  });
});

describe('button definitions', () => {
  it('have unique ids and can be found by id', () => {
    const ids = BUTTONS.map((button) => button.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const button of BUTTONS) expect(findButton(button.id)).toBe(button);
    expect(findButton('nope')).toBeUndefined();
    expect(findButton(undefined)).toBeUndefined();
    expect(findButton(null)).toBeUndefined();
  });

  it('cover every action of the engine', () => {
    const allTypes: ActionType[] = [
      'digit',
      'decimal',
      'operator',
      'equals',
      'clearAll',
      'clearEntry',
      'backspace',
      'percent',
      'toggleSign',
      'memoryClear',
      'memoryRecall',
      'memoryAdd',
      'memorySubtract',
    ];
    const used = new Set(BUTTONS.map((button) => button.action.type));
    expect([...used].sort()).toEqual([...allTypes].sort());
  });

  it('fill a 4-column grid: six full rows plus a full-width = row', () => {
    const singleCell = BUTTONS.filter((button) => button.gridArea === undefined);
    expect(singleCell).toHaveLength(24);
    expect(BUTTONS[BUTTONS.length - 1].id).toBe('equals');
    expect(BUTTONS.slice(0, 4).map((b) => b.label)).toEqual(['MC', 'MR', 'M−', 'M+']);
    expect(BUTTONS.slice(4, 8).map((b) => b.label)).toEqual(['AC', 'CE', '⌫', '÷']);
  });
});
