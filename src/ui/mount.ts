import { initialState, reduce } from '../engine/calculator';
import type { Action, CalculatorState } from '../engine/types';
import { findButton } from './buttons';
import { createCalculatorView, render, SELECTORS } from './render';

/** A calculator mounted into the page. */
export interface MountedCalculator {
  /** The calculator's root element, inside the mount element. */
  readonly element: HTMLElement;
  /** Applies `action` to the current state and re-renders. */
  dispatch(action: Action): void;
  /** The current state. */
  getState(): CalculatorState;
  /** Removes the calculator and its event listener from the mount element. */
  destroy(): void;
}

/**
 * Builds the calculator inside `mountPoint` (replacing its children), holds its state and runs the
 * dispatch loop: a click on a key becomes an `Action`, `reduce` gives the next state and `render`
 * updates the DOM. Clicks are handled by a single listener on the keypad (event delegation).
 */
export function mountCalculator(
  mountPoint: HTMLElement,
  state: CalculatorState = initialState,
): MountedCalculator {
  const element = createCalculatorView(mountPoint.ownerDocument);
  const found = element.querySelector<HTMLElement>(SELECTORS.keypad);
  if (found === null) throw new Error('Calculator: the keypad was not built.');
  const keypad: HTMLElement = found;

  let current = state;

  function dispatch(action: Action): void {
    const next = reduce(current, action);
    if (next === current) return;
    current = next;
    render(element, current);
  }

  function onClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-key]');
    if (button === null || !keypad.contains(button) || button.disabled) return;
    const definition = findButton(button.dataset.key);
    if (definition === undefined) return;
    dispatch(definition.action);
    // A mouse or touch click (`detail` counts the clicks; it is 0 for Enter or Space on a focused
    // key) leaves no focus behind, so a later physical Enter means `=` rather than this key again.
    // Keyboard users keep their focus.
    if (event.detail > 0) button.blur();
  }

  keypad.addEventListener('click', onClick);
  render(element, current);
  mountPoint.replaceChildren(element);

  return {
    element,
    dispatch,
    getState: () => current,
    destroy() {
      keypad.removeEventListener('click', onClick);
      element.remove();
    },
  };
}
