// While you search: a plain answer to "do I have this book?", looking in both lists.

const NAME = { library: 'bookcase', wishlist: 'wishlist' };
const other = (list) => (list === 'library' ? 'wishlist' : 'library');
const books = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;

const Icon = ({ kind }) => (
  <span className={`answer-icon ${kind}`} aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'yes' && <path d="M5 12.5l4.5 4.5L19 7.5" />}
      {kind === 'elsewhere' && <path d="M5 12h13M13 6l6 6-6 6" />}
      {kind === 'no' && <path d="M12 7v6M12 17h.01" />}
    </svg>
  </span>
);

export default function SearchAnswer({ query, tab, found, hiddenByFilter, onShowAll, onShowList, onAdd }) {
  const here = found[tab];
  const there = found[other(tab)];

  let kind;
  let title;
  const details = [];
  const actions = [];

  if (here.length) {
    kind = 'yes';
    title = here.length === 1 ? `Yes, it’s on your ${NAME[tab]}` : `Yes, ${here.length} matches on your ${NAME[tab]}`;
    if (tab === 'library' && here.length === 1) details.push(here[0].read ? 'read' : 'not read yet');
    if (tab === 'library' && here.length > 1) {
      const read = here.filter((b) => b.read).length;
      details.push(`${read} read`);
    }
    details.push(there.length ? `also ${there.length} on your ${NAME[other(tab)]}` : `nothing on your ${NAME[other(tab)]}`);
    if (hiddenByFilter > 0) {
      details.push(`${hiddenByFilter} hidden by your filter`);
      actions.push(
        <button key="all" type="button" className="answer-action" onClick={onShowAll}>
          Show all
        </button>,
      );
    }
  } else if (there.length) {
    kind = 'elsewhere';
    title = `Not on your ${NAME[tab]}, but it’s on your ${NAME[other(tab)]}`;
    details.push(there.length <= 3 ? there.map((b) => b.title).join(', ') : `${books(there.length)} match`);
    actions.push(
      <button key="show" type="button" className="answer-action" onClick={() => onShowList(other(tab))}>
        Show {NAME[other(tab)]}
      </button>,
    );
  } else {
    kind = 'no';
    title = 'Not in your library';
    details.push(`Nothing matches “${query}” on your bookcase or wishlist`);
    actions.push(
      <button key="wish" type="button" className="answer-action" onClick={() => onAdd('wishlist')}>
        + Add to wishlist
      </button>,
      <button key="book" type="button" className="answer-action quiet" onClick={() => onAdd('library')}>
        + Add to bookcase
      </button>,
    );
  }

  return (
    <div className={`answer ${kind}`} role="status">
      <Icon kind={kind} />
      <div className="answer-text">
        <p className="answer-title">{title}</p>
        <p className="answer-detail">{details.join(' · ')}</p>
        {actions.length > 0 && <div className="answer-actions">{actions}</div>}
      </div>
    </div>
  );
}
