// Settings: your account, Import from CSV, and backups. A full screen on phones,
// a window like Add book on bigger screens.

import { useRef } from 'react';
import { Avatar } from './AccountMenu.jsx';
import Button from './ui/Button.jsx';
import Dialog, { DialogActions } from './ui/Dialog.jsx';
import { BackIcon, DownloadIcon, ForwardIcon, SignOutIcon, TableIcon, UploadIcon } from './ui/icons.jsx';
import './Settings.css';

const SYNC_WORD = { synced: 'Synced', saving: 'Saving…', offline: 'Offline' };
const plural = (n) => `${n} ${n === 1 ? 'book' : 'books'}`;

const Row = ({ icon, title, text, onClick }) => (
  <button type="button" className="settings-row" onClick={onClick}>
    <span className="settings-icon" aria-hidden="true">{icon}</span>
    <span className="settings-text">
      <span className="settings-title">{title}</span>
      <span className="settings-desc">{text}</span>
    </span>
    <ForwardIcon className="settings-chev" />
  </button>
);

export default function Settings({ user, available, sync, bookCount, onClose, onSignIn, onSignOut, onImportCsv, onDownload, onRestore }) {
  const fileRef = useRef(null);

  return (
    <Dialog className="settings" aria-labelledby="settings-title" onClose={onClose}>
      <div className="dialog-body">
        <div className="dialog-scroll">
          <div className="settings-head">
            <button type="button" className="settings-back" aria-label="Back to your bookcase" onClick={onClose}>
              <BackIcon />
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
                    <SignOutIcon />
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
              icon={<TableIcon />}
            />
          </div>

          <h3 className="settings-section">Backup</h3>
          <div className="settings-card">
            <Row
              title="Download backup"
              text={`Save all ${plural(bookCount)} to a file on this device.`}
              onClick={onDownload}
              icon={<DownloadIcon />}
            />
            <div className="settings-divider" />
            <Row
              title="Restore backup"
              text="Replace your library with the books in a backup file."
              onClick={() => fileRef.current?.click()}
              icon={<UploadIcon />}
            />
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onRestore} />
          </div>

          <p className="settings-version">My Library {__APP_VERSION__}</p>
        </div>
        <DialogActions className="settings-actions">
          <Button kind="primary" onClick={onClose}>
            Done
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
