// Reading an ISBN from a scan or what was typed (isbn.js). A wrong answer here looks up the wrong
// book, or none at all.
import { describe, expect, it } from 'vitest';
import { normalizeIsbn } from './isbn.js';

describe('normalizeIsbn', () => {
  it('accepts a valid ISBN-13, with or without hyphens and spaces', () => {
    expect(normalizeIsbn('9780306406157')).toBe('9780306406157');
    expect(normalizeIsbn('978-0-306-40615-7')).toBe('9780306406157');
    expect(normalizeIsbn(' 978 0306 40615 7 ')).toBe('9780306406157');
  });

  it('turns a valid ISBN-10 into its ISBN-13', () => {
    expect(normalizeIsbn('0-306-40615-2')).toBe('9780306406157');
  });

  it('accepts an ISBN-10 ending in X, in either case', () => {
    expect(normalizeIsbn('080442957X')).toBe('9780804429573');
    expect(normalizeIsbn('080442957x')).toBe('9780804429573');
  });

  it('accepts 979 ISBNs', () => {
    expect(normalizeIsbn('9791090636071')).toBe('9791090636071');
  });

  it('rejects a wrong check digit', () => {
    expect(normalizeIsbn('9780306406158')).toBeNull();
    expect(normalizeIsbn('0306406153')).toBeNull();
    expect(normalizeIsbn('0306406159')).toBeNull();
    expect(normalizeIsbn('9780306406150')).toBeNull();
  });

  it('rejects barcodes that are not books, and the wrong length', () => {
    expect(normalizeIsbn('5012345678900')).toBeNull(); // a shop barcode (EAN-13)
    expect(normalizeIsbn('97803064061')).toBeNull();
    expect(normalizeIsbn('')).toBeNull();
    expect(normalizeIsbn(null)).toBeNull();
    expect(normalizeIsbn(undefined)).toBeNull();
  });

  it('takes a number as well as text', () => {
    expect(normalizeIsbn(9780306406157)).toBe('9780306406157');
  });
});
