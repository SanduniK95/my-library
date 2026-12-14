// Reading a list of books from a CSV file (from Excel, Google Sheets, Goodreads…).
// Columns are found by their heading ("Title", "Author", …). Without headings,
// the first column is taken as the title and the second as the author.

const TITLE_HEADS = ['title', 'book', 'book title', 'book name', 'name', 'titel', 'titre', 'titulo'];
const AUTHOR_HEADS = ['author', 'authors', 'author name', 'writer', 'by', 'auteur', 'autor'];
const SERIES_HEADS = ['series', 'series name', 'serie', 'reihe'];
const NUMBER_HEADS = ['series number', 'number in series', 'series no', 'book number', 'number', 'no', 'volume', 'vol'];
const MAX_LEN = 500; // the online library doesn't take longer titles

// Split CSV text into rows of cells. Handles quoted cells with commas, quotes ("")
// and line breaks inside them, Windows/Mac line endings, and ; or tab separators.
export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, ''); // Excel's byte-order mark
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (const ch of firstLine) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch in counts) counts[ch]++;
  }
  const sep = Object.keys(counts).reduce((a, b) => (counts[b] > counts[a] ? b : a), ',');

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const tidy = (s) =>
  (s || '')
    .replace(/^="?|"$/g, '') // Goodreads writes some cells as ="..."
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LEN);

const heading = (s) => tidy(s).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Returns { books: [{ title, author, series, seriesNumber, row }], blank, hasHeader, columns }.
 * row is the line number in the file (1-based), for pointing at problems.
 * blank counts rows that had no title and were left out.
 */
export function readBooksCsv(text) {
  // Keep each row's line number in the file (before empty lines are dropped).
  const rows = parseCsv(text)
    .map((cells, i) => ({ cells, line: i + 1 }))
    .filter(({ cells }) => cells.some((c) => c.trim()));
  if (!rows.length) return { books: [], blank: 0, hasHeader: false, columns: null };

  const heads = rows[0].cells.map(heading);
  let titleCol = heads.findIndex((h) => TITLE_HEADS.includes(h));
  let authorCol = heads.findIndex((h) => AUTHOR_HEADS.includes(h));
  const seriesCol = heads.findIndex((h) => SERIES_HEADS.includes(h));
  const numberCol = seriesCol >= 0 ? heads.findIndex((h) => NUMBER_HEADS.includes(h)) : -1;
  const hasHeader = titleCol >= 0 || authorCol >= 0;
  if (titleCol < 0) titleCol = authorCol === 0 ? 1 : 0;
  if (authorCol < 0) authorCol = titleCol === 1 ? 0 : 1;

  const books = [];
  let blank = 0;
  rows.slice(hasHeader ? 1 : 0).forEach(({ cells, line }) => {
    const title = tidy(cells[titleCol]);
    const author = tidy(cells[authorCol]);
    if (!title) blank++;
    else {
      const series = seriesCol >= 0 && hasHeader ? tidy(cells[seriesCol]).slice(0, 200) : '';
      const seriesNumber = series && numberCol >= 0 ? tidy(cells[numberCol]).replace(/^#/, '').slice(0, 10) : '';
      books.push({ title, author, series, seriesNumber, row: line });
    }
  });

  return {
    books,
    blank,
    hasHeader,
    columns: hasHeader ? { title: tidy(rows[0].cells[titleCol]) || null, author: tidy(rows[0].cells[authorCol]) || null } : null,
  };
}
