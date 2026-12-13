// Settings: your account, Import from CSV, and backups. A full screen on phones,
// a window like Add book on bigger screens.

import { useEffect, useRef } from 'react';
import { Avatar } from './AccountMenu.jsx';

const SYNC_WORD = { synced: 'Synced', saving: 'Saving…', offline: 'Offline' };
const plural = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;

const Chevron = () => (
  <svg className="settings-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

const Row = ({ icon, title, text, onClick }) => (
  <button type="button" className="settings-row" onClick={onClick}>
    <span className="settings-icon" aria-hidden="true">{icon}</span>
    <span className="settings-text">
      <span className="settings-title">{title}</span>
      <span className="settings-desc">{text}</span>
    </span>
    <Chevron />
  </button>
);

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

export default function Settings({ user, available, sync, bookCount, onClose, onSignIn, onSignOut, onImportCsv, onDownload, onRestore }) {
  const ref = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog settings"
      aria-labelledby="settings-title"
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="dialog-body">
        <div className="dialog-scroll">
          <div className="settings-head">
            <button type="button" className="settings-back" aria-label="Back to your bookcase" onClick={onClose}>
              <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} strokeWidth="2" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <h2 id="settings-title">Settings</h2>
          </div>

          <h3 className="settings-section">Account</h3>
          <div className="settings-card">
            {user ? (
              <>
                <div className="settings-account">
                  <Avatar user={user} size={44} />
                  <div className="settings-text">
                    <span className="settings-title">{user.displayName || user.email}</span>
                    <span className="settings-desc">
                      {user.displayName && user.email ? `${user.email} · ` : ''}
                      {SYNC_WORD[sync] || 'Synced'}
                    </span>
                  </div>
                </div>
                <div className="settings-divider" />
                <button type="button" className="settings-row settings-signout" onClick={onSignOut}>
                  <span className="settings-icon plain" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" {...stroke}>
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <path d="M16 17l5-5-5-5" />
                      <path d="M21 12H9" />
                    </svg>
                  </span>
                  <span className="settings-title">Sign out</span>
                </button>
              </>
            ) : (
              <div className="settings-account">
                <Avatar user={null} size={44} />
                <div className="settings-text">
                  <span className="settings-title">{available ? 'Not signed in' : 'Saved in this browser'}</span>
                  <span className="settings-desc">Your books are saved on this device only.</span>
                </div>
                {available && user === null && (
                  <button type="button" className="settings-signin" onClick={onSignIn}>
                    Sign in
                  </button>
                )}
              </div>
            )}
          </div>

          <h3 className="settings-section">Add many books</h3>
          <div className="settings-card">
            <Row
              title="Import from CSV"
              text="Add books from a spreadsheet, like a Goodreads export. Books you already have are skipped."
              onClick={onImportCsv}
              icon={
                <svg width="20" height="20" viewBox="0 0 24 24" {...stroke}>
                  <rect x="3.5" y="4" width="17" height="16" rx="2" />
                  <path d="M3.5 9.5h17M3.5 15h17M9.5 9.5V20" />
                </svg>
              }
            />
          </div>

          <h3 className="settings-section">Backup</h3>
          <div className="settings-card">
            <Row
              title="Download backup"
              text={`Save all ${plural(bookCount)} to a file on this device.`}
              onClick={onDownload}
              icon={
                <svg width="20" height="20" viewBox="0 0 24 24" {...stroke}>
                  <path d="M12 4v11" />
                  <path d="M7 10l5 5 5-5" />
                  <path d="M4 20h16" />
                </svg>
              }
            />
            <div className="settings-divider" />
            <Row
              title="Restore backup"
              text="Replace your library with the books in a backup file."
              onClick={() => fileRef.current?.click()}
              icon={
                <svg width="20" height="20" viewBox="0 0 24 24" {...stroke}>
                  <path d="M12 15V4" />
                  <path d="M7 9l5-5 5 5" />
                  <path d="M4 20h16" />
                </svg>
              }
            />
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onRestore} />
          </div>

          <p className="settings-version">My Library {__APP_VERSION__}</p>
        </div>
        <div className="dialog-actions settings-actions">
          <span className="spacer" />
          <button type="button" className="primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
