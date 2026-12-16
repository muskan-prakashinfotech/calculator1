import type { Action } from '../engine/types';
import { findButton } from './buttons';
import type { MountedCalculator } from './mount';

/**
 * Physical keys (`KeyboardEvent.key` values) and the keypad button each one presses, by the
 * button's `data-key` id. Going through the buttons keeps keyboard and mouse input identical, and
 * tells the handler which key to highlight.
 *
 * `F9` toggles the sign, as in the Windows calculator. `_` (Shift+`-` on most layouts) does too, for
 * keyboards where the function keys need an extra `Fn` key; plain `-` stays subtraction.
 */
export const KEY_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  '0': 'digit-0',
  '1': 'digit-1',
  '2': 'digit-2',
  '3': 'digit-3',
  '4': 'digit-4',
  '5': 'digit-5',
  '6': 'digit-6',
  '7': 'digit-7',
  '8': 'digit-8',
  '9': 'digit-9',
  '.': 'decimal',
  ',': 'decimal',
  '+': 'add',
  '-': 'subtract',
  '*': 'multiply',
  '/': 'divide',
  Enter: 'equals',
  '=': 'equals',
  Backspace: 'backspace',
  Escape: 'clear-all',
  Delete: 'clear-entry',
  '%': 'percent',
  F9: 'toggle-sign',
  _: 'toggle-sign',
});

/** Class on a keypad button for `KEY_FLASH_MS` after its physical key is pressed. */
export const KEY_FLASH_CLASS = 'is-key-pressed';

/** How long, in milliseconds, a button stays highlighted after its physical key is pressed. */
export const KEY_FLASH_MS = 150;

/** The `data-key` id of the button that `key` (a `KeyboardEvent.key` value) presses, or `null`. */
export function keyToButtonId(key: string): string | null {
  return Object.prototype.hasOwnProperty.call(KEY_BINDINGS, key) ? KEY_BINDINGS[key] : null;
}

/** The action of the physical key `key` (a `KeyboardEvent.key` value), or `null` if it has none. */
export function keyToAction(key: string): Action | null {
  return findButton(keyToButtonId(key))?.action ?? null;
}

/**
 * Whether Ctrl, Meta (Cmd) or Alt is held. Such combinations are browser or system shortcuts
 * (Ctrl+C, Cmd+R, Alt+F4, ...) and are left alone. Shift is not checked: `+`, `*`, `%` and `_` need
 * it on many layouts.
 */
export function hasShortcutModifier(
  event: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>,
): boolean {
  return event.ctrlKey || event.metaKey || event.altKey;
}

/** Elements that take typed text: every key belongs to them, not to the calculator. */
const TEXT_ENTRY_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/** Elements that Enter activates natively: the browser turns Enter on them into a click. */
const ENTER_ACTIVATED_SELECTOR = 'button, a[href], summary, [role="button"], [role="link"]';

/**
 * Whether the calculator should leave `event` to its target. Enter on a focused button already
 * clicks that button, so handling it here as well would enter the key twice (or press `=` instead
 * of the focused key).
 */
function belongsToTarget(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (target.closest(TEXT_ENTRY_SELECTOR) !== null) return true;
  return event.key === 'Enter' && target.closest(ENTER_ACTIVATED_SELECTOR) !== null;
}

/**
 * Creates the `keydown` listener that drives `calculator` from the physical keyboard (register it
 * on `document`). A mapped key dispatches its button's action, briefly highlights that button with
 * `KEY_FLASH_CLASS` and has its default action prevented (so `/` does not open quick-find and
 * Backspace does not navigate). The listener ignores combinations with Ctrl, Meta or Alt, keys
 * typed into text fields, IME composition, and Enter on a focused button or link, which the
 * browser activates on its own.
 */
export function createKeydownHandler(
  calculator: MountedCalculator,
): (event: KeyboardEvent) => void {
  const flashTimers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

  function flash(button: HTMLElement): void {
    const pending = flashTimers.get(button);
    if (pending !== undefined) clearTimeout(pending);
    button.classList.add(KEY_FLASH_CLASS);
    flashTimers.set(
      button,
      setTimeout(() => {
        flashTimers.delete(button);
        button.classList.remove(KEY_FLASH_CLASS);
      }, KEY_FLASH_MS),
    );
  }

  return function onKeydown(event: KeyboardEvent): void {
    if (event.isComposing || hasShortcutModifier(event) || belongsToTarget(event)) return;
    const definition = findButton(keyToButtonId(event.key));
    if (definition === undefined) return;

    event.preventDefault();
    calculator.dispatch(definition.action);
    const button = calculator.element.querySelector<HTMLElement>(
      `button[data-key="${definition.id}"]`,
    );
    if (button !== null) flash(button);
  };
}
