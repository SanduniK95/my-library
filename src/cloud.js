// Firebase: Google sign-in + Firestore, with an offline copy kept on the device.
// Each person's books live at users/{uid}/books/{bookId}.

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  serverTimestamp,
  deleteField,
  terminate,
  clearIndexedDbPersistence,
} from 'firebase/firestore';
import { cleanName } from './lending.js';

// clues / cluesFor: the blind-date clues Gemini wrote for the book, and the title and author
// they were written for (see clues.js). lentTo: who has the book now, when you've lent it.
const FIELDS = ['title', 'author', 'series', 'seriesNumber', 'cover', 'isbn', 'read', 'list', 'addedAt', 'clues', 'cluesFor', 'lentTo'];
// Left out of a book when empty, so books without a series (or not lent) look as they always did.
const OPTIONAL = ['series', 'seriesNumber', 'lentTo'];
const BATCH_SIZE = 100; // covers make documents ~30 KB; keep each request well under Firestore's limit

// A book as it's stored online: only these fields (not its id, which is the document's name).
export const clean = (book) => {
  const out = {};
  for (const f of FIELDS) if (book[f] !== undefined) out[f] = book[f];
  for (const f of OPTIONAL) if (out[f] === '') delete out[f];
  return out;
};

// For a change to a book: an emptied series, or a lent book that's back, is removed from it.
export const cleanPatch = (patch) => {
  const out = clean(patch);
  for (const f of OPTIONAL) if (patch[f] === '') out[f] = deleteField();
  return out;
};

// A stored book as the app uses it: anything missing filled in, anything odd made safe.
export const fromDoc = (id, data) => ({
  id,
  title: data.title || '',
  author: data.author || '',
  // Left out when empty, as when they're saved.
  ...(data.series ? { series: String(data.series) } : {}),
  ...(data.seriesNumber ? { seriesNumber: String(data.seriesNumber) } : {}),
  ...(cleanName(data.lentTo) ? { lentTo: cleanName(data.lentTo) } : {}),
  ...(Array.isArray(data.clues) && data.cluesFor ? { clues: data.clues.map(String), cluesFor: String(data.cluesFor) } : {}),
  cover: data.cover || '',
  isbn: data.isbn || '',
  read: !!data.read,
  list: data.list === 'wishlist' ? 'wishlist' : 'library',
  addedAt: Number(data.addedAt) || 0,
});

export function createCloud(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const books = (uid) => collection(db, 'users', uid, 'books');
  const bookRef = (uid, id) => doc(db, 'users', uid, 'books', id);

  async function inBatches(items, fn) {
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const batch = writeBatch(db);
      items.slice(i, i + BATCH_SIZE).forEach((item) => fn(batch, item));
      await batch.commit();
    }
  }

  return {
    onAuth: (cb) => onAuthStateChanged(auth, cb),

    async signIn() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await signInWithPopup(auth, provider);
      } catch (err) {
        if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, provider);
        } else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
          throw err;
        }
      }
    },

    // Signing out also wipes the offline copy from this device, then reloads.
    async signOut() {
      await fbSignOut(auth);
      await terminate(db);
      await clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },

    subscribe(uid, onBooks, onError) {
      return onSnapshot(
        books(uid),
        { includeMetadataChanges: true },
        (snap) =>
          onBooks(
            snap.docs.map((d) => fromDoc(d.id, d.data())),
            { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache }
          ),
        onError
      );
    },

    put: (uid, book) => setDoc(bookRef(uid, book.id), { ...clean(book), updatedAt: serverTimestamp() }),
    patch: (uid, id, patch) => updateDoc(bookRef(uid, id), { ...cleanPatch(patch), updatedAt: serverTimestamp() }),
    remove: (uid, id) => deleteDoc(bookRef(uid, id)),

    putMany: (uid, list) =>
      inBatches(list, (batch, b) => batch.set(bookRef(uid, b.id), { ...clean(b), updatedAt: serverTimestamp() })),

    async replaceAll(uid, list) {
      const existing = await getDocs(books(uid));
      const keep = new Set(list.map((b) => b.id));
      await inBatches(
        existing.docs.filter((d) => !keep.has(d.id)),
        (batch, d) => batch.delete(d.ref)
      );
      await this.putMany(uid, list);
    },
  };
}
