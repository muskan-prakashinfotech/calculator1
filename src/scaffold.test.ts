import { describe, expect, it } from 'vitest';
import packageJsonRaw from '../package.json?raw';
import tsconfigRaw from '../tsconfig.json?raw';
import prettierrcRaw from '../.prettierrc?raw';
import gitignoreRaw from '../.gitignore?raw';
import indexHtmlRaw from '../index.html?raw';
import viteConfigRaw from '../vite.config.ts?raw';
import eslintConfigRaw from '../eslint.config.js?raw';

interface PackageJson {
  type?: string;
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
}

interface TsConfig {
  compilerOptions: {
    strict?: boolean;
    target?: string;
    lib?: string[];
  };
}

describe('project scaffold', () => {
  const pkg = JSON.parse(packageJsonRaw) as PackageJson;

  it('package.json defines the required scripts', () => {
    expect(pkg.scripts).toMatchObject({
      dev: 'vite',
      build: 'tsc --noEmit && vite build',
      preview: 'vite preview',
      test: 'vitest run',
      'test:watch': 'vitest',
      lint: 'eslint .',
      format: 'prettier --write .',
    });
  });

  it('package.json declares the required dev dependencies', () => {
    for (const dep of [
      'vite',
      'typescript',
      'vitest',
      'jsdom',
      'eslint',
      'typescript-eslint',
      'prettier',
    ]) {
      expect(pkg.devDependencies, `missing devDependency ${dep}`).toHaveProperty(dep);
    }
  });

  it('package.json is an ES module package', () => {
    expect(pkg.type).toBe('module');
  });

  it('tsconfig.json is strict, targets ES2020 and includes DOM libs', () => {
    const tsconfig = JSON.parse(tsconfigRaw) as TsConfig;
    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(tsconfig.compilerOptions.target).toBe('ES2020');
    expect(tsconfig.compilerOptions.lib).toContain('DOM');
  });

  it('vite.config.ts configures Vitest with jsdom and src/**/*.test.ts', () => {
    expect(viteConfigRaw).toMatch(/environment:\s*'jsdom'/);
    expect(viteConfigRaw).toContain("'src/**/*.test.ts'");
  });

  it('the test environment is jsdom', () => {
    expect(typeof window).toBe('object');
    expect(typeof document.createElement).toBe('function');
  });

  it('eslint.config.js uses typescript-eslint recommended config', () => {
    expect(eslintConfigRaw).toContain("from 'typescript-eslint'");
    expect(eslintConfigRaw).toContain('tseslint.configs.recommended');
  });

  it('.prettierrc is valid JSON', () => {
    expect(() => JSON.parse(prettierrcRaw) as unknown).not.toThrow();
  });

  it('.gitignore excludes node_modules and dist', () => {
    const lines = gitignoreRaw.split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain('node_modules/');
    expect(lines).toContain('dist/');
  });

  it('index.html has #app and loads src/main.ts as a module', () => {
    const doc = new DOMParser().parseFromString(indexHtmlRaw, 'text/html');
    expect(doc.querySelector('div#app')).not.toBeNull();
    const script = doc.querySelector('script[type="module"]');
    expect(script?.getAttribute('src')).toBe('/src/main.ts');
  });
});
