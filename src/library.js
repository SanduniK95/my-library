// One place that owns the books. Signed out (or Firebase not set up): books are
// saved in this browser. Signed in: books live in Firestore and sync everywhere.

import { useEffect, useRef, useState } from 'react';
import { firebaseConfig } from './firebaseConfig.js';
import { loadBooks, saveBooks } from './storage.js';

const cloudPromise = firebaseConfig?.apiKey
  ? import('./cloud.js').then((m) => m.createCloud(firebaseConfig))
  : null;

export const newId = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const key = (b) =>
  b.isbn ||
  `${b.title}|${b.author}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const friendly = (err) => {
  const code = err?.code || '';
  if (code.includes('permission-denied')) return 'The online library refused the change (permission denied). Try signing out and in again.';
  if (code.includes('unauthorized-domain')) return 'Sign-in is not allowed from this address yet. Add it under Firebase → Authentication → Settings → Authorized domains.';
  if (code.includes('network-request-failed')) return 'No internet connection. Sign in once you are back online.';
  return err?.message || 'Something went wrong.';
};

export function useLibrary() {
  const [cloud, setCloud] = useState(null);
  const [user, setUser] = useState(cloudPromise ? undefined : null); // undefined = still checking
  const [localBooks, setLocalBooks] = useState([]);
  const [localLoaded, setLocalLoaded] = useState(false);
  const [cloudBooks, setCloudBooks] = useState([]);
  const [cloudState, setCloudState] = useState({ loaded: false, fromServer: false, pending: false, fromCache: true });
  const [message, setMessage] = useState(null); // { kind: 'info' | 'error', text }
  const migrating = useRef(false);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Books saved in this browser.
  useEffect(() => {
    loadBooks()
      .then(setLocalBooks)
      .catch(() => setLocalBooks([]))
      .finally(() => setLocalLoaded(true));
  }, []);
  useEffect(() => {
    if (localLoaded) saveBooks(localBooks).catch((e) => console.error('Could not save library', e));
  }, [localBooks, localLoaded]);

  // Firebase sign-in state.
  useEffect(() => {
    if (!cloudPromise) return;
    let unsub;
    cloudPromise
      .then((c) => {
        setCloud(c);
        unsub = c.onAuth((u) => setUser(u || null));
      })
      .catch((err) => {
        console.error('Firebase did not start', err);
        setUser(null);
      });
    return () => unsub?.();
  }, []);

  // Live online library while signed in.
  useEffect(() => {
    if (!cloud || !user) return;
    setCloudState({ loaded: false, fromServer: false, pending: false, fromCache: true });
    return cloud.subscribe(
      user.uid,
      (list, meta) => {
        setCloudBooks(list);
        setCloudState((s) => ({
          loaded: true,
          fromServer: s.fromServer || !meta.fromCache,
          pending: meta.pending,
          fromCache: meta.fromCache,
        }));
      },
      (err) => setMessage({ kind: 'error', text: friendly(err) })
    );
  }, [cloud, user]);

  // First sign-in on a device: move the books saved in this browser online.
  useEffect(() => {
    if (!cloud || !user || !cloudState.fromServer || !localLoaded || !localBooks.length || migrating.current) return;
    migrating.current = true;
    const have = new Set(cloudBooks.map(key));
    const toUpload = localBooks.filter((b) => !have.has(key(b)));
    cloud
      .putMany(user.uid, toUpload)
      .then(() => {
        setLocalBooks([]);
        const skipped = localBooks.length - toUpload.length;
        setMessage({
          kind: 'info',
          text:
            `Moved ${toUpload.length} book${toUpload.length === 1 ? '' : 's'} from this device into your online library.` +
            (skipped ? ` ${skipped} ${skipped === 1 ? 'was' : 'were'} already there.` : ''),
        });
      })
      .catch((err) => setMessage({ kind: 'error', text: `Could not move your books online: ${friendly(err)}` }))
      .finally(() => (migrating.current = false));
  }, [cloud, user, cloudState.fromServer, localLoaded, localBooks, cloudBooks]);

  const signedIn = !!user;
  const books = signedIn ? cloudBooks : localBooks;
  const loaded = user === undefined ? false : signedIn ? cloudState.loaded : localLoaded;
  // Ready to show: the books are loaded, and when signed in and online, the
  // latest copy has arrived from the server (not just the one saved on the device).
  const ready = loaded && (!signedIn || cloudState.fromServer || !online);

  // Writes go to the offline copy at once and reach the server when online,
  // so we don't wait for them; we only report failures.
  const report = (p) => p.catch((err) => setMessage({ kind: 'error', text: friendly(err) }));

  const add = (data) => {
    const book = { read: false, cover: '', isbn: '', author: '', ...data, id: newId(), addedAt: Date.now() };
    if (signedIn) report(cloud.put(user.uid, book));
    else setLocalBooks((prev) => [...prev, book]);
    return book;
  };

  // Many books at once (CSV import). The first in the list counts as the newest,
  // so "Newest first" shows them in the file's order.
  const addMany = (list, { list: where = 'library', read = false } = {}) => {
    const now = Date.now();
    const made = list.map((data, i) => ({
      read,
      cover: '',
      isbn: '',
      author: '',
      ...data,
      list: where,
      id: newId(),
      addedAt: now - i,
    }));
    if (signedIn) report(cloud.putMany(user.uid, made));
    else setLocalBooks((prev) => [...prev, ...made]);
    const n = made.length;
    setMessage({
      kind: 'info',
      text: `Added ${n} book${n === 1 ? '' : 's'} to your ${where === 'wishlist' ? 'wishlist' : 'bookcase'}.`,
    });
    return made;
  };

  const update = (id, patch) => {
    if (signedIn) report(cloud.patch(user.uid, id, patch));
    else setLocalBooks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const remove = (id) => {
    if (signedIn) report(cloud.remove(user.uid, id));
    else setLocalBooks((prev) => prev.filter((b) => b.id !== id));
  };

  const replaceAll = (list) => {
    if (signedIn) report(cloud.replaceAll(user.uid, list));
    else setLocalBooks(list);
  };

  let sync = 'local';
  if (signedIn) {
    if (!online || (cloudState.loaded && !cloudState.fromServer)) sync = 'offline';
    else if (cloudState.pending) sync = 'saving';
    else sync = 'synced';
  }

  return {
    available: !!cloudPromise,
    user,
    books,
    loaded,
    ready,
    sync,
    message,
    clearMessage: () => setMessage(null),
    signIn: () => cloud?.signIn().catch((err) => setMessage({ kind: 'error', text: friendly(err) })),
    signOut: () => cloud?.signOut(),
    add,
    addMany,
    update,
    remove,
    replaceAll,
  };
}
