// While you search: a plain answer to "do I have this book?", looking in both lists.

import { AlertIcon, ArrowIcon, TickIcon } from './ui/icons.jsx';
import './SearchAnswer.css';

const NAME = { library: 'bookcase', wishlist: 'wishlist' };
const other = (list) => (list === 'library' ? 'wishlist' : 'library');
const books = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;

const ICONS = { yes: TickIcon, elsewhere: ArrowIcon, no: AlertIcon };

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
    if (tab === 'library' && here.length === 1) {
      details.push(here[0].read ? 'read' : 'not read yet');
      if (here[0].lentTo) details.push(`lent to ${here[0].lentTo}`);
    }
    if (tab === 'library' && here.length > 1) {
      const read = here.filter((b) => b.read).length;
      details.push(`${read} read`);
      const lent = here.filter((b) => b.lentTo).length;
      if (lent) details.push(`${lent} lent out`);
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

  const Icon = ICONS[kind];
  return (
    <div className={`answer ${kind}`} role="status">
      <span className={`answer-icon ${kind}`} aria-hidden="true">
        <Icon size={18} weight={2.6} />
      </span>
      <div className="answer-text">
        <p className="answer-title">{title}</p>
        <p className="answer-detail">{details.join(' · ')}</p>
        {actions.length > 0 && <div className="answer-actions">{actions}</div>}
      </div>
    </div>
  );
}
