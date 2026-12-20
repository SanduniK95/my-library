// What's stored in the online library for a book, and how a stored book is read back (cloud.js).
// A mistake here loses a field on every device, or lets odd data break the app.
import { deleteField } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { clean, cleanPatch, fromDoc } from './cloud.js';

describe('clean: what is stored for a book', () => {
  it('stores the book fields, and nothing else', () => {
    const stored = clean({
      id: 'b1',
      title: 'Dune',
      author: 'Frank Herbert',
      series: 'Dune',
      seriesNumber: '1',
      cover: 'data:image/jpeg;base64,AAAA',
      isbn: '9780441013593',
      read: true,
      list: 'library',
      addedAt: 5,
      clues: ['A desert planet.'],
      cluesFor: 'Dune|Frank Herbert',
      lentTo: 'Amara',
      somethingElse: 'not stored',
    });
    expect(stored).toEqual({
      title: 'Dune',
      author: 'Frank Herbert',
      series: 'Dune',
      seriesNumber: '1',
      cover: 'data:image/jpeg;base64,AAAA',
      isbn: '9780441013593',
      read: true,
      list: 'library',
      addedAt: 5,
      clues: ['A desert planet.'],
      cluesFor: 'Dune|Frank Herbert',
      lentTo: 'Amara',
    });
  });

  it('leaves out an empty series, or nobody having it, so those books look as they always did', () => {
    expect(clean({ title: 'Emma', series: '', seriesNumber: '', lentTo: '' })).toEqual({ title: 'Emma' });
  });

  it("keeps false and 0, which aren't missing", () => {
    expect(clean({ read: false, addedAt: 0 })).toEqual({ read: false, addedAt: 0 });
  });
});

describe('cleanPatch: a change to a book', () => {
  it('sends only what changed', () => {
    expect(cleanPatch({ read: true })).toEqual({ read: true });
  });

  it('removes a series that was emptied, rather than storing it empty', () => {
    const patch = cleanPatch({ series: '', seriesNumber: '' });
    expect(patch.series.isEqual(deleteField())).toBe(true);
    expect(patch.seriesNumber.isEqual(deleteField())).toBe(true);
  });

  it('removes who had a book once it is back', () => {
    expect(cleanPatch({ lentTo: '' }).lentTo.isEqual(deleteField())).toBe(true);
    expect(cleanPatch({ lentTo: 'Leo' })).toEqual({ lentTo: 'Leo' });
  });
});

describe('fromDoc: a stored book, read back', () => {
  it('fills in what is missing', () => {
    expect(fromDoc('b1', {})).toEqual({ id: 'b1', title: '', author: '', cover: '', isbn: '', read: false, list: 'library', addedAt: 0 });
  });

  it('reads a full book back as it was stored', () => {
    const stored = clean({ title: 'Dune', author: 'Frank Herbert', series: 'Dune', seriesNumber: '1', cover: 'c', isbn: 'i', read: true, list: 'wishlist', addedAt: 5, clues: ['x'], cluesFor: 'Dune|Frank Herbert', lentTo: 'Amara' });
    expect(fromDoc('b1', stored)).toEqual({ id: 'b1', ...stored });
  });

  it('makes odd data safe', () => {
    const book = fromDoc('b1', { list: 'elsewhere', read: 'yes', addedAt: 'soon', seriesNumber: 2, clues: [1, 2], cluesFor: 'X|Y' });
    expect(book.list).toBe('library');
    expect(book.read).toBe(true);
    expect(book.addedAt).toBe(0);
    expect(book.seriesNumber).toBe('2');
    expect(book.clues).toEqual(['1', '2']);
  });

  it('ignores clues without the title and author they were written for', () => {
    expect(fromDoc('b1', { clues: ['x'] })).not.toHaveProperty('clues');
  });

  it('reads who has a book as one tidy line, and nothing when nobody has it', () => {
    expect(fromDoc('b1', { lentTo: ' Amara\n Okafor ' }).lentTo).toBe('Amara Okafor');
    expect(fromDoc('b1', { lentTo: 'x'.repeat(80) }).lentTo).toHaveLength(60);
    expect(fromDoc('b1', { lentTo: '' })).not.toHaveProperty('lentTo');
    expect(fromDoc('b1', { lentTo: 42 })).not.toHaveProperty('lentTo');
  });
});
