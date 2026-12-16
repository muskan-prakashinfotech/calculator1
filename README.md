# calculator1

A traditional (pocket-style) calculator that runs in the browser, built with Vite and vanilla
TypeScript.

> **Status:** the calculator works with the mouse (or touch). The calculation engine
> (`src/engine/`) handles digit entry, `+ − × ÷`, `=` (including repeated `=`), AC, CE,
> backspace, ±, % and the memory keys (MC, MR, M+, M−; AC keeps the memory), and formats results
> to 12 significant digits (`0.1 + 0.2` shows `0.3`). The page (`src/ui/`) shows a display with an
> `M` memory indicator and a 4-column keypad; the pending operator key stays highlighted until the
> next operand is entered. Physical-keyboard input is not wired up yet.

## Keypad

```
MC  MR  M−  M+
AC  CE  ⌫   ÷
7   8   9   ×
4   5   6   −
1   2   3   +
±   0   .   %
=  (full width)
```

Every key is a `<button>` with an `aria-label` (`divide`, `clear all`, ...); the operator keys
carry `aria-pressed="true"` while their operation is pending. The display is a polite live region
(`role="status"`, `aria-live="polite"`), and its font shrinks so that long values such as
`-1.23456789e+20` fit on one line, down to a 320px-wide viewport.

## Requirements

- **Node.js 22.22.2 or later on the 22.x line, 24.15.0 or later on the 24.x line, or 26+.**
  These minimums come from the dev dependencies in `package-lock.json` (jsdom, Vitest and ESLint
  set the tightest `engines` ranges). Older Node versions may fail on `npm install` or at run time.
- npm (ships with Node).

## Getting started

```sh
npm install      # or `npm ci` for a clean, lockfile-exact install
npm run dev      # start the Vite dev server, then open the URL it prints
```

## Scripts

| Command              | What it does                                                  |
| -------------------- | ------------------------------------------------------------- |
| `npm run dev`        | Start the Vite dev server with hot reload.                    |
| `npm run build`      | Type-check with `tsc --noEmit`, then build to `dist/`.        |
| `npm run preview`    | Serve the production build from `dist/` locally.              |
| `npm test`           | Run the Vitest test suite once (jsdom environment).           |
| `npm run test:watch` | Run Vitest in watch mode.                                     |
| `npm run lint`       | Lint the project with ESLint (typescript-eslint recommended). |
| `npm run format`     | Format all files with Prettier (writes changes).              |

To check formatting without changing files, run `npx prettier --check .`.

## Project layout

```
index.html           # page shell with the <div id="app"> mount point; loads /src/main.ts
src/
  main.ts            # entry point: loads style.css and mounts the calculator into #app
  style.css          # calculator card, keypad colours, display that shrinks long values to fit
  engine/
    types.ts         # Operator, Action (discriminated union) and CalculatorState
    calculator.ts    # pure reducer: initialState, reduce(state, action) => new state, hasMemory
    format.ts        # formatNumber: number -> display text (12 significant digits, exponent form)
  ui/
    buttons.ts       # BUTTONS: declarative keypad (label, action, aria-label, class, grid area)
    render.ts        # createCalculatorView() builds the DOM; render(root, state) updates it
    mount.ts         # mountCalculator(): holds the state, dispatch loop, click delegation
  *.test.ts          # Vitest tests, co-located with the source
vite.config.ts       # Vite config plus the Vitest block (jsdom, src/**/*.test.ts)
tsconfig.json        # strict TypeScript, ES2020 target, DOM libs, bundler resolution
eslint.config.js     # ESLint flat config (@eslint/js + typescript-eslint + prettier)
.prettierrc          # Prettier settings (single quotes, trailing commas, width 100, LF)
```

## Conventions

- **Tests** live next to the code they cover as `src/**/*.test.ts`. Only files matching that
  pattern are picked up by Vitest.
- **Formatting** is owned by Prettier; ESLint's stylistic rules are turned off with
  `eslint-config-prettier`, so the two never disagree.
- **Line endings** are LF everywhere (`.gitattributes` and `.prettierrc` both enforce it), including
  on Windows checkouts.
- `tsc --noEmit` runs as part of `npm run build` and type-checks test files too, so a type error in a
  test fails the build.
