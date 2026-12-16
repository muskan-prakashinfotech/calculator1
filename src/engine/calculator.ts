import { ERROR_DISPLAY, formatNumber } from './format';
import type { Action, CalculatorState, Digit, Operator } from './types';

export { ERROR_DISPLAY };

/** Maximum number of digits in a single typed entry (the decimal point does not count). */
export const MAX_ENTRY_DIGITS = 12;

/**
 * Largest result magnitude the calculator accepts. Beyond it integers are no longer exact in a
 * double, so such results (like non-finite ones) put the calculator in the error state.
 */
export const MAX_RESULT_MAGNITUDE = Number.MAX_SAFE_INTEGER;

/**
 * Significant digits kept in the memory register after M+ and M−. It is more than the display
 * shows (12), so sums keep their precision, yet it drops binary float noise, so `0.1 M+ 0.2 M+`
 * stores exactly `0.3` and a later `0.3 M−` empties the memory instead of leaving `5.55e-17`.
 */
export const MEMORY_PRECISION = 15;

export const initialState: CalculatorState = Object.freeze({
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

/** Whether the memory holds a value: drives the display's `M` indicator. */
export function hasMemory(state: CalculatorState): boolean {
  return state.memory !== 0;
}

/** The initial state with `state`'s memory: what AC and leaving the error state start from. */
function resetKeepingMemory(state: CalculatorState): CalculatorState {
  return state.memory === initialState.memory
    ? initialState
    : { ...initialState, memory: state.memory };
}

/** The error state. Like AC, it drops the calculation but keeps the memory. */
function enterError(state: CalculatorState): CalculatorState {
  return { ...initialState, display: ERROR_DISPLAY, error: true, memory: state.memory };
}

/**
 * Applies `operator` to two operands. Returns `null` for division by zero, non-finite results and
 * results larger in magnitude than `MAX_RESULT_MAGNITUDE`.
 */
export function compute(left: number, operator: Operator, right: number): number | null {
  let result: number;
  switch (operator) {
    case 'add':
      result = left + right;
      break;
    case 'subtract':
      result = left - right;
      break;
    case 'multiply':
      result = left * right;
      break;
    case 'divide':
      if (right === 0) return null;
      result = left / right;
      break;
  }
  return isWithinLimits(result) ? result : null;
}

/** Whether a computed value is finite and no larger in magnitude than `MAX_RESULT_MAGNITUDE`. */
function isWithinLimits(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= MAX_RESULT_MAGNITUDE;
}

/** The numeric value currently represented by the display. */
function currentValue(state: CalculatorState): number {
  if (state.overwrite) {
    if (state.operand !== null) return state.operand;
    if (state.accumulator !== null) return state.accumulator;
  }
  return Number(state.display);
}

/**
 * Replaces the value on the display with a computed one (from `percent`, `toggleSign`, a recalled
 * memory or an entry settled by M+/M−). While an operator is pending it becomes the right operand;
 * otherwise it is the value the next operator or `=` continues from. Either way the next digit
 * starts a new entry.
 */
function showValue(state: CalculatorState, value: number): CalculatorState {
  const display = formatNumber(value);
  if (state.pendingOperator !== null) return { ...state, display, operand: value, overwrite: true };
  return { ...state, display, accumulator: value, operand: null, overwrite: true };
}

function countDigits(entry: string): number {
  return entry.replace(/[^0-9]/g, '').length;
}

/**
 * Prepares a state for a new entry when `overwrite` is set. After `=` (no pending operator) a new
 * entry starts a new calculation, so the previous result and the repeat-equals memory are dropped.
 * After an operator the left operand is kept.
 */
function beginEntry(state: CalculatorState, display: string): CalculatorState {
  if (state.pendingOperator === null) {
    return {
      ...state,
      display,
      accumulator: null,
      operand: null,
      lastOperand: null,
      lastOperator: null,
      overwrite: false,
    };
  }
  return { ...state, display, operand: null, overwrite: false };
}

function isDigit(value: unknown): value is Digit {
  return typeof value === 'string' && /^[0-9]$/.test(value);
}

function enterDigit(state: CalculatorState, digit: Digit): CalculatorState {
  if (!isDigit(digit)) return state;
  // A digit is one of the two ways out of the error state: it starts a fresh calculation.
  const base = state.error ? resetKeepingMemory(state) : state;
  if (base.overwrite) return beginEntry(base, digit);
  // Leading zeros are suppressed: `0` then `5` gives `5`.
  if (base.display === '0') return { ...base, display: digit };
  if (countDigits(base.display) >= MAX_ENTRY_DIGITS) return base;
  return { ...base, display: base.display + digit };
}

function enterDecimal(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  if (state.overwrite) return beginEntry(state, '0.');
  if (state.display.includes('.')) return state;
  return { ...state, display: `${state.display}.` };
}

function pressOperator(state: CalculatorState, operator: Operator): CalculatorState {
  if (state.error) return state;

  // Two operators in a row: the second replaces the first. A computed operand (`5 + 1 0 % ×`)
  // counts as an entry, so the pending operation is resolved instead.
  if (state.pendingOperator !== null && state.overwrite && state.operand === null) {
    return state.pendingOperator === operator ? state : { ...state, pendingOperator: operator };
  }

  const right = currentValue(state);

  if (state.pendingOperator === null) {
    // Nothing pending: the current value (a fresh entry or the last result) becomes the left operand.
    return {
      ...state,
      display: formatNumber(right),
      accumulator: right,
      pendingOperator: operator,
      operand: null,
      overwrite: true,
    };
  }

  // Immediate execution: resolve the pending operation before queueing the new operator.
  const result = compute(state.accumulator ?? 0, state.pendingOperator, right);
  if (result === null) return enterError(state);
  return {
    ...state,
    display: formatNumber(result),
    accumulator: result,
    pendingOperator: operator,
    operand: null,
    overwrite: true,
  };
}

function pressEquals(state: CalculatorState): CalculatorState {
  if (state.error) return state;

  let left: number;
  let operator: Operator;
  let right: number;

  if (state.pendingOperator !== null) {
    left = state.accumulator ?? 0;
    operator = state.pendingOperator;
    // With no new entry (`5 + =`) the right operand is the value on the display.
    right = currentValue(state);
  } else if (state.lastOperator !== null && state.lastOperand !== null) {
    // Repeated `=` applies the last operation again to the value on the display.
    left = currentValue(state);
    operator = state.lastOperator;
    right = state.lastOperand;
  } else {
    // Nothing to compute: settle the entry (`5.` becomes `5`) so the next digit starts afresh.
    const value = currentValue(state);
    return {
      ...state,
      display: formatNumber(value),
      accumulator: value,
      operand: null,
      overwrite: true,
    };
  }

  const result = compute(left, operator, right);
  if (result === null) return enterError(state);
  return {
    display: formatNumber(result),
    accumulator: result,
    pendingOperator: null,
    operand: null,
    lastOperand: right,
    lastOperator: operator,
    overwrite: true,
    error: false,
    memory: state.memory,
  };
}

/**
 * CE: resets the current entry to `0` and keeps the pending operation. A computed value on the
 * display (a result or operand) is replaced by a fresh `0` entry, exactly as if `0` were typed.
 */
function clearEntry(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  if (state.overwrite) return beginEntry(state, '0');
  return state.display === '0' ? state : { ...state, display: '0' };
}

/**
 * Removes the last typed character of the entry, ending at `0`. A computed value on the display
 * (a result, the left operand or a computed operand) is not an entry, so it is left alone.
 */
function backspace(state: CalculatorState): CalculatorState {
  if (state.error || state.overwrite) return state;
  const shortened = state.display.slice(0, -1);
  // Nothing left, a lone sign or a negative zero all collapse to `0`; `-0.` keeps its sign so that
  // typing can continue it (`-0.5`).
  const display = shortened === '' || shortened === '-' || shortened === '-0' ? '0' : shortened;
  return display === state.display ? state : { ...state, display };
}

/**
 * ±: negates the entry being typed or the computed value on the display. It does nothing on `0`,
 * except that it removes a sign left on a zero entry by backspace (`-0.`).
 */
function toggleSign(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  if (!state.overwrite) {
    // The entry stays a string, so `5.` and trailing zeros keep their form.
    if (state.display.startsWith('-')) return { ...state, display: state.display.slice(1) };
    if (Number(state.display) === 0) return state;
    return { ...state, display: `-${state.display}` };
  }
  // Right after an operator, the displayed left operand is negated into the right operand, just as
  // `5 + =` uses it as the right operand: `5 + ± =` gives `0`.
  const value = currentValue(state);
  if (value === 0) return state;
  return showValue(state, -value);
}

/**
 * %: with a pending `+` or `−`, `a OP b %` turns b into `a·b/100` (`200 + 10 %` shows `20`). With a
 * pending `×` or `÷`, b becomes `b/100`. With nothing pending, the value becomes `x/100`. When no
 * right operand was typed, b is the value on the display, as for `=`.
 */
function percent(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const value = currentValue(state);
  const ofLeftOperand = state.pendingOperator === 'add' || state.pendingOperator === 'subtract';
  const result = ofLeftOperand ? ((state.accumulator ?? 0) * value) / 100 : value / 100;
  if (!isWithinLimits(result)) return enterError(state);
  return showValue(state, result);
}

/** MC: empties the memory. */
function memoryClear(state: CalculatorState): CalculatorState {
  if (state.error || state.memory === 0) return state;
  return { ...state, memory: 0 };
}

/**
 * MR: shows the memory value as a computed value, so the next digit starts a new number. While an
 * operator is pending it becomes the right operand (`5 + MR =` adds the memory to 5).
 */
function memoryRecall(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  return showValue(state, state.memory);
}

/**
 * M+ (`sign` 1) and M− (`sign` -1): adds the value on the display to the memory or subtracts it,
 * then finishes the entry so the next digit starts a new number. A memory that would exceed
 * `MAX_RESULT_MAGNITUDE` puts the calculator in the error state and keeps the old memory.
 */
function memoryAccumulate(state: CalculatorState, sign: 1 | -1): CalculatorState {
  if (state.error) return state;
  const value = currentValue(state);
  // `toPrecision` never writes a sign for zero, so a negative zero cannot end up in the memory.
  const memory = Number((state.memory + sign * value).toPrecision(MEMORY_PRECISION));
  if (!isWithinLimits(memory)) return enterError(state);
  // A value already computed (a result, the left operand or a computed operand) stays as it is: it
  // must not turn into a right operand, so that `5 + M+ ×` still replaces the operator.
  if (state.overwrite) return { ...state, memory };
  // A typed entry is settled (`5.` becomes `5`): as the right operand while an operator is pending,
  // otherwise as the value the next operator or `=` continues from.
  return { ...showValue(state, value), memory };
}

/**
 * Pure calculator reducer: returns the state that results from applying `action` to `state`.
 * It never mutates `state`; when an action has no effect the same state object is returned.
 */
export function reduce(state: CalculatorState, action: Action): CalculatorState {
  switch (action.type) {
    case 'digit':
      return enterDigit(state, action.digit);
    case 'decimal':
      return enterDecimal(state);
    case 'operator':
      return pressOperator(state, action.operator);
    case 'equals':
      return pressEquals(state);
    case 'clearAll':
      return resetKeepingMemory(state);
    case 'clearEntry':
      return clearEntry(state);
    case 'backspace':
      return backspace(state);
    case 'toggleSign':
      return toggleSign(state);
    case 'percent':
      return percent(state);
    case 'memoryClear':
      return memoryClear(state);
    case 'memoryRecall':
      return memoryRecall(state);
    case 'memoryAdd':
      return memoryAccumulate(state, 1);
    case 'memorySubtract':
      return memoryAccumulate(state, -1);
    default: {
      // Exhaustiveness check: a new Action member must be handled above. Unknown actions arriving
      // at run time (e.g. from untyped callers) leave the state unchanged.
      const unknownAction: never = action;
      void unknownAction;
      return state;
    }
  }
}
