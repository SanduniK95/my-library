// Saving books on this device (storage.js), in a stand-in for the browser's IndexedDB.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { loadBooks, saveBooks } from './storage.js';

describe('loadBooks and saveBooks', () => {
  it('starts with no books', async () => {
    expect(await loadBooks()).toEqual([]);
  });

  it('gets back exactly what was saved, covers, accents and all', async () => {
    const books = [
      { id: '1', title: 'Jane Eyre', author: 'Charlotte Brontë', read: true, cover: 'data:image/jpeg;base64,AAAA', addedAt: 1 },
      { id: '2', title: 'Dune', author: 'Frank Herbert', read: false, list: 'wishlist', clues: ['A desert planet.'], addedAt: 2 },
    ];
    await saveBooks(books);
    expect(await loadBooks()).toEqual(books);
  });

  it('replaces the list on each save, so a deleted book stays deleted', async () => {
    await saveBooks([{ id: '1', title: 'A' }, { id: '2', title: 'B' }]);
    await saveBooks([{ id: '2', title: 'B' }]);
    expect(await loadBooks()).toEqual([{ id: '2', title: 'B' }]);
  });
});
