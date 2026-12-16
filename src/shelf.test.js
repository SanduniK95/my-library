// Searching, filtering and sorting (shelf.js).
import { describe, expect, it } from 'vitest';
import { booksToShow, findInLists } from './shelf.js';

const book = (title, author, more = {}) => ({ id: title, title, author, list: 'library', read: false, addedAt: 0, ...more });
const titles = (list) => list.map((b) => b.title);

const BOOKS = [
  book('Emma', 'Jane Austen', { addedAt: 3, read: true }),
  book('Émile', 'Rousseau', { addedAt: 5 }),
  book('Persuasion', 'Jane Austen', { addedAt: 1 }),
  book('Dune', 'Frank Herbert', { addedAt: 4, list: 'wishlist' }),
];
const show = (options, books = BOOKS) => titles(booksToShow(books, { tab: 'library', ...options }));

describe('booksToShow', () => {
  it('shows one list, newest first', () => {
    expect(show()).toEqual(['Émile', 'Emma', 'Persuasion']);
    expect(show({ tab: 'wishlist' })).toEqual(['Dune']);
  });

  it('filters by read or not read, on the bookcase only', () => {
    expect(show({ filter: 'read' })).toEqual(['Emma']);
    expect(show({ filter: 'unread' })).toEqual(['Émile', 'Persuasion']);
    expect(show({ tab: 'wishlist', filter: 'read' })).toEqual(['Dune']);
  });

  it('sorts by title, treating É as E', () => {
    expect(show({ sort: 'title' })).toEqual(['Émile', 'Emma', 'Persuasion']);
  });

  it('sorts by author, then title', () => {
    expect(show({ sort: 'author' })).toEqual(['Emma', 'Persuasion', 'Émile']);
  });

  it('sorts by series in reading order, with books outside a series last', () => {
    const books = [
      book('Alone', 'X'),
      book('Ten', 'X', { series: 'Saga', seriesNumber: '10' }),
      book('Two and a half', 'X', { series: 'Saga', seriesNumber: '2,5' }),
      book('Unnumbered', 'X', { series: 'Saga' }),
      book('Two', 'X', { series: 'saga', seriesNumber: '2' }),
      book('Other', 'X', { series: 'Another', seriesNumber: '1' }),
    ];
    expect(show({ sort: 'series' }, books)).toEqual(['Other', 'Two', 'Two and a half', 'Ten', 'Unnumbered', 'Alone']);
  });

  it('searches title, author and series, whatever the capitals or accents', () => {
    expect(show({ query: ' EMILE ' })).toEqual(['Émile']);
    expect(show({ query: 'austen' })).toEqual(['Emma', 'Persuasion']);
    expect(show({ query: 'saga' }, [book('Two', 'X', { series: 'Saga' }), book('Alone', 'X')])).toEqual(['Two']);
  });

  it("leaves the original list in its own order", () => {
    const before = titles(BOOKS);
    show({ sort: 'title' });
    expect(titles(BOOKS)).toEqual(before);
  });
});

describe('findInLists', () => {
  it('is null when nothing is searched for', () => {
    expect(findInLists(BOOKS, '  ')).toBeNull();
  });

  it('looks in both lists', () => {
    const found = findInLists(BOOKS, 'e');
    expect(titles(found.library)).toEqual(['Emma', 'Émile', 'Persuasion']);
    expect(titles(found.wishlist)).toEqual(['Dune']);
  });
});
