# calculator1

A traditional (pocket-style) calculator that runs in the browser, built with Vite and vanilla
TypeScript. It works with the mouse, touch and the keyboard, and all of its arithmetic lives in a
pure, fully unit-tested engine that knows nothing about the DOM.

## Features

- Digit and decimal entry, up to 12 digits per number.
- The four basic operations `+ − × ÷` with **immediate execution**, like a physical calculator.
- `=` with **repeated equals** (`5 + 3 = = =` keeps adding 3).
- **AC** (clear all), **CE** (clear entry), **⌫** (backspace), **±** (sign toggle) and **%**
  (percent, with pocket-calculator semantics).
- **Memory**: MC, MR, M+ and M−, with an `M` indicator on the display.
- **12-significant-digit display** that hides float noise (`0.1 + 0.2` shows `0.3`) and switches to
  exponent notation for very large or very small values.
- An `Error` state for division by zero and results that are too large.
- Full **keyboard support** with on-screen key feedback, visible focus rings and screen-reader
  friendly markup.
- Responsive layout down to a 320px-wide viewport.

## Requirements

- **Node.js 22.22.2 or later on the 22.x line, 24.15.0 or later on the 24.x line, or 26+.** Node 18
  and 20 are not enough: the dev dependencies in `package-lock.json` (jsdom, Vitest and ESLint)
  declare these minimums in their `engines` fields. `package.json` has no `engines` field, so npm
  will not warn you; older Node versions may fail on `npm install` or at run time.
- npm (ships with Node).
- A current evergreen browser (Chrome, Edge, Firefox or Safari) to use the calculator.

## Getting started

```sh
npm install      # or `npm ci` for a clean, lockfile-exact install
npm run dev      # start the Vite dev server, then open the URL it prints
```

To build and check the production bundle:

```sh
npm run build    # type-check, then bundle into dist/
npm run preview  # serve dist/ locally
```

## Scripts

Every script defined in `package.json`:

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `npm run dev`        | Start the Vite dev server with hot reload.                           |
| `npm run build`      | Type-check with `tsc --noEmit` (tests included), then build `dist/`. |
| `npm run preview`    | Serve the production build from `dist/` locally.                     |
| `npm test`           | Run the Vitest test suite once (jsdom environment).                  |
| `npm run test:watch` | Run Vitest in watch mode, re-running tests as files change.          |
| `npm run lint`       | Lint the project with ESLint (typescript-eslint recommended rules).  |
| `npm run format`     | Format all files with Prettier (writes changes).                     |

To check formatting without changing files, run `npx prettier --check .`.

## Using the calculator

### Keypad

```
MC  MR  M−  M+
AC  CE  ⌫   ÷
7   8   9   ×
4   5   6   −
1   2   3   +
±   0   .   %
=  (full width)
```

The pending operator key stays highlighted until you start typing the next number, and an `M`
appears on the display while the memory holds a value other than `0`.

### Keyboard shortcuts

| Key            | Keypad key | Does                                                      |
| -------------- | ---------- | --------------------------------------------------------- |
| `0`–`9`        | `0`–`9`    | Type a digit.                                             |
| `.` or `,`     | `.`        | Type the decimal point (`,` for decimal-comma keyboards). |
| `+`            | `+`        | Add.                                                      |
| `-`            | `−`        | Subtract.                                                 |
| `*`            | `×`        | Multiply.                                                 |
| `/`            | `÷`        | Divide.                                                   |
| `Enter` or `=` | `=`        | Equals.                                                   |
| `Backspace`    | `⌫`        | Delete the last typed digit.                              |
| `Delete`       | `CE`       | Clear the current entry.                                  |
| `Escape`       | `AC`       | Clear everything except the memory.                       |
| `%`            | `%`        | Percent.                                                  |
| `F9` or `_`    | `±`        | Toggle the sign.                                          |

- The memory keys (MC, MR, M+, M−) have no keyboard shortcut; use the mouse, touch or `Tab` to
  reach them.
- `F9` is the sign key of the Windows calculator; `_` (Shift+`-` on most layouts) is there for
  laptops whose function keys need `Fn`. Plain `-` always subtracts.
- Shift is allowed, so `+`, `*`, `%` and `_` work on layouts where they need it. Keys held with
  Ctrl, Meta (Cmd) or Alt are ignored, so browser shortcuts such as Ctrl+C and Cmd+R keep working.
- The shortcuts work wherever the focus is on the page, except in text fields. Their default browser
  action is prevented (so `/` does not open quick-find), and the matching key on screen flashes
  briefly.
- `Tab` moves through the keys, which show a visible focus ring. `Enter` or `Space` on a focused
  key presses that key once. After a mouse or touch click the key does not keep the focus, so a
  later `Enter` means `=`.

### Accessibility

Every key is a `<button>` with an `aria-label` (`divide`, `clear all`, ...); the operator keys carry
`aria-pressed="true"` while their operation is pending. The display is a polite live region
(`role="status"`, `aria-live="polite"`), so screen readers announce each new value. Its font shrinks
so that long values such as `-1.23456789e+20` fit on one line.

## Behaviour

Keys in the examples below are separated by spaces; `200` means typing `2`, `0`, `0`. Every example
in this section is checked against the engine by `src/readme.test.ts`.

### Immediate execution

Each operator applies the pending operation before it takes effect, exactly like a pocket
calculator. There is no operator precedence: `2 + 3 × 4 =` gives `20` (`2 + 3` is computed as soon
as `×` is pressed, then `5 × 4`), not `14`.

| Keys            | Display | Why                                                              |
| --------------- | ------- | ---------------------------------------------------------------- |
| `2 + 3 × 4 =`   | `20`    | `(2 + 3) × 4`: operations run left to right as they are entered. |
| `2 + 3 ×`       | `5`     | Pressing `×` already shows the intermediate result.              |
| `5 + × 3 =`     | `15`    | Two operators in a row: the second replaces the first.           |
| `5 + =`         | `10`    | With no second number, `=` reuses the number on the display.     |
| `2 × 3 = + 1 =` | `7`     | An operator after `=` continues from the result.                 |
| `2 × 3 = 4 =`   | `4`     | A digit after `=` starts a new calculation.                      |

### Repeated equals

Pressing `=` again repeats the last operation, with the same operator and second number, on the
value shown.

| Keys          | Display | Why                                    |
| ------------- | ------- | -------------------------------------- |
| `5 + 3 = = =` | `14`    | `8`, then `11`, then `14`.             |
| `10 − 2 = =`  | `6`     | `8`, then `6`.                         |
| `2 × 3 = =`   | `18`    | `6`, then `18`: multiplies by 3 again. |

### Percent

`%` turns the number on the display into a percentage, and what it is a percentage _of_ depends on
the pending operator:

- With `+` or `−` pending, `a + b %` means `a + (a × b / 100)`: b percent of a. `200 + 10 %`
  shows `20`, and `=` then gives `220`.
- With `×` or `÷` pending, `a × b %` means `a × (b / 100)`.
- With nothing pending, `x %` gives `x / 100`.

| Keys           | Display | Why                          |
| -------------- | ------- | ---------------------------- |
| `200 + 10 %`   | `20`    | 10% of 200.                  |
| `200 + 10 % =` | `220`   | Add 10%.                     |
| `200 − 10 % =` | `180`   | Take 10% off.                |
| `50 × 10 % =`  | `5`     | `50 × 0.1`.                  |
| `200 ÷ 50 % =` | `400`   | `200 ÷ 0.5`.                 |
| `50 %`         | `0.5`   | Nothing pending: `50 / 100`. |

### Precision and the 12-digit display

- You can type at most **12 digits** per number (the decimal point and sign do not count); further
  digits are ignored.
- Results are rounded to **12 significant digits** for display, which hides binary float noise.
  The engine keeps full precision internally between steps, so chained operations do not pile up
  rounding errors.
- Numbers whose integer part needs more than 12 digits, and non-zero numbers smaller than `1e-9`,
  are shown in exponent notation. Trailing zeros are trimmed, and `-0` shows as `0`.
- Results larger in magnitude than `Number.MAX_SAFE_INTEGER` (9,007,199,254,740,991) are errors,
  because beyond it a double can no longer hold every integer exactly.
- The memory keeps 15 significant digits, so `0.1 M+ 0.2 M+ 0.3 M−` empties it exactly.

| Keys                      | Display             | Why                                         |
| ------------------------- | ------------------- | ------------------------------------------- |
| `0.1 + 0.2 =`             | `0.3`               | Float noise (`0.30000000000000004`) hidden. |
| `2 ÷ 3 =`                 | `0.666666666667`    | Rounded to 12 significant digits.           |
| `1 ÷ 3 × 3 =`             | `1`                 | Full precision is kept between steps.       |
| `1234567890123`           | `123456789012`      | The 13th digit is ignored.                  |
| `999999999999 × 1000 =`   | `9.99999999999e+14` | Integer part longer than 12 digits.         |
| `1 ÷ 1000000000 ÷ 1000 =` | `1e-12`             | Smaller than `1e-9`.                        |

### Errors

Division by zero and results beyond the limit above show `Error`. In the error state every key is
ignored except **AC**, which resets the calculator, and a **digit**, which starts a new calculation
with that digit. The memory survives an error (and AC), but the memory keys do nothing until the
error is cleared.

| Keys                     | Display | Why                                    |
| ------------------------ | ------- | -------------------------------------- |
| `5 ÷ 0 =`                | `Error` | Division by zero.                      |
| `99999999 × 99999999 =`  | `Error` | Larger than `Number.MAX_SAFE_INTEGER`. |
| `5 ÷ 0 = + . ± % ⌫ CE =` | `Error` | Every other key is ignored.            |
| `5 ÷ 0 = 7`              | `7`     | A digit starts afresh.                 |
| `5 ÷ 0 = AC`             | `0`     | AC resets.                             |

### Editing, clearing and memory

| Keys               | Display | Why                                                      |
| ------------------ | ------- | -------------------------------------------------------- |
| `123 ⌫`            | `12`    | ⌫ removes the last typed digit (results are left alone). |
| `5 + 3 CE 4 =`     | `9`     | CE clears only the current entry; `5 +` is kept.         |
| `5 + 3 AC`         | `0`     | AC clears the whole calculation (but not the memory).    |
| `5 ± × 2 =`        | `-10`   | ± toggles the sign of the number on the display.         |
| `5 M+ 3 M+ AC MR`  | `8`     | M+ adds the display to the memory; MR recalls it.        |
| `10 M+ 4 M− MC MR` | `0`     | M− subtracts from the memory; MC empties it.             |
| `10 M+ 5 + MR =`   | `15`    | MR with an operator pending supplies the second number.  |

## Project layout

```
index.html           # page shell with the <div id="app"> mount point; loads /src/main.ts
src/
  main.ts            # entry point: loads style.css, mounts the calculator into #app, adds keydown
  style.css          # calculator card, keypad colours, display that shrinks long values to fit
  engine/            # pure calculation logic: no DOM, no side effects
    types.ts         # Operator, Digit, Action (discriminated union) and CalculatorState
    calculator.ts    # reducer: initialState, reduce(state, action) => new state, hasMemory
    format.ts        # formatNumber: number -> display text (12 significant digits, exponent form)
  ui/                # browser layer: turns input into Actions and state into DOM
    buttons.ts       # BUTTONS: declarative keypad (id, label, action, aria-label, class, grid area)
    render.ts        # createCalculatorView() builds the DOM; render(root, state) updates it
    mount.ts         # mountCalculator(): holds the state, dispatch loop, click delegation
    keyboard.ts      # KEY_BINDINGS, keyToAction(); createKeydownHandler() for document keydown
  *.test.ts          # Vitest tests, co-located with the source
vite.config.ts       # Vite config plus the Vitest block (jsdom, src/**/*.test.ts)
tsconfig.json        # strict TypeScript, ES2020 target, DOM libs, bundler resolution
eslint.config.js     # ESLint flat config (@eslint/js + typescript-eslint + prettier)
.prettierrc          # Prettier settings (single quotes, trailing commas, width 100, LF)
```

### Engine vs UI

The **engine** (`src/engine/`) is a pure reducer: `reduce(state, action)` takes an immutable
`CalculatorState` and an `Action` and returns the next state (the same object when nothing changes).
It never touches the DOM, so it is tested exhaustively on its own, including immutability checks on
frozen states and random key sequences.

The **UI** (`src/ui/`) only translates. Every input, whether a click or a key press, ends up as the
`Action` of a keypad button and goes through one dispatch path:

```
click on a key ──────────┐
                         ├─> Action ─> reduce(state, action) ─> new state ─> render(root, state)
physical key ─> button ──┘
```

`keyboard.ts` maps a key to a button id rather than straight to an action, so a key always does
exactly what its on-screen button does, and the handler knows which button to flash.

### Adding a new action

Say you want a new key, such as `x²`:

1. **Declare it** in `src/engine/types.ts`: add a member to the `Action` union, e.g.
   `| { type: 'square' }`.
2. **Handle it** in `src/engine/calculator.ts`: add a `case` to the `switch` in `reduce` that calls a
   new function. The `default` branch has a `never` exhaustiveness check, so `npm run build` fails
   until you do. Follow the existing actions:
   - return the same state object when nothing changes, and never mutate `state`;
   - return `state` unchanged when `state.error` is set (only digits and AC leave the error state);
   - format displayed numbers with `formatNumber`, and use `isWithinLimits`/`enterError` for results
     that may overflow;
   - a computed value that replaces the display should go through `showValue`, so it becomes the
     second number when an operator is pending.
3. **Test the engine** in `src/engine/calculator.test.ts` (and `calculator.acceptance.test.ts` for
   full key sequences; add the action to the random-sequence property checks there).
4. **Add a button** in `src/ui/buttons.ts`: add a `key(id, label, ariaLabel, kind, action)` entry to
   `BUTTONS` where it belongs in the 4-column grid. Then update the layout tests in
   `src/ui/ui.test.ts` (the list of action types every button must cover, and the grid shape) and,
   if the grid gains a row, the keypad sketch in this README and in `buttons.ts`.
5. **Bind a key** (optional) in `KEY_BINDINGS` in `src/ui/keyboard.ts`, mapping the
   `KeyboardEvent.key` value to the new button's id. Update `src/ui/keyboard.test.ts` and the
   keyboard shortcut table above; `src/readme.test.ts` fails until the table matches the bindings.
6. **Render** any new state: if the action adds state that should be visible (like the `M`
   indicator), update `render` in `src/ui/render.ts` and its tests.
7. **Document** it: add the behaviour to this README and an entry to `CHANGELOG.md`.

Run `npm test`, `npm run build`, `npm run lint` and `npx prettier --check .` before you finish.

## Conventions

- **Tests** live next to the code they cover as `src/**/*.test.ts`. Only files matching that
  pattern are picked up by Vitest.
- **Formatting** is owned by Prettier; ESLint's stylistic rules are turned off with
  `eslint-config-prettier`, so the two never disagree.
- **Line endings** are LF everywhere (`.gitattributes` and `.prettierrc` both enforce it), including
  on Windows checkouts.
- `tsc --noEmit` runs as part of `npm run build` and type-checks test files too, so a type error in a
  test fails the build.
- **Changelog**: `CHANGELOG.md` follows Keep a Changelog; add entries under `[Unreleased]` with the
  task ID, e.g. `(CC-8)`.
