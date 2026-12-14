// The blind-date clues (clues.js): which sentences of a synopsis count as story, which of Gemini's
// clues are kept, and finding clues already saved. Nothing here talks to Gemini.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cluesFor, findClues, keepClues, storyText } from './clues.js';

describe('storyText', () => {
  it('keeps the sentences that tell the story and drops the sales talk', () => {
    const text =
      'A young girl is sent to live with her strict aunt in the country. ' +
      'Winner of the Booker Prize and a million copies sold! ' +
      'She finds a hidden garden behind the old wall and a boy who has been locked away.';
    expect(storyText(text)).toBe(
      'A young girl is sent to live with her strict aunt in the country. She finds a hidden garden behind the old wall and a boy who has been locked away.'
    );
  });

  it('removes HTML and markdown, and keeps "Mr." and "Dr." inside a sentence', () => {
    expect(storyText('<p>When Mr. Darcy meets the family, he is <b>not</b> impressed with them.</p>')).toBe(
      'When Mr. Darcy meets the family, he is not impressed with them.'
    );
  });

  it('drops sentences in other languages and very short ones', () => {
    expect(storyText('Un roman sur la mer. Too short. The sea takes the old man and his boat far from the shore.')).toBe(
      'The sea takes the old man and his boat far from the shore.'
    );
  });

  it('copes with nothing', () => {
    expect(storyText(undefined)).toBe('');
    expect(storyText('')).toBe('');
  });
});

describe('keepClues', () => {
  const book = { title: 'The Secret Garden', author: 'Frances Hodgson Burnett' };

  it('drops clues that give away the title or author, whatever the capitals', () => {
    expect(
      keepClues(['A locked GARDEN waits behind the wall.', 'From the pen of Burnett.', 'Perfect for a rainy afternoon.'], book)
    ).toEqual(['Perfect for a rainy afternoon.']);
  });

  it("doesn't count common words like \"the\" or \"secret\"... only words of four letters or more from the title", () => {
    // "Secret" is in the title, so it goes; "the" is too short and common to count.
    expect(keepClues(['The moors are wild.', 'A secret kept for years.'], book)).toEqual(['The moors are wild.']);
  });

  it('drops empty and over-long clues, trims, and keeps at most four', () => {
    const long = 'x '.repeat(80);
    expect(keepClues(['  One.  ', '', long, 'Two.', 'Three.', 'Four.', 'Five.'], { title: 'Dune', author: '' })).toEqual(['One.', 'Two.', 'Three.', 'Four.']);
  });

  it('copes with no clues at all', () => {
    expect(keepClues(undefined, book)).toEqual([]);
  });
});

describe('findClues, for clues already written', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    });
  });

  it('uses the clues saved on the book, without writing new ones', async () => {
    const book = { id: 'b1', title: 'Dune', author: 'Frank Herbert', clues: ['A desert planet.'], cluesFor: 'Dune|Frank Herbert' };
    const onWritten = vi.fn();
    await expect(findClues(book, undefined, onWritten)).resolves.toEqual(['A desert planet.']);
    expect(onWritten).not.toHaveBeenCalled();
  });

  it('moves clues saved only on this device onto the book, so other devices get them', async () => {
    const book = { id: 'b2', title: 'Emma', author: 'Jane Austen' };
    localStorage.setItem(`clues:v1:b2:${cluesFor(book)}`, JSON.stringify(['Matchmaking goes awry.']));
    const onWritten = vi.fn();
    await expect(findClues(book, undefined, onWritten)).resolves.toEqual(['Matchmaking goes awry.']);
    expect(onWritten).toHaveBeenCalledWith(['Matchmaking goes awry.'], 'Emma|Jane Austen');
  });

  it("ties clues to the title and author, so an edited book doesn't keep the old ones", () => {
    expect(cluesFor({ title: 'Dune', author: 'Frank Herbert' })).toBe('Dune|Frank Herbert');
    expect(cluesFor({ title: 'Dune' })).toBe('Dune|');
  });
});
