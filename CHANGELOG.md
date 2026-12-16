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

### Changed

- The engine formats every computed or settled value with `formatNumber`, and results whose
  magnitude exceeds `Number.MAX_SAFE_INTEGER` now put the calculator in the `Error` state, like
  non-finite ones (CC-3).
- Only the memory actions are still no-ops in `reduce` (CC-4).

### Removed

- `toDisplay` from `src/engine/calculator.ts`; use `formatNumber` from `src/engine/format.ts`
  instead. `ERROR_DISPLAY` now lives in `format.ts` and is still re-exported by
  `calculator.ts` (CC-3).
