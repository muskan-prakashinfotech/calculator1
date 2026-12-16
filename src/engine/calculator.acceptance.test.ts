import { describe, expect, it } from 'vitest';
import { initialState, reduce } from './calculator';
import type { Action, CalculatorState, Digit, Operator } from './types';

/**
 * Acceptance tests for CC-2, one block per acceptance criterion, plus property checks that run
 * many random key sequences through `reduce` on frozen states.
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

describe('random key sequences (property checks)', () => {
  const keys = ['0', '1', '2', '5', '9', '.', '+', '−', '×', '÷', '=', 'AC'];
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
        }
        if (key === 'AC') expect(next, context).toEqual(initialState);

        state = Object.freeze(next);
      }
    }
  });
});
