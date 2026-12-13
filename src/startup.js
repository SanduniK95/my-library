// The loading screen (#splash in index.html) stays up while the app gets ready:
// 1. it checks for a new version of the app and, if there is one, switches to it;
// 2. it waits for the latest books from your online library (when signed in and online).
// It never waits long: with a slow or missing connection the app opens anyway
// from the copy saved on the device, and keeps syncing in the background.

const splash = document.getElementById('splash');
const statusEl = splash?.querySelector('.splash-status');
const started = performance.now();

const MIN_SHOWN = 500; // ms, so a fast start doesn't flash
const UPDATE_CHECK_LIMIT = 3000; // ms to wait for the version check
const UPDATING_LIMIT = 10000; // ms to wait while a new version downloads
const OVERALL_LIMIT = 8000; // ms before the app opens regardless (unless updating)

export function setSplashStatus(text) {
  if (statusEl && splash?.isConnected) statusEl.textContent = text;
}

// ---- Version check -------------------------------------------------------

let resolveUpdate;
export const updateChecked = new Promise((resolve) => (resolveUpdate = resolve));
let updating = false;
let updateTimer = setTimeout(() => resolveUpdate(), UPDATE_CHECK_LIMIT);

export function updateCheckDone() {
  clearTimeout(updateTimer);
  resolveUpdate();
}

// A new version is downloading; the page reloads into it when it's ready.
export function updateFound() {
  updating = true;
  setSplashStatus('Updating to the latest version…');
  clearTimeout(updateTimer);
  updateTimer = setTimeout(() => resolveUpdate(), UPDATING_LIMIT);
}

// ---- Hiding the loading screen ----------------------------------------------

let hidden = false;
export function hideSplash() {
  if (hidden || !splash) return;
  hidden = true;
  const wait = Math.max(0, MIN_SHOWN - (performance.now() - started));
  setTimeout(() => {
    splash.classList.add('gone');
    splash.removeAttribute('aria-busy');
    setTimeout(() => splash.remove(), 400);
  }, wait);
}

// Safety net: never keep the app hidden for long.
setTimeout(function giveUp() {
  if (updating) updateChecked.then(hideSplash);
  else hideSplash();
}, OVERALL_LIMIT);
