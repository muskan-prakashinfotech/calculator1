/** The four arithmetic operators of a pocket calculator. */
export type Operator = 'add' | 'subtract' | 'multiply' | 'divide';

/** A single decimal digit key. */
export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

/**
 * Everything the user can do to the calculator. `memoryClear`, `memoryRecall`, `memoryAdd` and
 * `memorySubtract` are the MC, MR, M+ and M− keys.
 */
export type Action =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimal' }
  | { type: 'operator'; operator: Operator }
  | { type: 'equals' }
  | { type: 'clearAll' }
  | { type: 'clearEntry' }
  | { type: 'backspace' }
  | { type: 'percent' }
  | { type: 'toggleSign' }
  | { type: 'memoryClear' }
  | { type: 'memoryRecall' }
  | { type: 'memoryAdd' }
  | { type: 'memorySubtract' };

export type ActionType = Action['type'];

/** Immutable calculator state. `reduce` always returns a new object when anything changes. */
export interface CalculatorState {
  /**
   * Text shown on the display. While the user types it is the raw entry (so `0.` and trailing
   * zeros keep their form); after a computation it is the formatted result, or `Error`.
   */
  readonly display: string;
  /**
   * The exact value behind the display when it shows a computed result: the left operand while an
   * operator is pending, or the last result after `=`. `null` when there is none.
   */
  readonly accumulator: number | null;
  /** Operator waiting for its right operand, if any. */
  readonly pendingOperator: Operator | null;
  /**
   * The exact right operand when it was computed rather than typed: set by `percent` or
   * `toggleSign` while an operator is pending and no entry is being typed (`200 + 10 %` holds
   * `20`). The display shows it formatted, and the next digit replaces it. `null` otherwise.
   */
  readonly operand: number | null;
  /** Right operand of the last `=`, reused when `=` is pressed again. */
  readonly lastOperand: number | null;
  /** Operator of the last `=`, reused when `=` is pressed again. */
  readonly lastOperator: Operator | null;
  /** When `true`, the next digit or decimal point starts a new entry instead of appending. */
  readonly overwrite: boolean;
  /** When `true`, the display shows `Error` and only a digit or `clearAll` leaves this state. */
  readonly error: boolean;
  /**
   * The memory register. Only the memory keys change it: `clearAll` and the error state keep it.
   * `0` means the memory is empty (see `hasMemory`).
   */
  readonly memory: number;
}
