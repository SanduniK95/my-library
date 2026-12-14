// Importing books from a CSV file (csv.js). A mistake here quietly loses or garbles books on import.
import { describe, expect, it } from 'vitest';
import { parseCsv, readBooksCsv } from './csv.js';

describe('parseCsv', () => {
  it('splits rows and cells', () => {
    expect(parseCsv('a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });

  it('keeps commas, doubled quotes and line breaks inside quoted cells', () => {
    expect(parseCsv('"Hello, world","She said ""hi""","two\nlines"')).toEqual([['Hello, world', 'She said "hi"', 'two\nlines']]);
  });

  it('handles Windows and old Mac line endings', () => {
    expect(parseCsv('a,b\r\nc,d\re,f')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e', 'f'],
    ]);
  });

  it('works out the separator: semicolons (European Excel) and tabs', () => {
    expect(parseCsv('Title;Author\nDune;Frank Herbert')).toEqual([
      ['Title', 'Author'],
      ['Dune', 'Frank Herbert'],
    ]);
    expect(parseCsv('Title\tAuthor\nDune\tFrank Herbert')[1]).toEqual(['Dune', 'Frank Herbert']);
  });

  it("doesn't count separators inside quotes when working it out", () => {
    expect(parseCsv('"A, B, C";x\n1;2')[1]).toEqual(['1', '2']);
  });

  it("drops Excel's byte-order mark", () => {
    expect(parseCsv('﻿Title,Author')[0][0]).toBe('Title');
  });

  it('keeps a last line with no line break after it, and nothing extra for a trailing one', () => {
    expect(parseCsv('a\nb')).toEqual([['a'], ['b']]);
    expect(parseCsv('a\nb\n')).toEqual([['a'], ['b']]);
  });
});

describe('readBooksCsv', () => {
  it('finds the title and author columns by their headings, in any order', () => {
    const { books, hasHeader, columns } = readBooksCsv('Author,Year,Title\nFrank Herbert,1965,Dune');
    expect(hasHeader).toBe(true);
    expect(columns).toEqual({ title: 'Title', author: 'Author' });
    expect(books).toEqual([{ title: 'Dune', author: 'Frank Herbert', series: '', seriesNumber: '', row: 2 }]);
  });

  it('understands other headings and languages', () => {
    expect(readBooksCsv('Book Name,Writer\nDune,Frank Herbert').books[0].title).toBe('Dune');
    expect(readBooksCsv('Titre,Auteur\nNotre-Dame de Paris,Victor Hugo').books[0].author).toBe('Victor Hugo');
  });

  it('without headings, takes the first column as the title and the second as the author', () => {
    const { books, hasHeader } = readBooksCsv('Dune,Frank Herbert\nEmma,Jane Austen');
    expect(hasHeader).toBe(false);
    expect(books.map((b) => [b.title, b.author])).toEqual([
      ['Dune', 'Frank Herbert'],
      ['Emma', 'Jane Austen'],
    ]);
  });

  it('reads the series and its number, without a leading #', () => {
    const [book] = readBooksCsv('Title,Author,Series,Series number\nThe Fellowship of the Ring,J. R. R. Tolkien,The Lord of the Rings,#1').books;
    expect(book.series).toBe('The Lord of the Rings');
    expect(book.seriesNumber).toBe('1');
  });

  it("reads Goodreads' =\"...\" cells", () => {
    expect(readBooksCsv('Title,Author,ISBN\nDune,Frank Herbert,="0441013597"').books[0].title).toBe('Dune');
  });

  it('keeps accents and tidies spacing', () => {
    expect(readBooksCsv('Title,Author\n"  Jane   Eyre ",Charlotte Brontë').books[0]).toMatchObject({ title: 'Jane Eyre', author: 'Charlotte Brontë' });
  });

  it('leaves out rows without a title and counts them, and skips empty lines', () => {
    const { books, blank } = readBooksCsv('Title,Author\n,Nobody\n\nDune,Frank Herbert\n,,\n');
    expect(books.map((b) => b.title)).toEqual(['Dune']);
    expect(blank).toBe(1); // ",Nobody"; the empty lines don't count
  });

  it("gives each book its line in the file, counting empty lines, so problems can be pointed at", () => {
    expect(readBooksCsv('Title,Author\n\nDune,Frank Herbert').books[0].row).toBe(3);
  });

  it('cuts very long titles to what the online library accepts', () => {
    expect(readBooksCsv(`Title\n${'x'.repeat(600)}`).books[0].title).toHaveLength(500);
  });

  it('returns nothing for an empty file', () => {
    expect(readBooksCsv('')).toEqual({ books: [], blank: 0, hasHeader: false, columns: null });
    expect(readBooksCsv('\n \n')).toEqual({ books: [], blank: 0, hasHeader: false, columns: null });
  });
});
