// The app's main journeys, at phone size, with an accessibility check on each screen.
import { book, expect, expectAccessible, openWith, test } from './fixtures.js';

const SHELF = [
  book('Dune', 'Frank Herbert', { clues: ['A desert planet.', 'Spice is everything.'], cluesFor: 'Dune|Frank Herbert' }),
  book('Emma', 'Jane Austen', { clues: ['Matchmaking goes awry.'], cluesFor: 'Emma|Jane Austen' }),
  book('Jane Eyre', 'Charlotte Brontë', { clues: ['A governess with a secret.'], cluesFor: 'Jane Eyre|Charlotte Brontë' }),
  book('Middlemarch', 'George Eliot', { clues: ['A town in the Midlands.'], cluesFor: 'Middlemarch|George Eliot' }),
  book('Piranesi', 'Susanna Clarke', { clues: ['A house of endless halls.'], cluesFor: 'Piranesi|Susanna Clarke' }),
  book('The Hobbit', 'J. R. R. Tolkien', { read: true }),
];

test('opens, with empty shelves on a first visit', async ({ page }) => {
  await openWith(page);
  await expect(page.getByText('Your shelves are empty.')).toBeVisible();
  await expectAccessible(page, 'the empty bookcase');
});

test('opens with your books, and shows the bookcase', async ({ page }) => {
  await openWith(page, SHELF);
  for (const b of SHELF) await expect(page.getByText(b.title, { exact: true }).first()).toBeVisible();
  await expectAccessible(page, 'the bookcase');
});

test('adds a book by hand, and keeps it after a reload', async ({ page }) => {
  await openWith(page);
  await page.getByRole('button', { name: '+ Add book' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Add a book' })).toBeVisible();
  await expectAccessible(page, 'the Add a book form');

  await dialog.getByLabel('Title').fill('The Left Hand of Darkness');
  await dialog.getByLabel('Author').fill('Ursula K. Le Guin');
  await dialog.getByRole('button', { name: '✓ Read' }).click();
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('The Left Hand of Darkness').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('The Left Hand of Darkness').first()).toBeVisible();
});

test('warns before adding a book you already have', async ({ page }) => {
  await openWith(page, SHELF);
  await page.getByRole('button', { name: '+ Add book' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('The Hobbit: or There and Back Again');
  await dialog.getByLabel('Author').fill('Tolkien');
  await expect(dialog.getByRole('button', { name: 'Add anyway' })).toBeVisible();
});

test('searches by title, author and series', async ({ page }) => {
  await openWith(page, [...SHELF, book('The Fellowship of the Ring', 'J. R. R. Tolkien', { series: 'The Lord of the Rings', seriesNumber: '1' })]);
  const search = page.getByRole('searchbox');

  await search.fill('austen');
  await expect(page.getByText('Emma', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Dune', { exact: true })).toHaveCount(0);

  await search.fill('lord of the rings');
  await expect(page.getByText('The Fellowship of the Ring').first()).toBeVisible();
  await expect(page.getByText('Emma', { exact: true })).toHaveCount(0);
  await expectAccessible(page, 'search results');

  await search.fill('');
  await expect(page.getByText('Dune', { exact: true }).first()).toBeVisible();
});

test('downloads a backup, and restores it with nothing lost', async ({ page }) => {
  await openWith(page, SHELF);
  const savedBooks = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open('my-library', 1);
          req.onsuccess = () => {
            const get = req.result.transaction('kv').objectStore('kv').get('books');
            get.onsuccess = () => {
              req.result.close();
              resolve(get.result);
            };
          };
        })
    );
  const openSettings = async () => {
    await page.locator('header').getByRole('button', { name: 'Account and settings' }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();
  };

  await openSettings();
  await expectAccessible(page, 'Settings');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download backup/ }).click();
  const file = await (await downloading).path();
  await page.getByRole('button', { name: 'Back to your bookcase' }).click();

  // Delete a book, then bring everything back.
  await page.getByText('Dune', { exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Dune', { exact: true })).toHaveCount(0);

  await openSettings();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles(file);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByText('Dune', { exact: true }).first()).toBeVisible();
  // The clues too, though not the empty series fields that restoring adds.
  await expect.poll(async () => (await savedBooks()).map(({ series: _s, seriesNumber: _n, ...b }) => b)).toEqual(SHELF);
});

test.describe('blind date with a book', () => {
  test('pick a parcel, pull the ribbon, unwrap it and meet the book', async ({ page }) => {
    await openWith(page, SHELF);
    await page.getByRole('button', { name: /Pick my next read/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Blind date with a book' })).toBeVisible();
    await expectAccessible(page, 'the blind-date shelf');

    await dialog.locator('.shelf-pick').first().click();
    await expect(dialog.getByText('Clues')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Pull the ribbon' })).toBeVisible();
    await expectAccessible(page, 'the wrapped parcel');

    await dialog.getByRole('button', { name: 'Pull the ribbon' }).click();
    await expect(dialog.locator('.blind-parcel.untied')).toBeVisible({ timeout: 5000 });
    await dialog.getByRole('button', { name: 'Unwrap it' }).click();

    await expect(dialog.getByText('Your next read')).toBeVisible({ timeout: 8000 });
    await expect(dialog.getByRole('button', { name: 'Open this book' })).toBeVisible();
    await expectAccessible(page, 'the unwrapped book');
  });

  test('"Unwrap it" does the whole thing, and "Pick again" goes back to the shelf', async ({ page }) => {
    await openWith(page, SHELF);
    await page.getByRole('button', { name: /Pick my next read/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('.shelf-pick').first().click();
    await dialog.getByRole('button', { name: 'Unwrap it' }).click();
    await expect(dialog.getByText('Your next read')).toBeVisible({ timeout: 8000 });
    await dialog.getByRole('button', { name: 'Pick again' }).click();
    await expect(dialog.locator('.shelf-pick').first()).toBeVisible();
  });

  test('with "reduce motion" on, it fades instead, and still gets there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWith(page, SHELF);
    await page.getByRole('button', { name: /Pick my next read/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('.shelf-pick').first().click();
    await dialog.getByRole('button', { name: 'Unwrap it' }).click();
    await expect(dialog.getByText('Your next read')).toBeVisible({ timeout: 8000 });
  });

  test("on a phone that can't run three.js, the paper stands in and it still unwraps", async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/i.test(type) ? null : get.call(this, type, ...rest);
      };
    });
    await openWith(page, SHELF);
    await page.getByRole('button', { name: /Pick my next read/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('.shelf-pick').first().click();
    await expect(dialog.locator('.t3-fallback')).toBeVisible();
    await dialog.getByRole('button', { name: 'Unwrap it' }).click();
    await expect(dialog.getByText('Your next read')).toBeVisible({ timeout: 8000 });
  });
});
