import { hasMemory } from '../engine/calculator';
import type { CalculatorState, Operator } from '../engine/types';
import { BUTTONS } from './buttons';

/** Selectors of the parts of the calculator that `render` updates. */
export const SELECTORS = Object.freeze({
  display: '.display',
  memoryIndicator: '.memory-indicator',
  keypad: '.keypad',
  operatorKeys: 'button[data-operator]',
});

/** CSS custom property holding the display's character count; `style.css` sizes the font by it. */
export const DISPLAY_CHARS_PROPERTY = '--display-chars';

/** Class on an operator key while its operation waits for the right operand. */
export const ACTIVE_CLASS = 'is-active';

/** Class on the display while the calculator is in the error state. */
export const ERROR_CLASS = 'is-error';

function element<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className: string,
  attributes: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className !== '') node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

/**
 * Builds the calculator's DOM: the screen (memory indicator and display) and the keypad, one
 * `<button>` per entry of `BUTTONS`. It shows nothing meaningful until `render` is called.
 */
export function createCalculatorView(doc: Document = document): HTMLElement {
  const calculator = element(doc, 'section', 'calculator', { 'aria-label': 'Calculator' });

  const screen = element(doc, 'div', 'calculator__screen');
  const memoryIndicator = element(doc, 'span', 'memory-indicator', { title: 'Memory in use' });
  memoryIndicator.hidden = true;
  const memoryLetter = element(doc, 'span', '', { 'aria-hidden': 'true' });
  memoryLetter.textContent = 'M';
  const memoryText = element(doc, 'span', 'visually-hidden');
  memoryText.textContent = 'Memory in use';
  memoryIndicator.append(memoryLetter, memoryText);

  // The display is a live region: screen readers announce each new value, politely.
  const display = element(doc, 'div', 'display', {
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  });
  screen.append(memoryIndicator, display);

  const keypad = element(doc, 'div', 'keypad', { role: 'group', 'aria-label': 'Keypad' });
  for (const definition of BUTTONS) {
    const button = element(doc, 'button', definition.className, {
      type: 'button',
      'data-key': definition.id,
      'aria-label': definition.ariaLabel,
    });
    button.textContent = definition.label;
    if (definition.gridArea !== undefined) button.style.gridArea = definition.gridArea;
    if (definition.action.type === 'operator') {
      // Operator keys are toggle buttons: pressed while their operation is pending.
      button.dataset.operator = definition.action.operator;
      button.setAttribute('aria-pressed', 'false');
    }
    keypad.append(button);
  }

  calculator.append(screen, keypad);
  return calculator;
}

/**
 * The operator whose key is shown as pressed: the pending operator, until a right operand is
 * entered (typed, or computed by `%`, `±` or MR). While it is shown, pressing another operator
 * replaces it.
 */
export function activeOperator(state: CalculatorState): Operator | null {
  if (state.error || !state.overwrite || state.operand !== null) return null;
  return state.pendingOperator;
}

function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (found === null) {
    throw new Error(
      `Calculator: "${selector}" not found; build the root with createCalculatorView.`,
    );
  }
  return found;
}

/**
 * Brings the calculator built by `createCalculatorView` in line with `state`: the display text and
 * its size, the `M` memory indicator and the pressed state of the operator keys. Only what changed
 * is written, so an unchanged display is not announced again.
 */
export function render(root: ParentNode, state: CalculatorState): void {
  const display = requireElement<HTMLElement>(root, SELECTORS.display);
  if (display.textContent !== state.display) {
    display.textContent = state.display;
    display.style.setProperty(DISPLAY_CHARS_PROPERTY, String(state.display.length));
  }
  display.classList.toggle(ERROR_CLASS, state.error);

  const memoryIndicator = requireElement<HTMLElement>(root, SELECTORS.memoryIndicator);
  memoryIndicator.hidden = !hasMemory(state);

  const active = activeOperator(state);
  for (const button of root.querySelectorAll<HTMLButtonElement>(SELECTORS.operatorKeys)) {
    const pressed = button.dataset.operator === active;
    button.classList.toggle(ACTIVE_CLASS, pressed);
    button.setAttribute('aria-pressed', String(pressed));
  }
}
