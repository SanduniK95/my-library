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
  // The read ribbon is in front of the cover: what's under the middle of it is the bookmark.
  await expect(page.locator('#splash')).toBeHidden(); // the loading screen covers everything until it goes
  const onTop = await page.locator('.bookmark.is-read .ribbon').first().evaluate((r) => {
    r.scrollIntoView({ block: 'center' });
    const box = r.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return r.closest('.bookmark').contains(hit) ? true : `${hit.tagName}.${hit.className}`;
  });
  expect(onTop, 'the read ribbon should be in front of the cover').toBe(true);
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

test('lends a book, shows who has it, and puts it back', async ({ page }) => {
  await openWith(page, [...SHELF, book('Kindred', 'Octavia Butler', { lentTo: 'Leo' })]);
  // A book that's already lent: its slip, and the count under the title.
  await expect(page.getByRole('button', { name: /^Kindred Octavia Butler \(lent to Leo\)$/ })).toBeVisible();
  await expect(page.getByText('1 lent out')).toBeVisible();

  await page.getByRole('button', { name: /^Dune Frank Herbert/ }).click();
  const edit = page.getByRole('dialog', { name: 'Edit book' });
  await edit.getByRole('button', { name: /Lend this book/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Who’s borrowing Dune?' });
  await expect(sheet.getByLabel('Their name')).toBeFocused();
  await expect(sheet.getByRole('button', { name: 'Leo' })).toBeVisible(); // who has a book now is offered
  await expectAccessible(page, 'the lend sheet');

  // The phone's back button closes the sheet only.
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(edit).toBeVisible();

  await edit.getByRole('button', { name: /Lend this book/ }).click();
  await expect(sheet.getByRole('button', { name: 'Lend' })).toBeDisabled();
  await sheet.getByLabel('Their name').fill('  Amara ');
  await sheet.getByRole('button', { name: 'Lend' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(edit.getByRole('button', { name: /^Lent to Amara$/ })).toBeVisible();
  await expectAccessible(page, 'the window of a lent book');

  // Lending doesn't wait for Save: Cancel keeps it lent.
  await edit.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: /^Dune Frank Herbert \(lent to Amara\)$/ })).toBeVisible();
  await expect(page.getByText('2 lent out')).toBeVisible();
  await page.getByRole('searchbox').fill('dune');
  await expect(page.getByRole('status').filter({ hasText: 'lent to Amara' })).toBeVisible();
  await expectAccessible(page, 'the bookcase with lent books');

  await page.reload();
  await page.getByRole('button', { name: /^Dune Frank Herbert \(lent to Amara\)$/ }).click();
  await edit.getByRole('button', { name: 'It’s back' }).click();
  await expect(edit.getByRole('button', { name: /Lend this book/ })).toBeVisible();
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /^Dune Frank Herbert$/ })).toBeVisible();
  await expect(page.getByText('1 lent out')).toBeVisible();

  // Amara is remembered for next time.
  await page.getByRole('button', { name: /^Emma Jane Austen/ }).click();
  await edit.getByRole('button', { name: /Lend this book/ }).click();
  await sheet.or(page.getByRole('dialog', { name: 'Who’s borrowing Emma?' })).getByRole('button', { name: 'Amara' }).click();
  await expect(page.getByRole('dialog', { name: 'Who’s borrowing Emma?' }).getByLabel('Their name')).toHaveValue('Amara');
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

test.describe('windows', () => {
  test('closing one puts you back on the button that opened it', async ({ page }) => {
    await openWith(page, SHELF);
    const dialog = page.getByRole('dialog');
    const account = page.locator('header').getByRole('button', { name: 'Account and settings' });
    const opened = [
      [page.locator('.actions').getByRole('button', { name: '+ Add book' }), 'Add a book'],
      [page.locator('.actions').getByRole('button', { name: 'Scan' }), 'Scan a barcode'],
      [page.getByRole('button', { name: 'Filter and sort' }), 'Filter and sort'],
      [page.getByRole('button', { name: /^Dune Frank Herbert/ }), 'Edit book'],
      [account, 'Settings', () => page.getByRole('menuitem', { name: 'Settings' }).click()],
    ];
    for (const [button, name, then] of opened) {
      for (const close of [() => page.keyboard.press('Escape'), () => page.goBack()]) {
        await button.click();
        await then?.();
        await expect(page.getByRole('dialog', { name })).toBeVisible();
        await close();
        await expect(dialog).toHaveCount(0);
        await expect(button).toBeFocused();
      }
    }
  });

  test('a half-filled form stays open when you back out of choosing a photo', async ({ page }) => {
    await openWith(page);
    await page.getByRole('button', { name: '+ Add book' }).first().click();
    const title = page.getByRole('dialog').getByLabel('Title');
    await title.fill('Half typed');
    // What the browser sends when the photo picker is closed without choosing.
    await page.locator('dialog input[type="file"]').dispatchEvent('cancel', { bubbles: true });
    await expect(title).toHaveValue('Half typed');
  });

  test('a half-filled form stays open when you select text past its edge; a click outside closes it', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await openWith(page);
    await page.getByRole('button', { name: '+ Add book' }).first().click();
    const title = page.getByRole('dialog').getByLabel('Title');
    await title.fill('Half typed');
    const box = await title.boundingBox();
    await page.mouse.move(box.x + 60, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(10, box.y + 10, { steps: 5 });
    await page.mouse.up();
    await expect(title).toHaveValue('Half typed');

    await page.mouse.click(10, 10);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('"No" to removing a book leaves its window open', async ({ page }) => {
    await openWith(page, SHELF);
    await page.getByRole('button', { name: /^Dune Frank Herbert/ }).click();
    const remove = page.getByRole('dialog', { name: 'Edit book' }).getByRole('button', { name: 'Remove', exact: true });
    const question = page.getByRole('alertdialog', { name: 'Remove this book?' });
    await remove.click();
    await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expectAccessible(page, 'the question before removing a book');
    await page.goBack();
    await expect(question).toHaveCount(0);
    await expect(remove).toBeFocused();
  });

  test('scanning and filtering are accessible', async ({ page }) => {
    await openWith(page, SHELF);
    await page.locator('.actions').getByRole('button', { name: 'Scan' }).click();
    await expect(page.getByRole('dialog', { name: 'Scan a barcode' })).toBeVisible();
    await expectAccessible(page, 'the scanner');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Filter and sort' }).click();
    await expect(page.getByRole('dialog', { name: 'Filter and sort' })).toBeVisible();
    await expectAccessible(page, 'the filter and sort sheet');
  });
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
