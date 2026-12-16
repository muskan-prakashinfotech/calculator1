import type { Action, Digit, Operator } from '../engine/types';

/** Visual group of a key: each one gets its own colour in `style.css`. */
export type ButtonKind = 'digit' | 'operator' | 'function' | 'memory' | 'equals';

/** One key of the keypad. The keypad is built from `BUTTONS`, in this order. */
export interface ButtonDefinition {
  /** Stable identifier, written to the button's `data-key` attribute. Unique within `BUTTONS`. */
  readonly id: string;
  /** Text printed on the key. */
  readonly label: string;
  /** What pressing the key does. */
  readonly action: Action;
  /** Accessible name of the key, e.g. `divide` or `clear all`. */
  readonly ariaLabel: string;
  /** Classes of the `<button>`: `key` plus the modifier of its kind (`key--digit`, ...). */
  readonly className: string;
  /** Optional CSS `grid-area` for keys that do not take a single cell, such as the wide `=`. */
  readonly gridArea?: string;
}

/** The `operator` key for each operator: its id, label and accessible name. */
const OPERATOR_KEYS: Readonly<Record<Operator, { label: string; ariaLabel: string }>> = {
  divide: { label: '÷', ariaLabel: 'divide' },
  multiply: { label: '×', ariaLabel: 'multiply' },
  subtract: { label: '−', ariaLabel: 'subtract' },
  add: { label: '+', ariaLabel: 'add' },
};

function key(
  id: string,
  label: string,
  ariaLabel: string,
  kind: ButtonKind,
  action: Action,
  gridArea?: string,
): ButtonDefinition {
  const button = { id, label, ariaLabel, action, className: `key key--${kind}` };
  return gridArea === undefined ? button : { ...button, gridArea };
}

function digit(value: Digit): ButtonDefinition {
  return key(`digit-${value}`, value, value, 'digit', { type: 'digit', digit: value });
}

function operator(value: Operator): ButtonDefinition {
  const { label, ariaLabel } = OPERATOR_KEYS[value];
  return key(value, label, ariaLabel, 'operator', { type: 'operator', operator: value });
}

/**
 * The keypad, row by row, on a 4-column grid. The six rows of a classic pocket calculator come
 * first; `=` gets a full-width row of its own, so that `%` can sit in the bottom row next to `.`.
 *
 * ```
 * MC  MR  M−  M+
 * AC  CE  ⌫   ÷
 * 7   8   9   ×
 * 4   5   6   −
 * 1   2   3   +
 * ±   0   .   %
 * =============
 * ```
 */
export const BUTTONS: readonly ButtonDefinition[] = Object.freeze([
  key('memory-clear', 'MC', 'memory clear', 'memory', { type: 'memoryClear' }),
  key('memory-recall', 'MR', 'memory recall', 'memory', { type: 'memoryRecall' }),
  key('memory-subtract', 'M−', 'memory subtract', 'memory', { type: 'memorySubtract' }),
  key('memory-add', 'M+', 'memory add', 'memory', { type: 'memoryAdd' }),

  key('clear-all', 'AC', 'clear all', 'function', { type: 'clearAll' }),
  key('clear-entry', 'CE', 'clear entry', 'function', { type: 'clearEntry' }),
  key('backspace', '⌫', 'backspace', 'function', { type: 'backspace' }),
  operator('divide'),

  digit('7'),
  digit('8'),
  digit('9'),
  operator('multiply'),

  digit('4'),
  digit('5'),
  digit('6'),
  operator('subtract'),

  digit('1'),
  digit('2'),
  digit('3'),
  operator('add'),

  key('toggle-sign', '±', 'toggle sign', 'function', { type: 'toggleSign' }),
  digit('0'),
  key('decimal', '.', 'decimal point', 'digit', { type: 'decimal' }),
  key('percent', '%', 'percent', 'function', { type: 'percent' }),

  key('equals', '=', 'equals', 'equals', { type: 'equals' }, 'auto / 1 / auto / -1'),
]);

const BUTTONS_BY_ID: ReadonlyMap<string, ButtonDefinition> = new Map(
  BUTTONS.map((button) => [button.id, button]),
);

/** The button with the given `id` (a `data-key` value), or `undefined` if there is none. */
export function findButton(id: string | undefined | null): ButtonDefinition | undefined {
  return id == null ? undefined : BUTTONS_BY_ID.get(id);
}
