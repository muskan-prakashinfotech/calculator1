import { describe, expect, it } from 'vitest';
import { DISPLAY_PRECISION, ERROR_DISPLAY, formatNumber } from './format';

/** Number of significant digits in a formatted plain or exponent string. */
function significantDigits(text: string): number {
  const mantissa = text.split('e')[0];
  return mantissa.replace(/[^0-9]/g, '').replace(/^0+/, '').length;
}

describe('formatNumber', () => {
  describe('non-finite input', () => {
    it.each([Infinity, -Infinity, Number.NaN])('%s gives Error', (n) => {
      expect(formatNumber(n)).toBe(ERROR_DISPLAY);
      expect(formatNumber(n)).toBe('Error');
    });
  });

  describe('zero', () => {
    it('shows 0 for 0 and -0', () => {
      expect(formatNumber(0)).toBe('0');
      expect(formatNumber(-0)).toBe('0');
      expect(formatNumber(0 * -5)).toBe('0');
      expect(formatNumber(-1e-300 / 1e300)).toBe('0');
    });
  });

  describe('plain decimal', () => {
    it.each([
      [1, '1'],
      [19, '19'],
      [-3, '-3'],
      [3.5, '3.5'],
      [-3.5, '-3.5'],
      [100, '100'],
      [0.5, '0.5'],
      [1.25, '1.25'],
      [123456789012, '123456789012'],
      [-999999999999, '-999999999999'],
      [0.000001, '0.000001'],
      [0.0000001, '0.0000001'],
      [1e-9, '0.000000001'],
      [-1.5e-9, '-0.0000000015'],
    ])('%s gives %s', (n, expected) => {
      expect(formatNumber(n)).toBe(expected);
    });

    it('never uses the exponent form String() produces below 1e-6', () => {
      expect(String(1.5e-7)).toBe('1.5e-7');
      expect(formatNumber(1.5e-7)).toBe('0.00000015');
    });

    it('trims trailing zeros', () => {
      expect(formatNumber(2.5)).toBe('2.5');
      expect(formatNumber(1.1 * 1.1)).toBe('1.21');
      expect(formatNumber(10.0)).toBe('10');
    });
  });

  describe('float precision', () => {
    it('removes float noise (0.1 + 0.2 shows 0.3)', () => {
      expect(0.1 + 0.2).not.toBe(0.3);
      expect(formatNumber(0.1 + 0.2)).toBe('0.3');
      expect(formatNumber(0.3 - 0.1)).toBe('0.2');
      expect(formatNumber(1.1 * 3)).toBe('3.3');
      expect(formatNumber(0.7 + 0.1)).toBe('0.8');
    });

    it(`rounds to ${DISPLAY_PRECISION} significant digits`, () => {
      expect(formatNumber(1 / 3)).toBe('0.333333333333');
      expect(formatNumber(2 / 3)).toBe('0.666666666667');
      expect(formatNumber(-2 / 3)).toBe('-0.666666666667');
      expect(formatNumber(10 / 3)).toBe('3.33333333333');
      expect(formatNumber(Math.PI)).toBe('3.14159265359');
      expect(formatNumber(1234567.891234567)).toBe('1234567.89123');
    });

    it('keeps the significant digits of small numbers', () => {
      expect(formatNumber(1 / 3000000)).toBe('0.000000333333333333');
      expect(formatNumber(1e-8 / 3)).toBe('0.00000000333333333333');
    });

    it('rounds up into the next power of ten', () => {
      expect(formatNumber(0.9999999999999)).toBe('1');
      expect(formatNumber(99.99999999999999)).toBe('100');
      expect(formatNumber(9.999999999996e-10)).toBe('0.000000001');
    });

    it('never shows more than 12 significant digits', () => {
      for (const n of [1 / 7, 22 / 7, 1e6 / 7, 1e11 / 7, 1e-5 / 7, 1e20 / 7, 1e-12 / 7]) {
        expect(significantDigits(formatNumber(n))).toBeLessThanOrEqual(DISPLAY_PRECISION);
        expect(significantDigits(formatNumber(-n))).toBeLessThanOrEqual(DISPLAY_PRECISION);
      }
    });
  });

  describe('exponent notation', () => {
    it.each([
      [1e20, '1e+20'],
      [-1e20, '-1e+20'],
      [1e12, '1e+12'],
      [1234567890123, '1.23456789012e+12'],
      [1234567890000000, '1.23456789e+15'],
      [1.5e300, '1.5e+300'],
      [Number.MAX_SAFE_INTEGER, '9.00719925474e+15'],
      [Number.MAX_VALUE, '1.79769313486e+308'],
    ])('large value %s gives %s', (n, expected) => {
      expect(formatNumber(n)).toBe(expected);
    });

    it('switches when the integer part needs more than 12 digits', () => {
      expect(formatNumber(999999999999)).toBe('999999999999');
      expect(formatNumber(-999999999999)).toBe('-999999999999');
      expect(formatNumber(1000000000000)).toBe('1e+12');
      expect(formatNumber(-1000000000000)).toBe('-1e+12');
      // Rounding to 12 digits carries into a 13th integer digit.
      expect(formatNumber(999999999999.9)).toBe('1e+12');
      expect(formatNumber(-999999999999.9)).toBe('-1e+12');
    });

    it.each([
      [9.99e-10, '9.99e-10'],
      [9.99999999999e-10, '9.99999999999e-10'],
      [1e-15, '1e-15'],
      [-2.5e-12, '-2.5e-12'],
      [1 / 3e12, '3.33333333333e-13'],
      [5e-324, '4.94065645841e-324'],
    ])('tiny value %s gives %s', (n, expected) => {
      expect(formatNumber(n)).toBe(expected);
    });

    it('uses plain decimal from 1e-9 upwards', () => {
      expect(formatNumber(1e-9)).toBe('0.000000001');
      expect(formatNumber(-1e-9)).toBe('-0.000000001');
      expect(formatNumber(9.999999999e-10)).toBe('9.999999999e-10');
    });
  });
});
