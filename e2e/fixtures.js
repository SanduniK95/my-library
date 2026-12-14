// What every browser test starts from, and the helpers they share.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

export { expect };

// Each test: an empty browser, signed out, with no way to reach the internet. Only the app itself
// (localhost) loads, so no request ever reaches Firebase, Google Books, Open Library or Gemini.
// The app's Firebase part (its cloud-….js file) isn't loaded either, so it starts signed out at
// once instead of waiting on Firebase; signing in is tested in src/library.test.js.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/*', (route) => {
      const { hostname, pathname } = new URL(route.request().url());
      const local = hostname === 'localhost' || hostname === '127.0.0.1';
      return local && !/\/assets\/cloud-[^/]*\.js$/.test(pathname) ? route.continue() : route.abort();
    });
    await use(page);
  },
});

/** A test book, as the app saves it. */
export const book = (title, author, more = {}) => ({
  id: `t-${title}`,
  title,
  author,
  list: 'library',
  read: false,
  cover: '',
  isbn: '',
  addedAt: Date.now(),
  ...more,
});

/** Open the app with these books saved on the device (and the first-run tips already seen). */
export async function openWith(page, books = []) {
  // From a plain file on the same site, so the app isn't running yet: otherwise, on an empty
  // browser, it could save its own empty list over these books.
  await page.goto('/favicon.svg');
  await page.evaluate(async (list) => {
    localStorage.setItem('pickTipSeen', '1');
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('my-library', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(list, 'books');
        tx.oncomplete = () => {
          req.result.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, books);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My Library' })).toBeVisible();
}

/**
 * The accessibility check: axe looks at what's on screen against WCAG 2.1 A and AA (labels, names,
 * contrast, structure). It finds about a third of real problems; the rest need a person.
 */
export async function expectAccessible(page, screen) {
  // Let what's moving settle first: half-faded text would count as too faint. (Animations that
  // loop for ever, like the "writing your clues" shimmer, are left out.)
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity)
  );
  await page.waitForTimeout(150);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const found = violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `    ${n.target.join(' ')}\n      ${n.failureSummary.split('\n').join('\n      ')}`).join('\n')}`
  );
  expect(found, `Accessibility problems on ${screen}`).toEqual([]);
}
