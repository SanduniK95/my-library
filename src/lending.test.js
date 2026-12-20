// @vitest-environment jsdom
// Lending a book: tidying names, and which names the lend panel offers (lending.js).
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanName, lendNames, rememberName } from './lending.js';

describe('cleanName', () => {
  it('makes a name one tidy line, no longer than the online library allows', () => {
    expect(cleanName('  Amara \n  Okafor ')).toBe('Amara Okafor');
    expect(cleanName('x'.repeat(100))).toHaveLength(60);
    expect(cleanName(undefined)).toBe('');
    expect(cleanName(12)).toBe('');
  });
});

describe('lendNames: the names the lend panel offers', () => {
  beforeEach(() => localStorage.clear());

  it('starts with whoever has a book now, once each', () => {
    const books = [{ lentTo: 'Leo' }, { lentTo: '' }, {}, { lentTo: 'Amara' }, { lentTo: 'leo' }];
    expect(lendNames(books)).toEqual(['Leo', 'Amara']);
  });

  it('remembers people after their books are back, the latest first', () => {
    rememberName('Priya');
    rememberName('Mum');
    rememberName('priya');
    expect(lendNames([{ lentTo: 'Leo' }])).toEqual(['Leo', 'priya', 'Mum']);
  });

  it('offers at most eight', () => {
    for (let i = 0; i < 12; i++) rememberName(`Friend ${i}`);
    expect(lendNames([])).toHaveLength(8);
    expect(lendNames([])[0]).toBe('Friend 11');
  });

  it('copes with a damaged list on the device', () => {
    localStorage.setItem('my-library:lent-to', '{not json');
    expect(lendNames([{ lentTo: 'Leo' }])).toEqual(['Leo']);
  });
});
