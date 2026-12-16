import { describe, expect, it } from 'vitest';
import {
  MAX_ENTRY_DIGITS,
  MAX_RESULT_MAGNITUDE,
  hasMemory,
  initialState,
  reduce,
} from './calculator';
import { DISPLAY_PRECISION, ERROR_DISPLAY, formatNumber } from './format';
import type { Action, CalculatorState, Digit, Operator } from './types';

/**
 * Acceptance tests for CC-2, CC-3, CC-4 and CC-5, one block per acceptance criterion, plus property checks
 * that run many random key sequences through `reduce` on frozen states.
 */

const operatorKeys: Record<string, Operator> = {
  '+': 'add',
  '−': 'subtract',
  '×': 'multiply',
  '÷': 'divide',
};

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
  if (key === 'M−') return { type: 'memorySubtract' };
  const operator = operatorKeys[key];
  if (operator) return { type: 'operator', operator };
  throw new Error(`Unknown key in test sequence: ${key}`);
}

/** Runs the sequence, freezing every intermediate state so any mutation throws in strict mode. */
function press(sequence: string, start: CalculatorState = initialState): CalculatorState {
  let state = Object.freeze({ ...start });
  for (const key of sequence.split(' ').filter(Boolean)) {
    state = Object.freeze(reduce(state, Object.freeze(toAction(key))));
  }
  return state;
}

const display = (sequence: string): string => press(sequence).display;

describe('CC-2 acceptance criteria', () => {
  it('1 2 + 7 = displays 19', () => {
    expect(display('1 2 + 7 =')).toBe('19');
  });

  it('2 + 3 × 4 = displays 20 (immediate execution)', () => {
    expect(display('2 + 3 ×')).toBe('5');
    expect(display('2 + 3 × 4')).toBe('4');
    expect(display('2 + 3 × 4 =')).toBe('20');
  });

  it('5 + − 2 = displays 3 (operator replaced)', () => {
    expect(display('5 + −')).toBe('5');
    expect(display('5 + − 2 =')).toBe('3');
  });

  it('0 0 7 displays 7; . 5 displays 0.5; a second . is ignored', () => {
    expect(display('0 0 7')).toBe('7');
    expect(display('. 5')).toBe('0.5');
    expect(display('. 5 .')).toBe('0.5');
    expect(display('. 5 . 1')).toBe('0.51');
    expect(display('. .')).toBe('0.');
    // A fresh entry also starts with 0. after an operator and after =.
    expect(display('9 + . 5')).toBe('0.5');
    expect(display('9 + 1 = . 5')).toBe('0.5');
  });

  it('8 ÷ 0 = displays Error, and an operator afterwards leaves Error displayed', () => {
    const errored = press('8 ÷ 0 =');
    expect(errored.display).toBe('Error');
    expect(errored.error).toBe(true);
    for (const op of ['+', '−', '×', '÷']) {
      const next = press(op, errored);
      expect(next.display).toBe('Error');
      expect(next.error).toBe(true);
    }
    expect(display('8 ÷ 0 = + − × ÷ = = .')).toBe('Error');
    // Only a digit or AC gets out.
    expect(press('8 ÷ 0 = 3').error).toBe(false);
    expect(press('8 ÷ 0 = AC')).toEqual(initialState);
  });

  it('after =, a digit starts a new number while + continues from the result', () => {
    expect(display('1 2 + 7 = 5')).toBe('5');
    expect(display('1 2 + 7 = 5 =')).toBe('5');
    expect(display('1 2 + 7 = 5 + 1 =')).toBe('6');
    expect(display('1 2 + 7 = +')).toBe('19');
    expect(display('1 2 + 7 = + 1 =')).toBe('20');
    // Operator replacement also works right after =.
    expect(display('1 2 + 7 = + − 1 =')).toBe('18');
  });

  it('reduce never mutates its (frozen) input state', () => {
    const sequences = ['1 2 + 7 =', '2 + 3 × 4 =', '5 + − 2 =', '0 0 7 . 5 .', '8 ÷ 0 = + 1 AC'];
    for (const sequence of sequences) {
      let state: CalculatorState = Object.freeze({ ...initialState });
      for (const key of sequence.split(' ')) {
        const before = JSON.stringify(state);
        const next = reduce(state, toAction(key));
        expect(JSON.stringify(state)).toBe(before);
        state = Object.freeze(next);
      }
    }
  });
});

describe('CC-3 acceptance criteria', () => {
  it('0.1 + 0.2 = displays 0.3', () => {
    expect(display('0 . 1 + 0 . 2 =')).toBe('0.3');
    expect(display('. 1 + . 2 =')).toBe('0.3');
  });

  it('1 ÷ 3 = displays at most 12 significant digits (0.333333333333)', () => {
    expect(display('1 ÷ 3 =')).toBe('0.333333333333');
  });

  it('formatNumber(1e20) returns exponent notation and formatNumber(-0) returns 0', () => {
    expect(formatNumber(1e20)).toBe('1e+20');
    expect(formatNumber(-0)).toBe('0');
  });

  it('typing 13 digits only shows the first 12', () => {
    expect(display('1 2 3 4 5 6 7 8 9 0 1 2 3')).toBe('123456789012');
    expect(display('1 . 2 3 4 5 6 7 8 9 0 1 2 3')).toBe('1.23456789012');
  });

  it('formatNumber(Infinity) returns Error', () => {
    expect(formatNumber(Infinity)).toBe(ERROR_DISPLAY);
    expect(formatNumber(Infinity)).toBe('Error');
  });
});

describe('CC-4 acceptance criteria', () => {
  it('2 + 3 = = = displays 11', () => {
    expect(display('2 + 3 =')).toBe('5');
    expect(display('2 + 3 = =')).toBe('8');
    expect(display('2 + 3 = = =')).toBe('11');
  });

  it('1 0 0 + 5 CE 7 = displays 107', () => {
    expect(display('1 0 0 + 5 CE')).toBe('0');
    expect(display('1 0 0 + 5 CE 7 =')).toBe('107');
  });

  it('1 2 3 ⌫ displays 12, and backspace on a single digit displays 0', () => {
    expect(display('1 2 3 ⌫')).toBe('12');
    expect(display('7 ⌫')).toBe('0');
    expect(display('1 2 3 ⌫ ⌫ ⌫')).toBe('0');
    // Backspace does nothing on a computed result.
    expect(display('1 2 + 3 = ⌫')).toBe('15');
  });

  it('5 ± displays -5, and ± again displays 5', () => {
    expect(display('5 ±')).toBe('-5');
    expect(display('5 ± ±')).toBe('5');
    // It also negates a result, and does nothing on 0.
    expect(display('2 + 3 = ±')).toBe('-5');
    expect(display('0 ±')).toBe('0');
    expect(display('±')).toBe('0');
  });

  it('2 0 0 + 1 0 % = displays 220, and 5 0 × 1 0 % = displays 5', () => {
    expect(display('2 0 0 + 1 0 %')).toBe('20');
    expect(display('2 0 0 + 1 0 % =')).toBe('220');
    expect(display('5 0 × 1 0 %')).toBe('0.1');
    expect(display('5 0 × 1 0 % =')).toBe('5');
    // With nothing pending, x becomes x/100.
    expect(display('5 0 %')).toBe('0.5');
  });

  it('in the error state, CE, backspace, ± and % leave Error displayed', () => {
    const errored = press('8 ÷ 0 =');
    for (const key of ['CE', '⌫', '±', '%']) {
      const next = press(key, errored);
      expect(next.display, key).toBe('Error');
      expect(next.error, key).toBe(true);
    }
    expect(display('8 ÷ 0 = CE ⌫ ± % ⌫ CE')).toBe('Error');
    // A digit or AC still gets out.
    expect(display('8 ÷ 0 = CE 3')).toBe('3');
    expect(press('8 ÷ 0 = % AC')).toEqual(initialState);
  });
});

describe('CC-5 acceptance criteria', () => {
  it('5 M+ 3 M+ AC MR displays 8', () => {
    expect(display('5 M+ 3 M+ AC MR')).toBe('8');
  });

  it('1 0 M+ 4 M− MR displays 6', () => {
    expect(display('1 0 M+ 4 M− MR')).toBe('6');
  });

  it('MC MR displays 0, and hasMemory is false after MC', () => {
    expect(display('MC MR')).toBe('0');
    expect(display('9 M+ MC MR')).toBe('0');
    expect(hasMemory(press('9 M+'))).toBe(true);
    expect(hasMemory(press('9 M+ MC'))).toBe(false);
  });

  it('AC does not reset memory', () => {
    const state = press('9 M+ 1 + 2 AC');
    expect(state.memory).toBe(9);
    expect(hasMemory(state)).toBe(true);
    expect(display('9 M+ 1 + 2 AC MR')).toBe('9');
  });

  it('memory keys do nothing in the error state', () => {
    const errored = press('9 M+ 8 ÷ 0 =');
    for (const key of ['MC', 'MR', 'M+', 'M−']) expect(press(key, errored), key).toEqual(errored);
    expect(errored.memory).toBe(9);
  });
});

describe('random key sequences (property checks)', () => {
  const keys = [
    ...['0', '1', '2', '5', '9', '.', '+', '−', '×', '÷', '=', 'AC'],
    ...['CE', '⌫', '±', '%'],
    ...['MC', 'MR', 'M+', 'M−'],
  ];
  const expectedKeys = Object.keys(initialState).sort();

  // Small deterministic PRNG so failures are reproducible.
  function lcg(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }

  it('keeps the state well-formed and never mutates inputs over 500 random sequences', () => {
    const random = lcg(42);
    for (let run = 0; run < 500; run += 1) {
      let state: CalculatorState = Object.freeze({ ...initialState });
      const pressed: string[] = [];
      for (let step = 0; step < 25; step += 1) {
        const key = keys[Math.floor(random() * keys.length)];
        pressed.push(key);
        const before = JSON.stringify(state);
        const next = reduce(state, toAction(key));
        const context = pressed.join(' ');

        expect(JSON.stringify(state), context).toBe(before);
        expect(Object.keys(next).sort(), context).toEqual(expectedKeys);
        expect(next.error, context).toBe(next.display === 'Error');
        if (!next.error) {
          expect(Number.isFinite(Number(next.display)), context).toBe(true);
          expect((next.display.match(/\./g) ?? []).length, context).toBeLessThanOrEqual(1);
          expect(next.display, context).not.toBe('-0');
          if (next.overwrite) {
            const mantissa = next.display.split('e')[0];
            const sigDigits = mantissa.replace(/[^0-9]/g, '').replace(/^0+/, '').length;
            expect(sigDigits, context).toBeLessThanOrEqual(DISPLAY_PRECISION);
          } else {
            const entryDigits = next.display.replace(/[^0-9]/g, '').length;
            expect(entryDigits, context).toBeLessThanOrEqual(MAX_ENTRY_DIGITS);
          }
        }
        for (const value of [next.accumulator, next.operand, next.memory]) {
          if (value === null) continue;
          expect(Number.isFinite(value), context).toBe(true);
          expect(Math.abs(value), context).toBeLessThanOrEqual(MAX_RESULT_MAGNITUDE);
        }
        // A computed operand only exists while an operator waits for it and nothing is typed.
        if (next.operand !== null) {
          expect(next.pendingOperator, context).not.toBeNull();
          expect(next.overwrite, context).toBe(true);
          expect(next.display, context).toBe(formatNumber(next.operand));
        }
        if (next.error) {
          expect(next, context).toEqual({
            ...initialState,
            display: 'Error',
            error: true,
            memory: next.memory,
          });
        }
        if (state.error && ['CE', '⌫', '±', '%', 'MC', 'MR', 'M+', 'M−'].includes(key))
          expect(next, context).toBe(state);
        if (key === 'AC') expect(next, context).toEqual({ ...initialState, memory: state.memory });
        // Only MC, M+ and M− change the memory; everything else (AC and errors included) keeps it.
        if (!['MC', 'M+', 'M−'].includes(key)) expect(next.memory, context).toBe(state.memory);
        expect(hasMemory(next), context).toBe(next.memory !== 0);

        state = Object.freeze(next);
      }
    }
  });
});
