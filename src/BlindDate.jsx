// "Pick my next read" as a blind date with a book: one of your unread books comes wrapped
// in brown paper, with a tag of friendly clues about it. Unwrap it to meet the book, or ask
// for another parcel. Full screen on phones.

import { useEffect, useRef, useState } from 'react';
import { Cover } from './Book.jsx';
import { findClues } from './clues.js';

const pickFrom = (books, lastId) => {
  // A fresh book each time, when there's more than one to choose from.
  const pool = books.length > 1 ? books.filter((b) => b.id !== lastId) : books;
  return pool[Math.floor(Math.random() * pool.length)];
};

// A little randomness that stays put for one parcel (so the tag doesn't change while you read it).
function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// Each clue has a few warm ways of saying it, and sometimes a playful one.
// [warm..., { playful }]: a tag uses at most one playful line.
const GENRE = {
  myth: ['Gods, monsters and old legends are waiting for you', 'An old myth, told anew', { playful: 'Mind the monsters (and the gods are worse)' }],
  fantasy: ['For when you want to escape to another world', 'Somewhere in here, there’s magic', { playful: 'Warning: may contain magic' }],
  scifi: ['For the curious, what-if kind of reader', 'A story that plays with what could be', { playful: 'Fasten your seatbelt, things get strange' }],
  horror: ['Best read with the lights on', 'A shivery one, for brave evenings', { playful: 'Maybe not right before bed' }],
  thriller: ['One to keep you turning pages late into the night', 'Tense, gripping and hard to put down', { playful: 'Clear your evening. You’ll want to keep going' }],
  mystery: ['There’s a puzzle at the heart of this one', 'Somebody is hiding something', { playful: 'Keep your detective hat handy' }],
  romance: ['There’s a love story in here', 'Someone’s heart is about to get complicated', { playful: 'Swoon risk: moderate to high' }],
  historical: ['A trip back in time', 'Step into another century', { playful: 'No time machine needed' }],
  growingUp: ['A story about growing up and finding your way', 'About the years when everything changes'],
  family: ['A story about family, and everything that comes with it', 'Families: complicated, as always'],
  friendship: ['A story about friendship', 'Friends, and what they mean to each other'],
  funny: ['Expect to laugh out loud', 'A funny one, to lift your mood', { playful: 'Do not read while sipping tea' }],
  trueLife: ['A true story about a real life', 'Not made up: this one really happened'],
  selfHelp: ['Not a story this time, but it might change a habit or two', 'One to make you think about how you live', { playful: 'Your future self says thank you' }],
};
// A second genre, tucked onto the end of the first.
const ALSO = {
  myth: 'a touch of old legend', fantasy: 'a sprinkle of magic', scifi: 'a few big what-ifs', horror: 'a few chills', thriller: 'plenty of tension',
  mystery: 'a mystery or two', romance: 'a little romance', historical: 'a touch of history', growingUp: 'some growing up',
  family: 'plenty of family drama', friendship: 'some good friends', funny: 'plenty of laughs',
};

function lengthClue(pages) {
  if (!pages) return null;
  if (pages < 180) return ['Short and sweet: one afternoon should do it', 'A one-sitting kind of book', { playful: 'Shorter than your to-do list' }];
  if (pages < 300) return ['You could finish it in a weekend', 'Just right for a long weekend'];
  if (pages < 450) return ['A good few evenings of reading', 'One to settle into over a week or two'];
  return ['A big one to sink into for a few weeks', 'Plenty of pages to get lost in', { playful: 'Hefty enough to double as a doorstop' }];
}

function ageClue(year) {
  if (!year) return null;
  const age = new Date().getFullYear() - year;
  const decade = `the ${Math.floor(year / 10) * 10}s`;
  if (age <= 2) return ['Fresh off the press', 'One of the newer books on your shelf', { playful: 'So new it still smells of the printer' }];
  if (age <= 12) return [`A recent one, from ${year}`, `Written in the last ${age < 10 ? 'ten' : 'dozen or so'} years`];
  if (age <= 50) return [`A favourite from ${decade}`, `First came out in ${year}`];
  if (age <= 100) return [`A modern classic, nearly ${Math.round(age / 10) * 10} years old`, `Straight from ${decade}`];
  return [`A true classic, written over ${Math.floor(age / 50) * 50} years ago`, 'Readers have loved this one for generations', { playful: 'Older than your grandparents' }];
}

function heroClue(initial) {
  if (!initial) return null;
  return [
    `You’ll spend your time with someone whose name starts with ${initial}`,
    `Look out for a character called ${initial}…`,
    { playful: `Your date’s best friend goes by ${initial}…` },
  ];
}

function placeClue(place) {
  if (!place) return null;
  return [`It’ll take you to ${place}`, `Much of it happens in ${place}`, { playful: `Pack your bags: you’re off to ${place}` }];
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function titleClue(title, say) {
  const n = (title || '').split(/\s+/).filter((w) => /\w/.test(w)).length;
  if (!n) return null;
  if (n === 1) return say(['Its title is just one word', { playful: 'Its title is a single word. Very mysterious' }]);
  return say([`Its title is ${NUMBERS[n] || n} words long`, `There are ${NUMBERS[n] || n} words in its title`]);
}

function authorClue(book, readBefore) {
  if (!book.author) return null;
  if (readBefore) return ['By an author you’ve read before', 'You’ve met this author before', { playful: 'An old friend wrote this one' }];
  return ['By an author you haven’t met yet', 'A brand-new author for you', { playful: 'A first date with this author, too' }];
}

/**
 * About four clues for one parcel: one about the story (main character or place), its genre,
 * one about you (whether you've read the author), how long or how old it is, and whether
 * it's part of a series.
 */
function writeClues(book, clues, readBefore, seed) {
  const rand = seeded(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  let playfulUsed = false;
  const say = (options) => {
    if (!options) return null;
    const playful = options.find((o) => typeof o === 'object');
    if (playful && !playfulUsed && rand() < 0.25) {
      playfulUsed = true;
      return playful.playful;
    }
    return pick(options.filter((o) => typeof o === 'string'));
  };

  const [genre, second] = clues?.genres || [];
  let genreLine = genre ? say(GENRE[genre]) : null;
  if (genreLine && second && ALSO[second] && second !== genre && !GENRE[genre].some((o) => o.playful === genreLine)) {
    genreLine += `, with ${ALSO[second]}`;
  }
  const story = pick([heroClue(clues?.hero), placeClue(clues?.place)].filter(Boolean)) || null;
  const feel = [lengthClue(clues?.pages), ageClue(clues?.year)].filter(Boolean);
  if (rand() < 0.5) feel.reverse();
  // With nothing found online, a gentle nudge about the author's name instead.
  const initial = (book.author || '').trim().split(/\s+/).at(-1)?.[0]?.toUpperCase();

  // Candidates in the order they read best; rank says which to keep when there are too many.
  const all = [
    { text: !clues && initial ? `The author’s surname starts with ${initial}` : null, rank: 0 },
    { text: say(story), rank: 1 },
    { text: genreLine, rank: 2 },
    { text: say(feel[0]), rank: 3 },
    { text: say(feel[1]), rank: 6 },
    { text: say(authorClue(book, readBefore)), rank: 5 },
    { text: book.series ? 'Part of a series' : null, rank: 4 },
    // Always available, so a book the internet knows little about still gets a few clues.
    { text: titleClue(book.title, say), rank: 7 },
  ].filter((c) => c.text);
  const keep = new Set([...all].sort((x, y) => x.rank - y.rank).slice(0, 4));
  return all.filter((c) => keep.has(c)).map((c) => c.text);
}

// The handwritten clue tag.
function Clues({ book, clues, readBefore, seed }) {
  if (clues === undefined) {
    return (
      <div className="blind-writing" role="status">
        <span>Writing your clues…</span>
        <i />
        <i />
        <i />
      </div>
    );
  }
  return (
    <ul className="blind-lines">
      {writeClues(book, clues, readBefore, seed).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

const Sparkle = ({ className }) => (
  <svg className={`pick-sparkle ${className}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
  </svg>
);

export default function BlindDate({ books, library = [], onClose, onOpen }) {
  const ref = useRef(null);
  const [book, setBook] = useState(() => pickFrom(books, null));
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false); // unwrapped?
  const [clues, setClues] = useState(undefined); // undefined while looking, null if none found

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  useEffect(() => {
    if (!book) return undefined;
    const ctrl = new AbortController();
    setClues(undefined);
    findClues(book, ctrl.signal)
      .then((c) => !ctrl.signal.aborted && setClues(c))
      .catch(() => !ctrl.signal.aborted && setClues(null));
    return () => ctrl.abort();
  }, [book]);

  const another = () => {
    setOpen(false);
    setBook((b) => pickFrom(books, b?.id));
    setRound((r) => r + 1);
  };

  const n = books.length;
  // Have you read anything else by this author?
  const author = (book?.author || '').trim().toLowerCase();
  const readBefore = !!author && library.some((b) => b.read && b.id !== book.id && (b.author || '').trim().toLowerCase() === author);

  return (
    <dialog
      ref={ref}
      className="dialog next-read"
      aria-labelledby="pick-title"
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="pick-body">
        <div className="pick-head">
          <button type="button" className="pick-close" aria-label="Back to your bookcase" onClick={onClose}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <div>
            <h2 id="pick-title">Blind date with a book</h2>
            <p className="pick-sub">A surprise from your {n} unread {n === 1 ? 'book' : 'books'}</p>
          </div>
        </div>

        <div className={`blind-stage ${open ? 'open' : ''}`}>
          <div className="blind-parcel" key={round}>
            <div className="blind-book" aria-hidden={!open}>
              <Cover book={book} className="pick-cover" />
            </div>
            <div className="blind-paper left" aria-hidden="true" />
            <div className="blind-paper right" aria-hidden="true" />
            <div className="blind-twine v" aria-hidden="true" />
            <div className="blind-twine h" aria-hidden="true" />
            <svg className="blind-bow" width="64" height="44" viewBox="0 0 64 44" aria-hidden="true">
              <path d="M32 22C20 6 6 8 8 18s16 8 24 4M32 22c12-16 26-14 24-4s-16 8-24 4M32 22l-8 20M32 22l10 19" fill="none" stroke="#efe2c4" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="32" cy="22" r="4" fill="#d9c49a" />
            </svg>
            <p className="blind-readme" aria-hidden="true">Read me?</p>
            {open && (
              <>
                <Sparkle className="s1" />
                <Sparkle className="s2" />
                <Sparkle className="s3" />
              </>
            )}
          </div>

          {open ? (
            <div className="pick-result blind-result" aria-live="polite">
              <p className="pick-label">Your next read</p>
              <p className="pick-title">{book.title}</p>
              {book.author && <p className="pick-author">{book.author}</p>}
            </div>
          ) : (
            <div className="blind-tag-wrap" key={`tag${round}`}>
              <div className="blind-tag" aria-live="polite">
                <p className="blind-tag-head">Clues</p>
                <Clues
                  book={book}
                  clues={clues}
                  readBefore={readBefore}
                  seed={`${book.id}:${round}`}
                />
              </div>
            </div>
          )}
        </div>

        <div className="pick-actions">
          {open ? (
            <>
              <button type="button" className="ghost" onClick={another}>
                Pick again
              </button>
              <button type="button" className="pick-open" onClick={() => onOpen(book)}>
                Open this book
              </button>
            </>
          ) : (
            <>
              <button type="button" className="ghost" onClick={another} disabled={n < 2}>
                Another parcel
              </button>
              <button type="button" className="pick-open" onClick={() => setOpen(true)}>
                Unwrap it
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
