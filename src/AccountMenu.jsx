// The avatar at the top right and its menu: who you're signed in as, sync,
// Settings and Sign out (or Sign in when you're not signed in).

import { useEffect, useId, useRef, useState } from 'react';

const initialOf = (user) => (user?.displayName || user?.email || '?').trim().charAt(0).toUpperCase();

const PersonIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4" />
  </svg>
);

// Your Google photo, or your initial when there's no photo (or it doesn't load).
export function Avatar({ user, size = 38 }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (!user) {
    return (
      <span className="avatar avatar-guest" style={style} aria-hidden="true">
        <PersonIcon />
      </span>
    );
  }
  return (
    <span className="avatar" style={style} aria-hidden="true">
      {user.photoURL && !broken ? (
        <img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        initialOf(user)
      )}
    </span>
  );
}

const SYNC_TEXT = {
  synced: 'Your books are synced',
  saving: 'Saving your changes…',
  offline: 'Offline · changes will sync later',
};

const SYNC_WORD = { synced: 'synced', saving: 'saving', offline: 'offline, changes will sync later' };

export default function AccountMenu({ user, available, sync, onSignIn, onSignOut, onSettings, avatarSize = 38, syncDot = false }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();
  const connecting = available && user === undefined;

  useEffect(() => {
    if (!open) return;
    itemRefs.current.find(Boolean)?.focus();
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const run = (action) => {
    close(false);
    action();
  };

  const onMenuKey = (e) => {
    const items = itemRefs.current.filter(Boolean);
    const at = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  itemRefs.current = [];
  const item = (i) => (el) => (itemRefs.current[i] = el);

  return (
    <div className={`account ${open ? 'open' : ''}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="avatar-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={user ? `Account and settings (${user.displayName || user.email}${syncDot ? `, ${SYNC_WORD[sync] || sync}` : ''})` : 'Account and settings'}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Avatar user={user} size={avatarSize} />
        {/* Phones: the sync status as a small dot on your avatar (the pill is hidden there). */}
        {syncDot && user && <span className={`avatar-sync sync-${sync}`} aria-hidden="true"><span className="sync-dot" /></span>}
      </button>

      {open && (
        <div className="account-menu" id={menuId} role="menu" aria-label="Account" onKeyDown={onMenuKey}>
          {user ? (
            <>
              <div className="account-who">
                <Avatar user={user} size={44} />
                <div className="account-names">
                  {user.displayName && <p className="account-name">{user.displayName}</p>}
                  {user.email && <p className="account-email">{user.email}</p>}
                </div>
              </div>
              <p className={`account-sync sync-${sync}`}>
                <span className="sync-dot" aria-hidden="true" />
                {SYNC_TEXT[sync] || SYNC_TEXT.synced}
              </p>
            </>
          ) : (
            <div className="account-guest">
              <p className="account-name">{connecting ? 'Connecting…' : available ? 'Saved on this device only' : 'Saved in this browser'}</p>
              {available && !connecting && (
                <>
                  <p className="account-note">Sign in to keep your books safe and see them on all your devices.</p>
                  <button ref={item(0)} type="button" role="menuitem" className="account-signin" onClick={() => run(onSignIn)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.5 19H8a5 5 0 1 1 1.6-9.7A6 6 0 0 1 21 11.5 3.8 3.8 0 0 1 17.5 19z" />
                    </svg>
                    Sign in with Google
                  </button>
                </>
              )}
            </div>
          )}
          <div className="account-divider" />
          <button ref={item(1)} type="button" role="menuitem" className="account-item" onClick={() => run(onSettings)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
            Settings
          </button>
          {user && (
            <button ref={item(2)} type="button" role="menuitem" className="account-item" onClick={() => run(onSignOut)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
}
