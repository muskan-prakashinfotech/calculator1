# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Project scaffold: Vite + vanilla TypeScript app with `index.html` (`<div id="app">`) and a
  `src/main.ts` entry point that renders a "Calculator — Coming soon." placeholder (CC-1).
- npm scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`),
  `test:watch`, `lint` (`eslint .`) and `format` (`prettier --write .`) (CC-1).
- Strict `tsconfig.json` targeting ES2020 with DOM libs (CC-1).
- Vitest configured in `vite.config.ts` with the jsdom environment, running `src/**/*.test.ts`
  (CC-1).
- ESLint flat config (`eslint.config.js`) with @eslint/js and typescript-eslint recommended rules,
  plus `eslint-config-prettier`; Prettier config in `.prettierrc` and `.prettierignore` (CC-1).
- `.gitattributes` forcing LF line endings to match Prettier (CC-1).
- Initial tests: a smoke test for the entry point, placeholder rendering tests, and scaffold checks
  for the scripts and config files (CC-1).
- Calculator engine in `src/engine/`: `types.ts` (`Operator`, `Action` union, `CalculatorState`)
  and `calculator.ts` with `initialState` and a pure `reduce(state, action)`. It covers digit and
  decimal entry (leading zeros suppressed, one decimal point, 12-digit entry limit), immediate
  execution of `+ − × ÷`, operator replacement, `=` (including repeated `=`), the `Error` state on
  division by zero or non-finite results, and `clearAll`. Later actions (`clearEntry`, `backspace`,
  `percent`, `toggleSign` and the memory keys) are declared but leave the state unchanged for now
  (CC-2).
- Unit and acceptance tests for the engine in `src/engine/calculator.test.ts` and
  `src/engine/calculator.acceptance.test.ts`, including frozen-state immutability and
  random-sequence property checks (CC-2).
- `src/engine/format.ts` with `formatNumber(n)`: rounds to 12 significant digits to hide float
  noise (`0.1 + 0.2` shows `0.3`), trims trailing zeros, never shows `-0`, uses exponent
  notation when the integer part needs more than 12 digits or a non-zero value is below `1e-9`
  (`1e+20`, `1e-15`), and returns `Error` for non-finite input (CC-3).
- `MAX_RESULT_MAGNITUDE` (`Number.MAX_SAFE_INTEGER`) in the engine: `compute` treats larger
  results as errors (CC-3).
- Unit tests for `formatNumber` in `src/engine/format.test.ts`, and engine tests for display
  precision, the 12-digit entry limit and the result limit (CC-3).
- Engine support for `clearEntry` (CE: resets the entry to `0` and keeps the pending operation),
  `backspace` (removes the last typed character, ending at `0`; ignored on computed results),
  `toggleSign` (± on the entry or the displayed value; ignored on `0`) and `percent` (`a + b %`
  makes b `a·b/100`, `a × b %` makes it `b/100`, and `x %` with nothing pending gives `x/100`).
  All four are ignored in the `Error` state (CC-4).
- `operand` field in `CalculatorState`: the exact right operand produced by `%` or `±` while an
  operator is pending, so `2 0 0 + 1 0 %` shows `20` and `=` then gives `220` (CC-4).
- Unit and acceptance tests for CE, backspace, ±, %, repeated `=` and their interaction with the
  error state; the random-sequence property checks now include the new keys (CC-4).
- Memory in the engine: a `memory` field in `CalculatorState` and the `memoryClear` (MC: empties
  it), `memoryRecall` (MR: shows the memory as a computed value, so the next digit starts a new
  number; with an operator pending it becomes the right operand), `memoryAdd` (M+) and
  `memorySubtract` (M−) actions. M+ and M− add or subtract the displayed value and finish the entry.
  The memory is stored to `MEMORY_PRECISION` (15) significant digits, so `0.1 M+ 0.2 M+ 0.3 M−`
  empties it, and a memory beyond `Number.MAX_SAFE_INTEGER` gives `Error` and keeps the old value.
  AC and the error state keep the memory, and the memory keys do nothing in the error state
  (CC-5).
- `hasMemory(state)` selector (memory ≠ 0) for the UI's `M` indicator (CC-5).
- Unit and acceptance tests for the memory keys and `hasMemory`; the random-sequence property
  checks now include MC, MR, M+ and M− (CC-5).
- Calculator UI in `src/ui/`: `buttons.ts` declares the keypad (`BUTTONS`: label, action,
  aria-label, class and optional grid area) on a 4-column grid (MC MR M− M+ / AC CE ⌫ ÷ / 7 8 9 × /
  4 5 6 − / 1 2 3 + / ± 0 . % / a full-width `=`); `render.ts` builds the DOM once
  (`createCalculatorView`), and `render(root, state)` updates the display, the `M` memory indicator
  and the pending operator key (`is-active` class and `aria-pressed="true"` until the next operand
  is entered); `mount.ts` (`mountCalculator`) holds the state and runs the dispatch loop with one
  delegated click listener on the keypad (CC-6).
- `src/style.css`: centred calculator card, distinct colours for digit, operator, function, memory
  and equals keys, a right-aligned monospace display whose font shrinks with the value's length so
  15-character results such as `-1.23456789e+20` fit on one line, and a layout that works down to
  a 320px-wide viewport (CC-6).
- Accessibility: every key is a `<button type="button">` with an `aria-label` (`divide`,
  `clear all`, ...), and the display is a polite live region (`role="status"`,
  `aria-live="polite"`) (CC-6).
- DOM tests in `src/ui/ui.test.ts` (jsdom): key clicks, the display, the memory indicator, the
  pending operator highlight, display sizing and the button definitions (CC-6).
- Stylesheet and long-result scaling tests in `src/ui/style.test.ts`: checks CSS rules for
  single-line display clipping, container-query font sizing, narrow viewports down to 320px,
  key category colours, and `--display-chars` updates for long exponent results (CC-6).
- Keyboard support in `src/ui/keyboard.ts`: `KEY_BINDINGS` maps `KeyboardEvent.key` values to
  keypad buttons (`0`–`9`; `.` and `,` decimal; `+ - * /`; `Enter` and `=` equals;
  `Backspace`; `Escape` AC; `Delete` CE; `%`; `F9` and `_` ±), with `keyToButtonId`,
  `keyToAction` and `hasShortcutModifier`. `createKeydownHandler(calculator)` dispatches the
  button's action, prevents the key's default action and highlights the button for
  `KEY_FLASH_MS` (150 ms) with the `is-key-pressed` class. It ignores keys held with Ctrl, Meta
  or Alt, keys typed into text fields, IME composition, and `Enter` on a focused button or link,
  which the browser already activates (CC-7).
- `src/main.ts` registers one `keydown` listener on `document` (CC-7).
- Key-press feedback in `src/style.css`: `.key.is-key-pressed` looks like a clicked key
  (brighter and pushed down; no movement with reduced motion) (CC-7).
- Tests for the key mapping and for keyboard input in the DOM (`src/ui/keyboard.test.ts`), the
  document listener in `src/main.test.ts`, and the focus and key-press styles in
  `src/ui/style.test.ts` (CC-7).
- `src/readme.test.ts`: keeps `README.md` in step with the code. It checks that the scripts table
  lists exactly the scripts in `package.json`, that the keyboard shortcut table covers every key in
  `KEY_BINDINGS` and names the keypad key it presses, and runs every worked example in the README's
  Behaviour section through the engine (CC-8).

### Changed

- The engine formats every computed or settled value with `formatNumber`, and results whose
  magnitude exceeds `Number.MAX_SAFE_INTEGER` now put the calculator in the `Error` state, like
  non-finite ones (CC-3).
- Only the memory actions are still no-ops in `reduce` (CC-4).
- `src/main.ts` now loads `style.css` and mounts the calculator into `#app` instead of the
  "Calculator — Coming soon." placeholder; the entry-point and smoke tests now check for the
  calculator (CC-6).
- `clearAll` and the error state now keep the memory instead of resetting to a blank state, so
  AC returns `initialState` only when the memory is empty (CC-5).
- A mouse or touch click on a key no longer leaves the focus on it, so a later `Enter` means `=`
  instead of pressing that key again; keyboard users keep their focus (CC-7).
- The `:focus-visible` ring on keys is raised above the neighbouring keys so none of them covers
  it (CC-7).
- `README.md` reorganised as user and contributor documentation: a feature list, requirements,
  every npm script, keyboard shortcuts (with the keypad key each one presses), behaviour notes with
  worked examples (immediate execution such as `2 + 3 × 4 =` giving `20`, repeated `=`, percent,
  12-digit precision, the error state, editing and memory), the engine/UI split with the dispatch
  flow, and a step-by-step guide to adding a new action (CC-8).
- Change the `=` key colour from green to red: `--equals-bg` in `src/style.css` is now `#c62828`
  instead of `#22774a`, keeping white text at about 5.6:1 contrast (WCAG AA). New tests in
  `src/ui/style.test.ts` check that the colour is red and that its text contrast is at least
  4.5:1 (CC-9).

### Removed

- `toDisplay` from `src/engine/calculator.ts`; use `formatNumber` from `src/engine/format.ts`
  instead. `ERROR_DISPLAY` now lives in `format.ts` and is still re-exported by
  `calculator.ts` (CC-3).
