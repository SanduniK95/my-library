// Spotting a book you already have (duplicates.js). Too eager and it nags about different books;
// too lax and you end up with two copies.
import { describe, expect, it } from 'vitest';
import { findDuplicate } from './duplicates.js';

const hobbit = { id: 'h', title: 'The Hobbit', author: 'J.R.R. Tolkien', isbn: '9780261103344' };
const dune = { id: 'd', title: 'Dune', author: 'Frank Herbert', isbn: '' };
const books = [hobbit, dune];

describe('findDuplicate', () => {
  it('matches the same ISBN as the same edition, whatever the title', () => {
    expect(findDuplicate(books, { title: 'Something else', isbn: '9780261103344' })).toEqual({ book: hobbit, sameEdition: true });
  });

  it('matches the same title and author, ignoring capitals, accents, punctuation and "The"', () => {
    expect(findDuplicate(books, { title: 'hobbit', author: 'J. R. R. Tolkien' })?.book).toBe(hobbit);
    expect(findDuplicate(books, { title: 'DUNE!', author: 'frank herbert' })?.book).toBe(dune);
  });

  it('ignores a subtitle', () => {
    expect(findDuplicate(books, { title: 'The Hobbit: or There and Back Again', author: 'Tolkien' })?.book).toBe(hobbit);
    expect(findDuplicate(books, { title: 'Dune (40th anniversary)', author: 'Frank Herbert' })?.book).toBe(dune);
  });

  it('counts "J.R.R. Tolkien" and "Tolkien" as the same author', () => {
    expect(findDuplicate(books, { title: 'The Hobbit', author: 'Tolkien' })?.book).toBe(hobbit);
  });

  it('lets the title decide when either author is missing', () => {
    expect(findDuplicate(books, { title: 'Dune', author: '' })?.book).toBe(dune);
    expect(findDuplicate([{ id: 'x', title: 'Dune', author: '' }], { title: 'Dune', author: 'Frank Herbert' })?.book.id).toBe('x');
  });

  it("doesn't match the same title by a different author", () => {
    expect(findDuplicate(books, { title: 'Dune', author: 'Someone Else' })).toBeNull();
  });

  it('says whether it is the same edition: different ISBNs mean another edition, a missing one means unknown', () => {
    expect(findDuplicate(books, { title: 'The Hobbit', author: 'Tolkien', isbn: '9780007525508' })).toEqual({ book: hobbit, sameEdition: false });
    expect(findDuplicate(books, { title: 'The Hobbit', author: 'Tolkien' })).toEqual({ book: hobbit, sameEdition: null });
  });

  it('treats "&" and "and" alike', () => {
    expect(findDuplicate([{ id: 'p', title: 'Pride & Prejudice', author: 'Jane Austen' }], { title: 'Pride and Prejudice', author: 'Austen' })?.book.id).toBe('p');
  });

  it('skips the book being edited, so it is not its own duplicate', () => {
    expect(findDuplicate(books, { title: 'Dune', author: 'Frank Herbert' }, 'd')).toBeNull();
    expect(findDuplicate(books, { title: 'x', isbn: '9780261103344' }, 'h')).toBeNull();
  });

  it('finds nothing for an empty title', () => {
    expect(findDuplicate(books, { title: '', author: 'Frank Herbert' })).toBeNull();
    expect(findDuplicate([], { title: 'Dune' })).toBeNull();
  });
});
