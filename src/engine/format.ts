/** Text shown for a value that cannot be displayed, and in the calculator's error state. */
export const ERROR_DISPLAY = 'Error';

/** Number of significant digits a displayed number keeps. */
export const DISPLAY_PRECISION = 12;

/** At or above this magnitude the integer part needs more than 12 digits: exponent notation. */
const EXPONENT_ABOVE = 10 ** DISPLAY_PRECISION;

/** Non-zero numbers below this magnitude use exponent notation. */
const EXPONENT_BELOW = 1e-9;

/** Removes trailing zeros after a decimal point, and the point itself when nothing follows it. */
function trimFraction(text: string): string {
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
}

/**
 * Splits a positive finite number into scientific form with `DISPLAY_PRECISION` significant digits:
 * `abs ≈ d.ddddddddddd × 10^exponent`. `mantissa` is that `d.ddddddddddd` text (zero-padded).
 */
function decompose(abs: number): { mantissa: string; exponent: number } {
  const [mantissa, exponent] = abs.toExponential(DISPLAY_PRECISION - 1).split('e');
  return { mantissa, exponent: Number(exponent) };
}

/**
 * Plain decimal text for `1e-9 <= abs < 1e12`. It is built from the significant digits because
 * `String(n)` switches to exponent notation below `1e-6`.
 */
function toPlain(abs: number): string {
  const { mantissa, exponent } = decompose(abs);
  const digits = mantissa.replace('.', '');
  if (exponent >= 0) {
    const integerPart = digits.slice(0, exponent + 1);
    const fraction = digits.slice(exponent + 1);
    return trimFraction(fraction === '' ? integerPart : `${integerPart}.${fraction}`);
  }
  return trimFraction(`0.${'0'.repeat(-exponent - 1)}${digits}`);
}

/** Exponent notation with up to 12 significant digits and trailing zeros trimmed: `1.5e+20`. */
function toExponent(abs: number): string {
  const { mantissa, exponent } = decompose(abs);
  return `${trimFraction(mantissa)}e${exponent < 0 ? '-' : '+'}${Math.abs(exponent)}`;
}

/**
 * Converts a number to the text shown on the calculator display.
 *
 * - Non-finite input (`NaN`, `±Infinity`) gives `Error`.
 * - The value is rounded to 12 significant digits first, which hides float noise
 *   (`0.1 + 0.2` shows `0.3`).
 * - Values whose integer part needs more than 12 digits, and non-zero values below `1e-9`, use
 *   exponent notation (`1e+20`, `1.23456789012e-15`).
 * - Everything else is plain decimal with trailing zeros trimmed. `-0` shows as `0`.
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return ERROR_DISPLAY;

  const rounded = Number(n.toPrecision(DISPLAY_PRECISION));
  // Covers both 0 and -0.
  if (rounded === 0) return '0';

  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const useExponent = abs >= EXPONENT_ABOVE || abs < EXPONENT_BELOW;
  return sign + (useExponent ? toExponent(abs) : toPlain(abs));
}
