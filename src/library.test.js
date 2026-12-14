// @vitest-environment jsdom
//
// Signing in, and moving your books online (library.js), against a stand-in for Firebase: each
// test says when sign-in finishes and what the online library sends back, so the order things
// happen in can be checked. Nothing here talks to the real Firebase.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ cloud: null, config: null, stored: [], saved: [] }));

// Read when library.js loads, so each test can switch Firebase on or off.
vi.mock('./firebaseConfig.js', () => ({
  get firebaseConfig() {
    return h.config;
  },
  appCheckSiteKey: '',
}));
vi.mock('./cloud.js', () => ({ createCloud: () => h.cloud }));
vi.mock('./storage.js', () => ({
  loadBooks: async () => structuredClone(h.stored),
  saveBooks: async (books) => {
    h.saved.push(structuredClone(books));
  },
}));

// The stand-in for Firebase: the same calls cloud.js offers, with controls for the test.
function fakeCloud() {
  const f = {
    auth: null, // the app's sign-in listener
    snapshot: null, // the app's listener for the online books
    onError: null,
    uid: null,
    onAuth(cb) {
      f.auth = cb;
      return () => (f.auth = null);
    },
    subscribe(uid, onBooks, onError) {
      f.uid = uid;
      f.snapshot = onBooks;
      f.onError = onError;
      return () => (f.snapshot = null);
    },
    put: vi.fn(async () => {}),
    patch: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    putMany: vi.fn(async () => {}),
    replaceAll: vi.fn(async () => {}),
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
  };
  return f;
}

const book = (title, author, more = {}) => ({ id: `id-${title}`, title, author, isbn: '', read: false, cover: '', list: 'library', addedAt: 1, ...more });
const ME = { uid: 'user-1' };
const FROM_SERVER = { pending: false, fromCache: false };
const FROM_CACHE = { pending: false, fromCache: true };

let useLibrary;
let cloud;

// A fresh app for each test (library.js starts Firebase as it loads).
async function start({ firebase = true, local = [] } = {}) {
  h.config = firebase ? { apiKey: 'test' } : null;
  h.cloud = cloud = firebase ? fakeCloud() : null;
  h.stored = local;
  h.saved = [];
  vi.resetModules();
  ({ useLibrary } = await import('./library.js'));
  const hook = renderHook(() => useLibrary());
  if (firebase) await waitFor(() => expect(cloud.auth).toBeTypeOf('function'));
  return hook;
}
const signIn = (user = ME) => act(async () => cloud.auth(user));
const signedOut = () => act(async () => cloud.auth(null));
const online = (books, meta = FROM_SERVER) => act(async () => cloud.snapshot(books, meta));
const setOnline = (on) => {
  Object.defineProperty(navigator, 'onLine', { value: on, configurable: true });
  window.dispatchEvent(new Event(on ? 'online' : 'offline'));
};

beforeEach(() => setOnline(true));
afterEach(() => vi.restoreAllMocks());

describe('without Firebase set up', () => {
  it('keeps books on this device only', async () => {
    const { result } = await start({ firebase: false, local: [book('Dune', 'Frank Herbert')] });
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.available).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.sync).toBe('local');
    expect(result.current.books.map((b) => b.title)).toEqual(['Dune']);
  });
});

describe('signed out', () => {
  it("waits for Firebase to say who's signed in before showing anything", async () => {
    const { result } = await start({ local: [book('Dune', 'Frank Herbert')] });
    expect(result.current.user).toBeUndefined();
    expect(result.current.loaded).toBe(false);
    await signedOut();
    expect(result.current.user).toBeNull();
    expect(result.current.books.map((b) => b.title)).toEqual(['Dune']);
    expect(result.current.ready).toBe(true);
  });

  it('saves changes on this device, and never sends them online', async () => {
    const { result } = await start();
    await signedOut();
    let added;
    act(() => {
      added = result.current.add({ title: 'Emma', author: 'Jane Austen' });
    });
    await waitFor(() => expect(h.saved.at(-1)?.map((b) => b.title)).toEqual(['Emma']));
    act(() => result.current.update(added.id, { read: true }));
    await waitFor(() => expect(h.saved.at(-1)[0].read).toBe(true));
    act(() => result.current.remove(added.id));
    await waitFor(() => expect(h.saved.at(-1)).toEqual([]));
    expect(cloud.put).not.toHaveBeenCalled();
    expect(cloud.patch).not.toHaveBeenCalled();
    expect(cloud.remove).not.toHaveBeenCalled();
  });

  it('turns a failed sign-in into a message you can act on', async () => {
    const { result } = await start();
    await signedOut();
    cloud.signIn.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/unauthorized-domain' }));
    await act(async () => result.current.signIn());
    expect(result.current.message).toEqual({ kind: 'error', text: expect.stringContaining('Authorized domains') });
  });
});

describe('signed in', () => {
  it('shows your online books, not the ones on this device', async () => {
    const { result } = await start();
    await signIn();
    expect(cloud.uid).toBe('user-1');
    await online([book('Middlemarch', 'George Eliot')]);
    expect(result.current.books.map((b) => b.title)).toEqual(['Middlemarch']);
  });

  it("isn't ready until the latest copy has come from the server, not just the one saved on the phone", async () => {
    const { result } = await start();
    await signIn();
    await online([book('Old copy', 'A')], FROM_CACHE);
    expect(result.current.loaded).toBe(true);
    expect(result.current.ready).toBe(false);
    expect(result.current.sync).toBe('offline');
    await online([book('Latest', 'A')]);
    expect(result.current.ready).toBe(true);
    expect(result.current.sync).toBe('synced');
  });

  it('is ready at once when offline, with what was saved on the phone', async () => {
    setOnline(false);
    const { result } = await start();
    await signIn();
    await online([book('Saved copy', 'A')], FROM_CACHE);
    expect(result.current.ready).toBe(true);
    expect(result.current.sync).toBe('offline');
  });

  it('says "saving" while changes are on their way, and "offline" when the connection drops', async () => {
    const { result } = await start();
    await signIn();
    await online([], { pending: true, fromCache: false });
    expect(result.current.sync).toBe('saving');
    act(() => setOnline(false));
    expect(result.current.sync).toBe('offline');
  });

  it('sends every change to your online library', async () => {
    const { result } = await start();
    await signIn();
    await online([]);
    let added;
    act(() => {
      added = result.current.add({ title: 'Emma', author: 'Jane Austen' });
    });
    expect(cloud.put).toHaveBeenCalledWith('user-1', expect.objectContaining({ title: 'Emma', id: added.id, read: false }));
    act(() => result.current.update(added.id, { read: true }));
    expect(cloud.patch).toHaveBeenCalledWith('user-1', added.id, { read: true });
    act(() => result.current.remove(added.id));
    expect(cloud.remove).toHaveBeenCalledWith('user-1', added.id);
    act(() => result.current.addMany([{ title: 'A' }, { title: 'B' }], { list: 'wishlist' }));
    expect(cloud.putMany).toHaveBeenCalledWith('user-1', [expect.objectContaining({ title: 'A', list: 'wishlist' }), expect.objectContaining({ title: 'B', list: 'wishlist' })]);
    expect(result.current.message.text).toBe('Added 2 books to your wishlist.');
  });

  it('turns a refused change into a message you can act on', async () => {
    const { result } = await start();
    await signIn();
    await online([]);
    cloud.put.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'permission-denied' }));
    await act(async () => {
      result.current.add({ title: 'Emma' });
    });
    await waitFor(() => expect(result.current.message?.text).toMatch(/refused the change \(permission denied\)/));
  });

  it('reports a problem with the online library', async () => {
    const { result } = await start();
    await signIn();
    await act(async () => cloud.onError(Object.assign(new Error('x'), { code: 'unavailable' })));
    expect(result.current.message.kind).toBe('error');
  });
});

describe('moving the books on this device online, on first sign-in', () => {
  const onPhone = [
    book('Dune', 'Frank Herbert', { isbn: '9780441013593' }),
    book('Jane Eyre', 'Charlotte Brontë'),
    book('Emma', 'Jane Austen'),
  ];

  it('moves them, then clears them from this device', async () => {
    const { result } = await start({ local: onPhone });
    await signIn();
    await online([]);
    await waitFor(() => expect(cloud.putMany).toHaveBeenCalledTimes(1));
    expect(cloud.putMany).toHaveBeenCalledWith('user-1', onPhone);
    await waitFor(() => expect(result.current.message?.text).toBe('Moved 3 books from this device into your online library.'));
    await waitFor(() => expect(h.saved.at(-1)).toEqual([]));
  });

  it("skips books already online: the same ISBN, or the same title and author, whatever the capitals, accents or spaces", async () => {
    const { result } = await start({ local: onPhone });
    await signIn();
    await online([book('Something else', 'X', { id: 'o1', isbn: '9780441013593' }), book('jane  eyre', 'charlotte bronte', { id: 'o2' })]);
    await waitFor(() => expect(cloud.putMany).toHaveBeenCalledTimes(1));
    expect(cloud.putMany.mock.calls[0][1].map((b) => b.title)).toEqual(['Emma']);
    await waitFor(() => expect(result.current.message?.text).toBe('Moved 1 book from this device into your online library. 2 were already there.'));
  });

  it("waits for the server's copy, so it doesn't upload books that are already there", async () => {
    await start({ local: onPhone });
    await signIn();
    await online([], FROM_CACHE); // the phone's saved copy might be out of date
    expect(cloud.putMany).not.toHaveBeenCalled();
    await online(onPhone.map((b) => ({ ...b, id: `online-${b.id}` })));
    await waitFor(() => expect(cloud.putMany).toHaveBeenCalledWith('user-1', []));
  });

  it('keeps them on this device until the upload has finished', async () => {
    let finish;
    const { result } = await start({ local: onPhone });
    cloud.putMany.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    await signIn();
    await online([]);
    await waitFor(() => expect(cloud.putMany).toHaveBeenCalled());
    expect(h.saved.some((list) => list.length === 0)).toBe(false);
    await act(async () => finish());
    await waitFor(() => expect(h.saved.at(-1)).toEqual([]));
    expect(result.current.message.kind).toBe('info');
  });

  it("keeps them on this device if the upload fails, and says so", async () => {
    const { result } = await start({ local: onPhone });
    cloud.putMany.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'auth/network-request-failed' }));
    await signIn();
    await online([]);
    await waitFor(() => expect(result.current.message?.text).toBe('Could not move your books online: No internet connection. Sign in once you are back online.'));
    expect(h.saved.some((list) => list.length === 0)).toBe(false);
  });

  it('moves them only once, however many updates come from the server', async () => {
    await start({ local: onPhone });
    await signIn();
    await online([]);
    await waitFor(() => expect(cloud.putMany).toHaveBeenCalledTimes(1));
    await online(onPhone);
    await online(onPhone);
    expect(cloud.putMany).toHaveBeenCalledTimes(1);
  });

  it('does nothing when there are no books on this device', async () => {
    await start();
    await signIn();
    await online([book('Middlemarch', 'George Eliot')]);
    expect(cloud.putMany).not.toHaveBeenCalled();
  });
});
