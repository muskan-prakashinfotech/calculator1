import { describe, expect, it } from 'vitest';
import readme from '../README.md?raw';
import packageJsonRaw from '../package.json?raw';
import { hasMemory, initialState, reduce } from './engine/calculator';
import type { CalculatorState } from './engine/types';
import { BUTTONS, findButton, type ButtonDefinition } from './ui/buttons';
import { KEY_BINDINGS } from './ui/keyboard';

/**
 * Keeps README.md in step with the code: the scripts table with package.json, the keyboard table
 * with KEY_BINDINGS, and every worked example in the Behaviour section with the engine.
 */

/** The text under the heading `## name` (or `### name`), up to the next heading of that level. */
function section(heading: string): string {
  const lines = readme.split('\n');
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start === -1) throw new Error(`README has no heading "${heading}"`);
  const level = heading.indexOf(' ');
  const nextHeading = new RegExp(`^#{1,${level}} `);
  const end = lines.findIndex((line, index) => index > start && nextHeading.test(line));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

/** The body rows of the Markdown tables in `text` (header and separator rows skipped). */
function bodyRows(text: string): string[][] {
  const rows: string[][] = [];
  let inTable = false;
  let sawSeparator = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line.startsWith('|')) {
      inTable = false;
      sawSeparator = false;
      continue;
    }
    if (!inTable) {
      inTable = true; // header row
      continue;
    }
    if (!sawSeparator) {
      sawSeparator = true; // |---|---|
      continue;
    }
    rows.push(
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    );
  }
  return rows;
}

/** The backticked values in a cell, with `` `a`–`b` `` ranges of digits expanded. */
function codeValues(cell: string): string[] {
  const values: string[] = [];
  const pattern = /`([^`]+)`(?:–`([^`]+)`)?/g;
  for (const match of cell.matchAll(pattern)) {
    const [, from, to] = match;
    if (to === undefined) {
      values.push(from);
    } else {
      for (let digit = Number(from); digit <= Number(to); digit += 1) values.push(String(digit));
    }
  }
  return values;
}

const BUTTONS_BY_LABEL = new Map<string, ButtonDefinition>(BUTTONS.map((b) => [b.label, b]));

/** The keypad buttons for a space-separated key sequence; `200` stands for `2 0 0`. */
function keysOf(sequence: string): ButtonDefinition[] {
  return sequence
    .split(' ')
    .filter((token) => token !== '')
    .flatMap((token) => {
      const whole = BUTTONS_BY_LABEL.get(token);
      if (whole !== undefined) return [whole];
      return [...token].map((char) => {
        const button = BUTTONS_BY_LABEL.get(char);
        if (button === undefined) throw new Error(`unknown key "${token}" in "${sequence}"`);
        return button;
      });
    });
}

function press(sequence: string): CalculatorState {
  return keysOf(sequence).reduce((state, button) => reduce(state, button.action), initialState);
}

describe('README: scripts', () => {
  const pkg = JSON.parse(packageJsonRaw) as { scripts: Record<string, string> };
  const rows = bodyRows(section('## Scripts'));

  it('lists every npm script in package.json, each with an explanation', () => {
    const documented = new Map(rows.map(([command, explanation]) => [command, explanation]));
    for (const name of Object.keys(pkg.scripts)) {
      const command = name === 'test' ? '`npm test`' : `\`npm run ${name}\``;
      expect(documented.has(command), `${command} is not in the scripts table`).toBe(true);
      const explanation = documented.get(command) ?? '';
      expect(explanation, `${command} has no explanation`).toMatch(/\w/);
      expect(explanation, `${command} explanation is not one-line`).not.toContain('\n');
    }
  });

  it('lists no script that package.json lacks', () => {
    for (const [command] of rows) {
      const name = /^`npm (?:run )?([^`]+)`$/.exec(command)?.[1];
      expect(name, `unexpected row ${command}`).toBeDefined();
      expect(pkg.scripts, command).toHaveProperty(name as string);
    }
  });
});

describe('README: keyboard shortcuts', () => {
  const rows = bodyRows(section('### Keyboard shortcuts'));

  it('has one row per binding group, and every key in KEY_BINDINGS appears exactly once', () => {
    const keys = rows.flatMap(([keyCell]) => codeValues(keyCell));
    expect([...keys].sort()).toEqual(Object.keys(KEY_BINDINGS).sort());
  });

  it('names the keypad key each physical key presses', () => {
    for (const [keyCell, buttonCell, description] of rows) {
      const keys = codeValues(keyCell);
      const labels = codeValues(buttonCell);
      expect(description, keyCell).toMatch(/\w/);
      keys.forEach((key, index) => {
        // Either one label for the whole row, or one label per key (the `0`–`9` row).
        const label = labels.length === keys.length ? labels[index] : labels[0];
        expect(labels.length === 1 || labels.length === keys.length, keyCell).toBe(true);
        expect(findButton(KEY_BINDINGS[key])?.label, `${key} should press ${label}`).toBe(label);
      });
    }
  });

  it('says the memory keys have no shortcut, as KEY_BINDINGS leaves them unbound', () => {
    const memoryIds = BUTTONS.filter((b) => b.action.type.startsWith('memory')).map((b) => b.id);
    expect(memoryIds).toHaveLength(4);
    for (const id of memoryIds) expect(Object.values(KEY_BINDINGS)).not.toContain(id);
    expect(section('### Keyboard shortcuts')).toMatch(/memory keys .* have no keyboard shortcut/);
  });
});

describe('README: behaviour examples', () => {
  const examples = bodyRows(section('## Behaviour')).map(([keys, display]) => {
    const [sequence] = codeValues(keys);
    const [expected] = codeValues(display);
    return [sequence, expected] as const;
  });

  it('explains immediate execution with 2 + 3 × 4 = 20', () => {
    expect(section('### Immediate execution')).toContain('`2 + 3 × 4 =` gives `20`');
    expect(press('2 + 3 × 4 =').display).toBe('20');
  });

  it('has worked examples, each a key sequence and a display value', () => {
    expect(examples.length).toBeGreaterThanOrEqual(20);
    for (const [sequence, expected] of examples) {
      expect(sequence).toBeDefined();
      expect(expected).toBeDefined();
    }
  });

  it.each(examples)('%s shows %s', (sequence, expected) => {
    expect(press(sequence).display).toBe(expected);
  });

  it('verifies the inline memory-precision example empties memory', () => {
    const inlineSequence = '0.1 M+ 0.2 M+ 0.3 M−';
    expect(section('### Precision and the 12-digit display')).toContain(`\`${inlineSequence}\``);
    expect(hasMemory(press(inlineSequence))).toBe(false);
  });
});

describe('README: required sections and keypad overview', () => {
  it.each([
    '## Features',
    '## Requirements',
    '## Getting started',
    '## Scripts',
    '### Keypad',
    '### Keyboard shortcuts',
    '## Behaviour',
    '### Immediate execution',
    '### Repeated equals',
    '### Percent',
    '### Precision and the 12-digit display',
    '### Errors',
    '## Project layout',
    '### Engine vs UI',
    '### Adding a new action',
  ])('includes the %s section with content', (heading) => {
    expect(section(heading)).toMatch(/\w/);
  });

  it('documents Node.js requirements and npm install', () => {
    expect(section('## Requirements')).toMatch(/Node\.js/);
    expect(section('## Getting started')).toContain('npm install');
  });

  it('shows the keypad labels in the same order as BUTTONS', () => {
    const codeBlock = /```\r?\n([\s\S]*?)```/.exec(section('### Keypad'))?.[1] ?? '';
    const tokens = codeBlock
      .replace('(full width)', '')
      .trim()
      .split(/\s+/)
      .filter((token) => token !== '');
    expect(tokens).toEqual(BUTTONS.map((button) => button.label));
  });
});
