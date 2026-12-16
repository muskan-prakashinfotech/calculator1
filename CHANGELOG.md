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
