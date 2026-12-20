// Saving your library to a file and reading it back (backup.js).
import { describe, expect, it } from 'vitest';
import { makeBackup, readBackup } from './backup.js';

// Every field a book can have.
const FULL = {
  id: 'b1',
  title: 'Dune',
  author: 'Frank Herbert',
  series: 'Dune',
  seriesNumber: '1',
  cover: 'data:image/jpeg;base64,AAAA',
  isbn: '9780441013593',
  read: true,
  list: 'wishlist',
  addedAt: 5,
  clues: ['A desert planet.', 'Spice is everything.'],
  cluesFor: 'Dune|Frank Herbert',
  lentTo: 'Amara',
};
const restore = (...books) => readBackup(JSON.stringify({ books }));

describe('a backup', () => {
  it('brings every field of a book back, its blind-date clues and who has it included', () => {
    expect(readBackup(makeBackup([FULL]))).toEqual([FULL]);
  });

  it('can also be a plain list of books', () => {
    expect(readBackup(JSON.stringify([FULL]))).toEqual([FULL]);
  });

  it('fills in what is missing', () => {
    const [b] = restore({ title: '  Emma ' });
    expect(b).toMatchObject({ title: 'Emma', author: '', cover: '', isbn: '', read: false, list: 'library' });
    expect(b.id).toBeTruthy();
    expect(b.addedAt).toBeGreaterThan(0);
    expect(b).not.toHaveProperty('clues');
  });

  it('skips entries without a title', () => {
    expect(restore(null, { title: ' ' }, { author: 'X' }, FULL).map((b) => b.title)).toEqual(['Dune']);
  });

  it.each([
    ['not a list', { clues: 'x' }],
    ['empty', { clues: [] }],
    ['not text', { clues: [1] }],
    ['too many', { clues: Array(7).fill('x') }],
    ['for no known book', { cluesFor: undefined }],
    ['for too long a name', { cluesFor: 'x'.repeat(1101) }],
  ])('leaves out clues the online library would refuse: %s', (_, odd) => {
    const [b] = restore({ ...FULL, ...odd });
    expect(b.title).toBe('Dune');
    expect(b).not.toHaveProperty('clues');
    expect(b).not.toHaveProperty('cluesFor');
  });

  it('keeps who has a book as one tidy line, and leaves it out when nobody has it', () => {
    expect(restore({ ...FULL, lentTo: '  Amara \n Okafor ' })[0].lentTo).toBe('Amara Okafor');
    expect(restore({ ...FULL, lentTo: 'x'.repeat(80) })[0].lentTo).toHaveLength(60);
    for (const nobody of ['', '  ', 7, null]) expect(restore({ ...FULL, lentTo: nobody })[0]).not.toHaveProperty('lentTo');
  });

  it.each([
    ['hello', 'That file isn’t a My Library backup.'],
    ['null', 'No books found in that file.'],
    ['{"a":1}', 'No books found in that file.'],
    ['[]', 'There are no books in that file.'],
  ])('says what is wrong with a file that has no books: %s', (contents, message) => {
    expect(() => readBackup(contents)).toThrow(message);
  });
});
