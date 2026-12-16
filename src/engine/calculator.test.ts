import { describe, expect, it } from 'vitest';
import {
  ERROR_DISPLAY,
  MAX_ENTRY_DIGITS,
  MAX_RESULT_MAGNITUDE,
  MEMORY_PRECISION,
  compute,
  hasMemory,
  initialState,
  reduce,
} from './calculator';
import type { Action, CalculatorState, Digit, Operator } from './types';

const operatorKeys: Record<string, Operator> = {
  '+': 'add',
  '-': 'subtract',
  '−': 'subtract',
  '*': 'multiply',
  '×': 'multiply',
  '/': 'divide',
  '÷': 'divide',
};

/** Maps one key of a sequence such as `1 2 + 7 =` to an action. */
function toAction(key: string): Action {
  if (/^[0-9]$/.test(key)) return { type: 'digit', digit: key as Digit };
  if (key === '.') return { type: 'decimal' };
  if (key === '=') return { type: 'equals' };
  if (key === 'AC') return { type: 'clearAll' };
  if (key === 'CE') return { type: 'clearEntry' };
  if (key === '⌫') return { type: 'backspace' };
  if (key === '±') return { type: 'toggleSign' };
  if (key === '%') return { type: 'percent' };
  if (key === 'MC') return { type: 'memoryClear' };
  if (key === 'MR') return { type: 'memoryRecall' };
  if (key === 'M+') return { type: 'memoryAdd' };
  if (key === 'M−' || key === 'M-') return { type: 'memorySubtract' };
  const operator = operatorKeys[key];
  if (operator) return { type: 'operator', operator };
  throw new Error(`Unknown key in test sequence: ${key}`);
}

/** Runs a space-separated key sequence from `start` and returns the final state. */
function press(sequence: string, start: CalculatorState = initialState): CalculatorState {
  return sequence
    .split(' ')
    .filter((key) => key !== '')
    .map(toAction)
    .reduce(reduce, start);
}

function display(sequence: string): string {
  return press(sequence).display;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe('initialState', () => {
  it('shows 0 with nothing pending, no error and an empty memory', () => {
    expect(initialState).toEqual({
      display: '0',
      accumulator: null,
      pendingOperator: null,
      operand: null,
      lastOperand: null,
      lastOperator: null,
      overwrite: true,
      error: false,
      memory: 0,
    });
    expect(hasMemory(initialState)).toBe(false);
  });

  it('is frozen', () => {
    expect(Object.isFrozen(initialState)).toBe(true);
  });
});

describe('digit entry', () => {
  it('builds the entry as a string', () => {
    expect(display('1 2 3')).toBe('123');
  });

  it('suppresses leading zeros (0 0 7 shows 7)', () => {
    expect(display('0 0 7')).toBe('7');
    expect(display('0 0 0')).toBe('0');
    expect(display('0 5')).toBe('5');
  });

  it('keeps zeros after a non-zero digit', () => {
    expect(display('1 0 0')).toBe('100');
  });

  it(`accepts at most ${MAX_ENTRY_DIGITS} digits`, () => {
    expect(MAX_ENTRY_DIGITS).toBe(12);
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 3 4')).toBe('123456789012');
    expect(display('1 . 2 3 4 5 6 7 8 9 0 1 2 3')).toBe('1.23456789012');
  });

  it('typing 13 digits shows only the first 12', () => {
    expect(display('9 8 7 6 5 4 3 2 1 0 9 8 7')).toBe('987654321098');
  });

  it('returns the same state for a digit beyond the limit', () => {
    const full = press('1 2 3 4 5 6 7 8 9 0 1 2');
    expect(reduce(full, { type: 'digit', digit: '3' })).toBe(full);
  });

  it('does not count the decimal point towards the limit', () => {
    expect(display('1 2 3 4 5 6 . 7 8 9 0 1 2 3')).toBe('123456.789012');
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 .')).toBe('123456789012.');
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 . 3')).toBe('123456789012.');
  });

  it('does not count suppressed leading zeros towards the limit', () => {
    expect(display('0 0 0 1 2 3 4 5 6 7 8 9 0 1 2 3')).toBe('123456789012');
  });

  it('counts the leading zero of a fraction as a digit', () => {
    expect(display('. 0 0 0 0 0 0 0 0 0 0 1 2')).toBe('0.00000000001');
  });

  it('applies the limit to the right operand as well', () => {
    expect(display('5 + 1 2 3 4 5 6 7 8 9 0 1 2 3')).toBe('123456789012');
    expect(display('5 + 1 2 3 4 5 6 7 8 9 0 1 2 3 =')).toBe('123456789017');
  });

  it('ignores a digit that is not 0-9 at run time', () => {
    const state = press('4');
    const bogus = { type: 'digit', digit: 'x' } as unknown as Action;
    expect(reduce(state, bogus)).toBe(state);
  });
});

describe('decimal point', () => {
  it('starts a fresh entry with 0. (. 5 shows 0.5)', () => {
    expect(display('.')).toBe('0.');
    expect(display('. 5')).toBe('0.5');
  });

  it('appends to an existing entry', () => {
    expect(display('3 .')).toBe('3.');
    expect(display('3 . 1 4')).toBe('3.14');
  });

  it('ignores a second decimal point', () => {
    expect(display('. 5 .')).toBe('0.5');
    expect(display('1 . 2 . 3')).toBe('1.23');
    const state = press('1 .');
    expect(reduce(state, { type: 'decimal' })).toBe(state);
  });

  it('keeps trailing zeros while typing', () => {
    expect(display('1 . 5 0 0')).toBe('1.500');
    expect(display('0 . 0 0')).toBe('0.00');
  });

  it('starts the right operand with 0. after an operator', () => {
    expect(display('7 + .')).toBe('0.');
    expect(display('7 + . 5 =')).toBe('7.5');
  });
});

describe('basic operations', () => {
  it('adds (1 2 + 7 = shows 19)', () => {
    expect(display('1 2 + 7 =')).toBe('19');
  });

  it('subtracts', () => {
    expect(display('9 - 1 2 =')).toBe('-3');
  });

  it('multiplies', () => {
    expect(display('6 × 7 =')).toBe('42');
  });

  it('divides', () => {
    expect(display('7 ÷ 2 =')).toBe('3.5');
  });

  it('works with decimal operands', () => {
    expect(display('1 . 5 × 4 =')).toBe('6');
  });

  it('keeps the left operand on the display after an operator', () => {
    const state = press('1 2 +');
    expect(state.display).toBe('12');
    expect(state.accumulator).toBe(12);
    expect(state.pendingOperator).toBe('add');
  });

  it('shows the right operand as it is typed', () => {
    expect(display('1 2 + 7')).toBe('7');
    expect(display('1 2 + 7 5')).toBe('75');
  });
});

describe('immediate execution', () => {
  it('2 + 3 × shows 5 and waits for the next operand', () => {
    const state = press('2 + 3 ×');
    expect(state.display).toBe('5');
    expect(state.accumulator).toBe(5);
    expect(state.pendingOperator).toBe('multiply');
    expect(state.overwrite).toBe(true);
  });

  it('2 + 3 × 4 = shows 20', () => {
    expect(display('2 + 3 × 4 =')).toBe('20');
  });

  it('chains several operations left to right', () => {
    expect(display('1 0 - 4 ÷ 3 × 5 + 1 =')).toBe('11');
  });
});

describe('operator replacement', () => {
  it('5 + − 2 = shows 3', () => {
    expect(display('5 + − 2 =')).toBe('3');
  });

  it('replaces the operator queued after a chained result', () => {
    const state = press('2 + 3 × +');
    expect(state.display).toBe('5');
    expect(state.pendingOperator).toBe('add');
    expect(display('2 + 3 × + 1 =')).toBe('6');
  });

  it('does not compute anything while replacing', () => {
    const state = press('5 + × ÷ −');
    expect(state.display).toBe('5');
    expect(state.accumulator).toBe(5);
    expect(state.pendingOperator).toBe('subtract');
  });

  it('returns the same state when the same operator is pressed again', () => {
    const state = press('5 +');
    expect(reduce(state, { type: 'operator', operator: 'add' })).toBe(state);
  });
});

describe('equals', () => {
  it('uses the displayed value as the right operand when none was typed (5 + = shows 10)', () => {
    expect(display('5 + =')).toBe('10');
  });

  it('a digit after = starts a new calculation', () => {
    const state = press('2 + 3 = 7');
    expect(state.display).toBe('7');
    expect(state.accumulator).toBeNull();
    expect(state.pendingOperator).toBeNull();
    expect(state.lastOperator).toBeNull();
    expect(display('2 + 3 = 7 =')).toBe('7');
    expect(display('2 + 3 = 7 × 2 =')).toBe('14');
  });

  it('a decimal point after = starts a new calculation', () => {
    expect(display('2 + 3 = .')).toBe('0.');
    expect(display('2 + 3 = . 5 + 1 =')).toBe('1.5');
  });

  it('an operator after = continues from the result', () => {
    const state = press('2 + 3 = +');
    expect(state.display).toBe('5');
    expect(state.accumulator).toBe(5);
    expect(state.pendingOperator).toBe('add');
    expect(display('2 + 3 = + 4 =')).toBe('9');
    expect(display('2 + 3 = × 1 0 =')).toBe('50');
  });

  it('continues from the exact result, not its display text', () => {
    const third = press('1 ÷ 3 =');
    expect(third.accumulator).toBe(1 / 3);
    expect(press('× 3 =', third).accumulator).toBe(1);
  });

  it('repeats the last operation when pressed again', () => {
    expect(display('2 + 3 = =')).toBe('8');
    expect(display('2 + 3 = = =')).toBe('11');
    expect(display('1 0 - 2 = =')).toBe('6');
  });

  it('with nothing pending, settles the entry and keeps it on the display', () => {
    expect(display('=')).toBe('0');
    expect(display('4 2 =')).toBe('42');
    expect(display('5 . =')).toBe('5');
  });

  it('with nothing pending, the next digit starts a new entry', () => {
    expect(display('4 2 = 7')).toBe('7');
  });

  it('records the last operation for repeat', () => {
    const state = press('6 × 7 =');
    expect(state).toMatchObject({
      display: '42',
      accumulator: 42,
      pendingOperator: null,
      lastOperator: 'multiply',
      lastOperand: 7,
      overwrite: true,
      error: false,
    });
  });
});

describe('error state', () => {
  it('8 ÷ 0 = shows Error', () => {
    const state = press('8 ÷ 0 =');
    expect(state.display).toBe(ERROR_DISPLAY);
    expect(state.display).toBe('Error');
    expect(state.error).toBe(true);
  });

  it('enters the error state when a chained operator divides by zero', () => {
    const state = press('8 ÷ 0 +');
    expect(state.display).toBe('Error');
    expect(state.error).toBe(true);
  });

  it('enters the error state on 0 ÷ 0', () => {
    expect(display('0 ÷ 0 =')).toBe('Error');
  });

  it('enters the error state when a result overflows to infinity', () => {
    const big = press('9 9 9 9 9 9 9 9 9 9 9 9 ×');
    let state = big;
    for (let i = 0; i < 30; i += 1) state = press('=', state);
    expect(state.error).toBe(true);
    expect(state.display).toBe('Error');
  });

  it('ignores operators, equals and the decimal point', () => {
    const errored = press('8 ÷ 0 =');
    for (const action of [
      { type: 'operator', operator: 'add' },
      { type: 'operator', operator: 'subtract' },
      { type: 'operator', operator: 'multiply' },
      { type: 'operator', operator: 'divide' },
      { type: 'equals' },
      { type: 'decimal' },
    ] satisfies Action[]) {
      const next = reduce(errored, action);
      expect(next).toBe(errored);
      expect(next.display).toBe('Error');
    }
  });

  it('a digit leaves the error state and starts a new calculation', () => {
    const state = press('8 ÷ 0 = 4');
    expect(state).toEqual({ ...initialState, display: '4', overwrite: false });
    expect(display('8 ÷ 0 = 4 + 1 =')).toBe('5');
  });

  it('clearAll leaves the error state', () => {
    expect(press('8 ÷ 0 = AC')).toEqual(initialState);
  });

  it('dividing by a non-zero value works', () => {
    expect(display('0 ÷ 5 =')).toBe('0');
  });
});

describe('clearAll', () => {
  it('resets an entry in progress', () => {
    expect(press('1 2 3 AC')).toEqual(initialState);
  });

  it('drops a pending operation', () => {
    expect(press('1 2 + 3 AC')).toEqual(initialState);
    expect(display('1 2 + 3 AC 4 =')).toBe('4');
  });

  it('drops the repeat-equals memory', () => {
    expect(display('2 + 3 = AC 1 =')).toBe('1');
  });
});

describe('clearEntry (CE)', () => {
  it('1 0 0 + 5 CE 7 = shows 107', () => {
    const cleared = press('1 0 0 + 5 CE');
    expect(cleared).toMatchObject({
      display: '0',
      accumulator: 100,
      pendingOperator: 'add',
      overwrite: false,
    });
    expect(display('1 0 0 + 5 CE 7 =')).toBe('107');
  });

  it('resets an entry with nothing pending', () => {
    expect(display('1 2 3 CE')).toBe('0');
    expect(display('1 2 3 CE 4 5')).toBe('45');
    expect(display('1 2 3 CE 4 + 1 =')).toBe('5');
  });

  it('clears a decimal or negative entry', () => {
    expect(display('1 . 5 CE')).toBe('0');
    expect(display('1 . 5 CE . 2')).toBe('0.2');
    expect(display('7 ± CE 3')).toBe('3');
  });

  it('right after an operator, makes the right operand 0', () => {
    const state = press('1 0 0 + CE');
    expect(state).toMatchObject({ display: '0', accumulator: 100, pendingOperator: 'add' });
    expect(display('1 0 0 + CE =')).toBe('100');
    expect(display('1 0 0 × CE =')).toBe('0');
    expect(display('1 0 0 + CE 2 =')).toBe('102');
  });

  it('keeps the operation of a chained result pending', () => {
    expect(display('2 + 3 × 9 CE 4 =')).toBe('20');
  });

  it('replaces a computed operand with 0', () => {
    const state = press('2 0 0 + 1 0 % CE');
    expect(state).toMatchObject({ display: '0', operand: null, pendingOperator: 'add' });
    expect(display('2 0 0 + 1 0 % CE 5 =')).toBe('205');
  });

  it('after =, clears the result and starts a new calculation', () => {
    const state = press('2 + 3 = CE');
    expect(state).toMatchObject({
      display: '0',
      accumulator: null,
      pendingOperator: null,
      lastOperator: null,
      lastOperand: null,
    });
    expect(display('2 + 3 = CE =')).toBe('0');
    expect(display('2 + 3 = CE 4 × 2 =')).toBe('8');
    expect(display('1 2 + 5 CE . 5 =')).toBe('12.5');
    expect(display('1 2 3 CE ⌫')).toBe('0');
  });

  it('returns the same state when the entry is already a typed 0', () => {
    const state = press('5 + 3 CE');
    expect(reduce(state, { type: 'clearEntry' })).toBe(state);
  });

  it('is ignored in the error state', () => {
    const errored = press('8 ÷ 0 =');
    expect(reduce(errored, { type: 'clearEntry' })).toBe(errored);
    expect(display('8 ÷ 0 = CE')).toBe('Error');
  });
});

describe('backspace', () => {
  it('1 2 3 ⌫ shows 12', () => {
    expect(display('1 2 3 ⌫')).toBe('12');
    expect(display('1 2 3 ⌫ ⌫')).toBe('1');
  });

  it('ends at 0 on a single digit', () => {
    expect(display('5 ⌫')).toBe('0');
    expect(display('5 ⌫ ⌫ ⌫')).toBe('0');
    expect(display('5 ⌫ 7')).toBe('7');
  });

  it('removes the decimal point and fraction digits', () => {
    expect(display('3 . 1 4 ⌫')).toBe('3.1');
    expect(display('3 . 1 4 ⌫ ⌫')).toBe('3.');
    expect(display('3 . 1 4 ⌫ ⌫ ⌫')).toBe('3');
    expect(display('3 . ⌫ . 5')).toBe('3.5');
    expect(display('. ⌫')).toBe('0');
    expect(display('1 . 5 0 0 ⌫')).toBe('1.50');
  });

  it('keeps the sign of a negative entry, and collapses a lone sign to 0', () => {
    expect(display('1 2 ± ⌫')).toBe('-1');
    expect(display('1 2 ± ⌫ ⌫')).toBe('0');
    expect(display('. 5 ± ⌫')).toBe('-0.');
    expect(display('. 5 ± ⌫ 7')).toBe('-0.7');
    expect(display('. 5 ± ⌫ ⌫')).toBe('0');
  });

  it('edits the right operand and keeps the pending operation', () => {
    expect(display('1 0 + 2 5 ⌫')).toBe('2');
    expect(display('1 0 + 2 5 ⌫ =')).toBe('12');
    expect(display('1 0 + 2 ⌫ =')).toBe('10');
  });

  it('frees a digit slot at the entry limit', () => {
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 ⌫ 9')).toBe('123456789019');
  });

  it('does nothing when the display holds a computed result', () => {
    for (const sequence of [
      '1 2 + 3 =',
      '1 2 +',
      '2 + 3 ×',
      '4 2 =',
      '2 0 0 + 1 0 %',
      '5 %',
      '5 + ±',
      '2 + 3 = ±',
    ]) {
      const state = press(sequence);
      expect(reduce(state, { type: 'backspace' }), sequence).toBe(state);
    }
    expect(display('1 2 + 3 = ⌫')).toBe('15');
  });

  it('returns the same state on the initial 0 and on a typed 0', () => {
    expect(reduce(initialState, { type: 'backspace' })).toBe(initialState);
    const zero = press('5 ⌫');
    expect(reduce(zero, { type: 'backspace' })).toBe(zero);
  });

  it('is ignored in the error state', () => {
    const errored = press('8 ÷ 0 =');
    expect(reduce(errored, { type: 'backspace' })).toBe(errored);
  });
});

describe('toggleSign (±)', () => {
  it('5 ± shows -5, and ± again shows 5', () => {
    expect(display('5 ±')).toBe('-5');
    expect(display('5 ± ±')).toBe('5');
  });

  it('keeps typing on a negated entry', () => {
    expect(display('5 ± 3')).toBe('-53');
    expect(display('5 ± . 2')).toBe('-5.2');
    expect(display('5 . ±')).toBe('-5.');
    expect(display('1 . 5 0 ±')).toBe('-1.50');
    // The minus sign does not count towards the 12-digit entry limit.
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 ±')).toBe('-123456789012');
    expect(display('5 ± 1 2 3 4 5 6 7 8 9 0 1 2')).toBe('-512345678901');
  });

  it('negates the right operand', () => {
    expect(display('1 0 + 3 ± =')).toBe('7');
    expect(display('1 0 × 3 ± =')).toBe('-30');
  });

  it('negates a result after =', () => {
    const state = press('2 + 3 = ±');
    expect(state).toMatchObject({ display: '-5', accumulator: -5, overwrite: true });
    expect(display('2 + 3 = ± + 1 =')).toBe('-4');
    expect(display('2 + 3 = ± ±')).toBe('5');
  });

  it('negates the exact result, not its display text', () => {
    expect(press('1 ÷ 3 = ±').accumulator).toBe(-1 / 3);
    expect(display('1 ÷ 3 = ± × 3 =')).toBe('-1');
  });

  it('keeps the repeat-equals operation after negating a result', () => {
    expect(display('2 + 3 = ± =')).toBe('-2');
  });

  it('right after an operator, makes the negated display value the right operand', () => {
    const state = press('5 + ±');
    expect(state).toMatchObject({
      display: '-5',
      accumulator: 5,
      pendingOperator: 'add',
      operand: -5,
      overwrite: true,
    });
    expect(display('5 + ± =')).toBe('0');
    expect(display('5 × ± =')).toBe('-25');
    expect(display('5 + ± ±')).toBe('5');
    expect(display('5 + ± ± =')).toBe('10');
  });

  it('a digit after a negated operand starts a new entry', () => {
    expect(display('5 + ± 2')).toBe('2');
    expect(display('5 + ± 2 =')).toBe('7');
  });

  it('an operator after a negated operand resolves the pending operation', () => {
    const state = press('5 + ± ×');
    expect(state).toMatchObject({ display: '0', accumulator: 0, pendingOperator: 'multiply' });
  });

  it('negates a settled entry and a percent value', () => {
    expect(display('4 2 = ±')).toBe('-42');
    expect(display('5 0 % ±')).toBe('-0.5');
  });

  it('does nothing on 0', () => {
    expect(reduce(initialState, { type: 'toggleSign' })).toBe(initialState);
    for (const sequence of ['0', '0 . 0', '5 CE', '2 − 2 =', '5 + 3 CE']) {
      const state = press(sequence);
      expect(reduce(state, { type: 'toggleSign' }), sequence).toBe(state);
    }
    expect(display('0 ±')).toBe('0');
    expect(display('0 . ±')).toBe('0.');
    expect(display('2 − 2 = ±')).toBe('0');
  });

  it('removes a sign left on a zero entry by backspace', () => {
    expect(display('. 5 ± ⌫ ±')).toBe('0.');
  });

  it('is ignored in the error state', () => {
    const errored = press('8 ÷ 0 =');
    expect(reduce(errored, { type: 'toggleSign' })).toBe(errored);
  });
});

describe('percent', () => {
  it('2 0 0 + 1 0 % = shows 220', () => {
    const state = press('2 0 0 + 1 0 %');
    expect(state).toMatchObject({
      display: '20',
      accumulator: 200,
      pendingOperator: 'add',
      operand: 20,
      overwrite: true,
    });
    expect(display('2 0 0 + 1 0 % =')).toBe('220');
  });

  it('with a pending −, b becomes a·b/100', () => {
    expect(display('2 0 0 − 1 0 %')).toBe('20');
    expect(display('2 0 0 − 1 0 % =')).toBe('180');
  });

  it('5 0 × 1 0 % = shows 5', () => {
    expect(display('5 0 × 1 0 %')).toBe('0.1');
    expect(display('5 0 × 1 0 % =')).toBe('5');
  });

  it('with a pending ÷, b becomes b/100', () => {
    expect(display('5 0 ÷ 2 5 % =')).toBe('200');
  });

  it('with nothing pending, x becomes x/100', () => {
    const state = press('5 0 %');
    expect(state).toMatchObject({
      display: '0.5',
      accumulator: 0.5,
      pendingOperator: null,
      operand: null,
      overwrite: true,
    });
    expect(display('5 0 % %')).toBe('0.005');
    expect(display('5 0 % + 1 =')).toBe('1.5');
    expect(display('5 0 % 7')).toBe('7');
  });

  it('applies to a result after =', () => {
    expect(display('2 0 0 + 1 0 0 = %')).toBe('3');
  });

  it('formats the value through formatNumber', () => {
    expect(display('1 %')).toBe('0.01');
    expect(display('3 3 . 3 %')).toBe('0.333');
    expect(display('1 0 + 3 3 . 3 %')).toBe('3.33');
    expect(display('0 . 0 0 0 0 0 0 0 1 %')).toBe('1e-10');
  });

  it('uses the display value as b when no right operand was typed', () => {
    expect(display('2 0 0 + %')).toBe('400');
    expect(display('2 0 0 + % =')).toBe('600');
    expect(display('5 0 × % =')).toBe('25');
  });

  it('a digit after a percent operand starts a new entry', () => {
    expect(display('2 0 0 + 1 0 % 5')).toBe('5');
    expect(display('2 0 0 + 1 0 % 5 =')).toBe('205');
  });

  it('an operator after a percent operand resolves the pending operation', () => {
    const state = press('2 0 0 + 1 0 % ×');
    expect(state).toMatchObject({
      display: '220',
      accumulator: 220,
      pendingOperator: 'multiply',
      operand: null,
    });
    expect(display('2 0 0 + 1 0 % × 2 =')).toBe('440');
  });

  it('repeated = reuses the percent operand', () => {
    expect(display('2 0 0 + 1 0 % = =')).toBe('240');
    expect(display('5 0 × 1 0 % = =')).toBe('0.5');
  });

  it('recomputes when pressed repeatedly and composes with ± or division by zero', () => {
    expect(display('2 0 0 + 1 0 % %')).toBe('40');
    expect(display('2 0 0 + 1 0 % % =')).toBe('240');
    expect(display('2 0 0 + 1 0 % ± =')).toBe('180');
    expect(display('5 0 ÷ 0 % =')).toBe('Error');
  });

  it('keeps the exact operand behind the display', () => {
    const state = press('2 ÷ 3 = %');
    expect(state.display).toBe('0.00666666666667');
    expect(state.accumulator).toBe(2 / 3 / 100);
  });

  it('enters the error state when the result exceeds the limit', () => {
    const state = press('9 9 9 9 9 9 9 9 9 9 9 9 × 1 0 0 0 = + 1 0 0 0 0 0 %');
    expect(state.error).toBe(true);
    expect(state.display).toBe('Error');
  });

  it('is ignored in the error state', () => {
    const errored = press('8 ÷ 0 =');
    expect(reduce(errored, { type: 'percent' })).toBe(errored);
  });
});

describe('repeated equals', () => {
  it('2 + 3 = = = shows 11', () => {
    expect(display('2 + 3 = = =')).toBe('11');
  });

  it('repeats each operator with the last operand', () => {
    expect(display('2 0 − 3 = = =')).toBe('11');
    expect(display('2 × 3 = = =')).toBe('54');
    expect(display('8 1 ÷ 3 = = =')).toBe('3');
  });

  it('uses the right operand of a chained calculation', () => {
    expect(display('2 + 3 × 4 = =')).toBe('80');
  });

  it('repeats when = had no explicit right operand (5 + = =)', () => {
    expect(display('5 + =')).toBe('10');
    expect(display('5 + = =')).toBe('15');
  });

  it('formats every repeated result', () => {
    expect(display('. 1 + . 1 = =')).toBe('0.3');
    expect(display('1 ÷ 3 = =')).toBe('0.111111111111');
  });

  it('applies the last operation to a new value on the display', () => {
    expect(display('2 + 3 = ± =')).toBe('-2');
    expect(display('2 + 3 = % =')).toBe('3.05');
  });

  it('does nothing once the first = has divided by zero', () => {
    expect(display('5 ÷ 0 = =')).toBe('Error');
  });

  it('has nothing to repeat after leaving the error state with a digit', () => {
    expect(display('5 ÷ 0 = 6 =')).toBe('6');
    expect(display('5 ÷ 0 = 6 ÷ 2 = =')).toBe('1.5');
  });
});

describe('error state with the editing keys', () => {
  it('CE, backspace, ± and % leave Error displayed', () => {
    const errored = press('8 ÷ 0 =');
    for (const key of ['CE', '⌫', '±', '%']) {
      const next = press(key, errored);
      expect(next, key).toBe(errored);
      expect(next.display).toBe('Error');
      expect(next.error).toBe(true);
    }
    expect(display('8 ÷ 0 = CE ⌫ ± % CE')).toBe('Error');
  });

  it('a digit or AC still leaves the error state afterwards', () => {
    expect(display('8 ÷ 0 = CE ⌫ ± % 4')).toBe('4');
    expect(press('8 ÷ 0 = CE ⌫ ± % AC')).toEqual(initialState);
  });
});

describe('memory', () => {
  it('5 M+ 3 M+ AC MR displays 8', () => {
    const state = press('5 M+ 3 M+ AC MR');
    expect(state.display).toBe('8');
    expect(state.memory).toBe(8);
  });

  it('1 0 M+ 4 M− MR displays 6', () => {
    const state = press('1 0 M+ 4 M− MR');
    expect(state.display).toBe('6');
    expect(state.memory).toBe(6);
  });

  it('MC MR displays 0, and hasMemory is false after MC', () => {
    const stored = press('7 M+');
    expect(hasMemory(stored)).toBe(true);
    const cleared = press('MC', stored);
    expect(cleared.memory).toBe(0);
    expect(hasMemory(cleared)).toBe(false);
    expect(press('MR', cleared).display).toBe('0');
    expect(display('MC MR')).toBe('0');
  });

  describe('memoryClear (MC)', () => {
    it('leaves the display and the calculation alone', () => {
      const before = press('7 M+ 2 + 3');
      const after = press('MC', before);
      expect(after).toEqual({ ...before, memory: 0 });
      expect(display('7 M+ 2 + 3 MC =')).toBe('5');
    });

    it('returns the same state when the memory is already empty', () => {
      const state = press('1 2 + 3');
      expect(reduce(state, { type: 'memoryClear' })).toBe(state);
    });

    it('keeps an entry in progress intact when clearing memory mid-typing', () => {
      const state = press('5 M+ 1 2 MC 3');
      expect(state.display).toBe('123');
      expect(state.memory).toBe(0);
      expect(hasMemory(state)).toBe(false);
    });
  });

  describe('memoryRecall (MR)', () => {
    it('shows the memory and the next digit starts a new number', () => {
      const recalled = press('4 2 M+ 1 2 MR');
      expect(recalled.display).toBe('42');
      expect(recalled.overwrite).toBe(true);
      expect(display('4 2 M+ 1 2 MR 3')).toBe('3');
      expect(display('4 2 M+ 1 2 MR . 5')).toBe('0.5');
    });

    it('shows 0 for an empty memory', () => {
      expect(display('1 2 MR')).toBe('0');
    });

    it('becomes the right operand while an operator is pending', () => {
      const state = press('5 M+ AC 2 + MR');
      expect(state.display).toBe('5');
      expect(state.operand).toBe(5);
      expect(display('5 M+ AC 2 + MR =')).toBe('7');
      // The recalled value counts as an entry, so the next operator resolves the operation.
      expect(display('5 M+ AC 2 + MR ×')).toBe('7');
      expect(display('5 M+ AC 2 + 9 MR =')).toBe('7');
    });

    it('is the value the next operator continues from when nothing is pending', () => {
      expect(display('5 M+ AC MR × 2 =')).toBe('10');
      expect(display('5 M+ 1 + 2 = MR × 3 =')).toBe('15');
    });

    it('shows the memory formatted but keeps its precision', () => {
      expect(display('1 ÷ 3 = M+ AC MR')).toBe('0.333333333333');
      expect(display('1 ÷ 3 = M+ AC MR × 3 =')).toBe('1');
    });

    it('shows a negative memory', () => {
      expect(display('4 M− MR')).toBe('-4');
    });

    it('formats very large and very small memory values in exponent notation', () => {
      expect(display('1 0 0 0 0 0 0 0 0 0 0 0 × 1 0 = M+ AC MR')).toBe('1e+12');
      expect(display('. 0 0 0 0 0 1 ÷ 1 0 0 0 0 = M+ AC MR')).toBe('1e-10');
    });

    it('composes with editing and percent keys without mutating memory', () => {
      expect(display('5 M+ AC MR ⌫')).toBe('5');
      expect(display('5 M+ AC MR CE')).toBe('0');
      expect(display('5 M+ AC MR CE MR')).toBe('5');
      expect(display('5 M+ AC MR ±')).toBe('-5');
      expect(display('5 M+ AC MR ± MR')).toBe('5');
      expect(display('1 0 M+ AC 2 0 0 + MR % =')).toBe('220');
    });

    it('can feed a recalled value into repeated equals', () => {
      expect(display('1 0 M+ 2 + 3 = MR =')).toBe('13');
      expect(display('1 0 M+ 2 + 3 = MR 4 =')).toBe('4');
    });
  });

  describe('memoryAdd (M+) and memorySubtract (M−)', () => {
    it('add the typed entry to memory or subtract it', () => {
      expect(press('5 M+').memory).toBe(5);
      expect(press('5 M+ 2 M+').memory).toBe(7);
      expect(press('5 M−').memory).toBe(-5);
      expect(press('5 M+ 2 M−').memory).toBe(3);
      expect(press('7 ± M+').memory).toBe(-7);
      expect(press('5 M+ 3 ± M− MR').display).toBe('8');
      expect(press('1 . 5 M+ 1 . 5 M+').memory).toBe(3);
    });

    it('add a computed result', () => {
      const state = press('2 + 3 = M+');
      expect(state.memory).toBe(5);
      expect(state.display).toBe('5');
      expect(press('2 + 3 = M+ M+').memory).toBe(10);
      expect(display('2 + 3 = M+ =')).toBe('8');
      expect(display('2 + 3 = 4 M+ =')).toBe('4');
    });

    it('finish the entry, so the next digit starts a new number', () => {
      const state = press('5 . M+');
      expect(state.display).toBe('5');
      expect(state.overwrite).toBe(true);
      expect(display('1 2 M+ 3')).toBe('3');
      expect(display('1 2 M− 3')).toBe('3');
      expect(display('1 2 M+ 3 =')).toBe('3');
      // The settled entry is still the value an operator continues from.
      expect(display('1 2 M+ + 3 =')).toBe('15');
    });

    it('keep the pending operation, with the typed entry as its right operand', () => {
      const state = press('2 + 3 M+');
      expect(state.memory).toBe(3);
      expect(state.display).toBe('3');
      expect(state.pendingOperator).toBe('add');
      expect(display('2 + 3 M+ =')).toBe('5');
      expect(display('2 + 3 M+ 4 =')).toBe('6');
      expect(display('2 + 3 M+ ×')).toBe('5');
    });

    it('right after an operator, use the displayed value and keep operator replacement', () => {
      const state = press('2 + M+');
      expect(state.memory).toBe(2);
      expect(state.operand).toBeNull();
      expect(display('2 + M+ × 3 =')).toBe('6');
    });

    it('add a computed operand', () => {
      expect(press('2 0 0 + 1 0 % M+').memory).toBe(20);
      expect(display('2 0 0 + 1 0 % M+ =')).toBe('220');
    });

    it('add nothing on 0, leaving the memory empty', () => {
      const state = press('M+ 0 M−');
      expect(state.memory).toBe(0);
      expect(hasMemory(state)).toBe(false);
    });

    it('drop binary float noise from the memory', () => {
      expect(MEMORY_PRECISION).toBe(15);
      expect(press('. 1 M+ . 2 M+').memory).toBe(0.3);
      const emptied = press('. 1 M+ . 2 M+ . 3 M−');
      expect(emptied.memory).toBe(0);
      expect(hasMemory(emptied)).toBe(false);
      expect(press('. 1 + . 2 = M+ . 3 M−').memory).toBe(0);
    });

    it('never store a negative zero', () => {
      // `0 . 5 ± ⌫` leaves the entry `-0.`, whose value is -0.
      expect(display('0 . 5 ± ⌫')).toBe('-0.');
      expect(Object.is(press('0 . 5 ± ⌫ M+').memory, 0)).toBe(true);
      expect(Object.is(press('0 . 5 ± ⌫ M−').memory, 0)).toBe(true);
    });

    it('enter the error state and keep the memory when it would exceed the result limit', () => {
      const stored = press('9 9 9 9 9 9 9 9 9 9 9 9 × 5 0 0 0 = M+');
      expect(stored.error).toBe(false);
      expect(stored.memory).toBe(4999999999995000);

      const overflowed = press('M+', stored);
      expect(overflowed.error).toBe(true);
      expect(overflowed.display).toBe(ERROR_DISPLAY);
      expect(overflowed.memory).toBe(4999999999995000);
      expect(press('AC MR', overflowed).display).toBe('5e+15');

      const negative = press('9 9 9 9 9 9 9 9 9 9 9 9 × 5 0 0 0 = M− M−');
      expect(negative.error).toBe(true);
      expect(negative.memory).toBe(-4999999999995000);

      const pendingOverflow = press('1 + MR M+', stored);
      expect(pendingOverflow).toEqual({
        ...initialState,
        display: ERROR_DISPLAY,
        error: true,
        memory: 4999999999995000,
      });
    });
  });

  describe('hasMemory', () => {
    it('is true while the memory is non-zero', () => {
      expect(hasMemory(press('3 M+'))).toBe(true);
      expect(hasMemory(press('3 M−'))).toBe(true);
      expect(hasMemory(press('3 M+ 3 M−'))).toBe(false);
      expect(hasMemory(press('3 M+ MC'))).toBe(false);
    });

    it('follows the memory through AC and the error state', () => {
      expect(hasMemory(press('3 M+ AC'))).toBe(true);
      expect(hasMemory(press('3 M+ 8 ÷ 0 ='))).toBe(true);
    });
  });

  describe('with AC', () => {
    it('does not reset the memory', () => {
      const state = press('5 M+ 1 + 2 AC');
      expect(state).toEqual({ ...initialState, memory: 5 });
      expect(display('5 M+ AC AC MR')).toBe('5');
    });

    it('still returns initialState when the memory is empty', () => {
      expect(press('1 2 + 3 AC')).toBe(initialState);
    });
  });

  describe('with the error state', () => {
    const errored = press('5 M+ 8 ÷ 0 =');

    it('keeps the memory when an error occurs', () => {
      expect(errored.error).toBe(true);
      expect(errored.memory).toBe(5);
      expect(errored).toEqual({ ...initialState, display: ERROR_DISPLAY, error: true, memory: 5 });
    });

    it.each(['MC', 'MR', 'M+', 'M−'])('%s does nothing', (key) => {
      expect(press(key, errored)).toBe(errored);
    });

    it('keeps the memory when a digit or AC leaves the error state', () => {
      expect(press('3', errored)).toEqual({
        ...initialState,
        display: '3',
        overwrite: false,
        memory: 5,
      });
      expect(press('3 M+ MR', errored).display).toBe('8');
      expect(press('AC', errored)).toEqual({ ...initialState, memory: 5 });
      expect(press('AC MR', errored).display).toBe('5');
    });

    it('keeps the memory when %, = or an operator enters the error state', () => {
      expect(press('5 M+ 9 ÷ 0 +').memory).toBe(5);
      expect(press('5 M+ 9 ÷ 0 =').memory).toBe(5);
      expect(press('5 M+ 9 9 9 9 9 9 9 9 9 9 9 9 + 9 9 9 9 9 9 9 9 9 9 9 9 %').memory).toBe(5);
    });
  });
});

describe('unknown actions', () => {
  it('an unknown action at run time leaves the state unchanged', () => {
    const state = press('1 2');
    expect(reduce(state, { type: 'nope' } as unknown as Action)).toBe(state);
  });
});

describe('immutability', () => {
  const allActions: Action[] = [
    ...(['0', '1', '5', '9'] as const).map((digit): Action => ({ type: 'digit', digit })),
    { type: 'decimal' },
    ...(['add', 'subtract', 'multiply', 'divide'] as const).map((operator): Action => ({
      type: 'operator',
      operator,
    })),
    { type: 'equals' },
    { type: 'clearAll' },
    { type: 'clearEntry' },
    { type: 'backspace' },
    { type: 'percent' },
    { type: 'toggleSign' },
    { type: 'memoryClear' },
    { type: 'memoryRecall' },
    { type: 'memoryAdd' },
    { type: 'memorySubtract' },
  ];

  const startStates: Record<string, CalculatorState> = {
    initial: initialState,
    typing: press('1 2 .'),
    'operator pending': press('1 2 +'),
    'right operand typed': press('1 2 + 3'),
    'after equals': press('1 2 + 3 ='),
    'negative entry': press('1 2 ±'),
    'computed operand': press('2 0 0 + 1 0 %'),
    error: press('8 ÷ 0 ='),
    'memory stored': press('5 M+ 2 + 3'),
    'error with memory': press('5 M+ 8 ÷ 0 ='),
  };

  it.each(Object.entries(startStates))('never mutates a frozen %s state', (_name, start) => {
    const frozen = deepFreeze({ ...start });
    const snapshot = { ...frozen };
    for (const action of allActions) {
      expect(() => reduce(frozen, deepFreeze({ ...action }))).not.toThrow();
      expect(frozen).toEqual(snapshot);
    }
  });

  it('returns a new object when the state changes', () => {
    const start = deepFreeze({ ...initialState });
    const next = reduce(start, { type: 'digit', digit: '3' });
    expect(next).not.toBe(start);
    expect(start.display).toBe('0');
    expect(next.display).toBe('3');
  });
});

describe('compute', () => {
  it('applies each operator', () => {
    expect(compute(6, 'add', 3)).toBe(9);
    expect(compute(6, 'subtract', 3)).toBe(3);
    expect(compute(6, 'multiply', 3)).toBe(18);
    expect(compute(6, 'divide', 3)).toBe(2);
  });

  it('returns null for division by zero and non-finite results', () => {
    expect(compute(1, 'divide', 0)).toBeNull();
    expect(compute(0, 'divide', 0)).toBeNull();
    expect(compute(Number.MAX_VALUE, 'multiply', 2)).toBeNull();
    expect(compute(Number.NaN, 'add', 1)).toBeNull();
  });
});

describe('display precision', () => {
  it('0.1 + 0.2 = shows 0.3', () => {
    expect(display('. 1 + . 2 =')).toBe('0.3');
    expect(display('0 . 1 + 0 . 2 =')).toBe('0.3');
  });

  it('1 ÷ 3 = shows 12 significant digits', () => {
    expect(display('1 ÷ 3 =')).toBe('0.333333333333');
    expect(display('2 ÷ 3 =')).toBe('0.666666666667');
    expect(display('1 0 ÷ 3 =')).toBe('3.33333333333');
  });

  it('removes float noise from other operations', () => {
    expect(display('. 3 − . 1 =')).toBe('0.2');
    expect(display('1 . 1 × 1 . 1 =')).toBe('1.21');
    expect(display('1 . 1 × 3 =')).toBe('3.3');
  });

  it('formats chained intermediate results', () => {
    const state = press('. 1 + . 2 +');
    expect(state.display).toBe('0.3');
    expect(state.accumulator).toBe(0.1 + 0.2);
  });

  it('settles an entry through the formatter', () => {
    expect(display('1 . 5 0 0 =')).toBe('1.5');
    expect(display('0 . 0 0 =')).toBe('0');
    expect(display('0 . 0 0 0 0 0 0 0 0 0 0 1 =')).toBe('1e-11');
  });

  it('preserves full precision in accumulator across chained operations', () => {
    expect(display('. 1 + . 2 = × 1 0 =')).toBe('3');
  });

  it('switches to exponent notation for results above 12 integer digits', () => {
    expect(display('9 9 9 9 9 9 9 9 9 9 9 9 + 1 =')).toBe('1e+12');
    expect(display('1 2 3 4 5 6 7 8 9 × 1 0 0 0 0 0 0 0 =')).toBe('1.23456789e+15');
  });

  it('switches to exponent notation for results below 1e-9', () => {
    expect(display('. 0 0 0 0 0 1 ÷ 1 0 0 0 0 0 0 0 0 0 =')).toBe('1e-15');
    expect(display('. 0 0 0 0 0 1 ÷ 1 0 0 0 =')).toBe('0.000000001');
  });

  it('never shows -0', () => {
    expect(display('0 − 0 =')).toBe('0');
    expect(display('0 × 5 =')).toBe('0');
    expect(display('2 − 2 =')).toBe('0');
  });
});

describe('result limit', () => {
  it(`is ${MAX_RESULT_MAGNITUDE} (Number.MAX_SAFE_INTEGER)`, () => {
    expect(MAX_RESULT_MAGNITUDE).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('enters the error state when a result exceeds it', () => {
    const state = press('9 9 9 9 9 9 9 9 9 9 9 9 × 9 9 9 9 9 9 9 9 9 9 9 9 =');
    expect(state.error).toBe(true);
    expect(state.display).toBe('Error');
  });

  it('enters the error state when a chained result exceeds it', () => {
    const state = press('9 9 9 9 9 9 9 9 9 9 9 9 × 1 0 0 0 0 +');
    expect(state.error).toBe(true);
    expect(state.display).toBe('Error');
  });

  it('applies to negative results too', () => {
    expect(display('0 − 9 9 9 9 9 9 9 9 9 9 9 9 × 1 0 0 0 0 =')).toBe('Error');
  });

  it('enters the error state when repeated = crosses it', () => {
    let state = press('9 0 0 0 0 0 0 0 0 0 0 0 × 1 0 0 0 =');
    expect(state.error).toBe(false);
    expect(state.display).toBe('9e+14');
    state = press('=', state);
    expect(state.error).toBe(true);
    expect(state.display).toBe('Error');
  });

  it('accepts results just below the limit', () => {
    const state = press('9 0 0 7 1 9 9 2 5 4 × 1 0 0 0 0 0 0 =');
    expect(state.error).toBe(false);
    expect(state.accumulator).toBe(9007199254000000);
    expect(state.display).toBe('9.007199254e+15');
  });

  it('accepts results up to the exact limit and errors above it', () => {
    const exact = press('9 0 0 7 1 9 9 2 5 4 7 4 × 1 0 0 0 0 + 9 9 1 =');
    expect(exact.error).toBe(false);
    expect(exact.accumulator).toBe(Number.MAX_SAFE_INTEGER);
    expect(exact.display).toBe('9.00719925474e+15');

    const overflowed = press('+ 1 =', exact);
    expect(overflowed.error).toBe(true);
    expect(overflowed.display).toBe('Error');
  });

  it('is enforced by compute', () => {
    expect(compute(MAX_RESULT_MAGNITUDE, 'add', 0)).toBe(MAX_RESULT_MAGNITUDE);
    expect(compute(MAX_RESULT_MAGNITUDE, 'add', 1)).toBeNull();
    expect(compute(-MAX_RESULT_MAGNITUDE, 'subtract', 1)).toBeNull();
    expect(compute(1e12, 'multiply', 1e12)).toBeNull();
  });
});
