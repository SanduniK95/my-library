# My Library

A small home-library app in the style of a face-out bookcase: your books stand on wooden shelves against a cream wall.

Live at https://sandunik95.github.io/my-library/ (every push to `main` that passes the checks is published there; see [Checks](#checks)).

- **Bookcase** and **Wishlist** tabs
- Search by title, author or series (accents are ignored, so "garcia" finds "García"). Search looks in both lists and says plainly whether you have the book: on your bookcase, on your wishlist, or not at all (with a button to add it)
- **Series**: give a book a series name and its number in the series. Sort by **Series** to see each series in reading order. A CSV import can bring them in from a "Series" column (and a "Series number" column).
- Filter by **All / Read / Not read**, and sort by newest first, title, author or series. On phones these sit behind the **Filter and sort** button beside the list switch, and the sync status is a small dot on your avatar
- **Pick my next read**: finished a book? Get a blind date with one of your unread books: pick one from a shelf of wrapped books and it slides forward, in brown paper with a tag of four spoiler-free clues, written by Gemini (Firebase AI Logic) from the book's synopsis on Google Books or Open Library. Each book's clues are written once and saved with the book, so your other devices get them too. Pull the ribbon and tear the paper open to meet the book (or tap Unwrap it), or put it back and choose another. On phones the button floats above the Scan / Add bar; on bigger screens it sits in the toolbar
- A gold bookmark marks a book as read. Click the bookmark spot on a book to switch it, or open the book.
- Covers: press **Find covers** to search Open Library and Google Books by title and author, then pick the edition that looks like your copy. The app keeps a small copy of the picture when the site allows it, and quietly remembers that edition's ISBN. You can also upload a photo or paste an image link. Books without a cover get a drawn one.
- **Scan** a book's ISBN barcode with the camera (or a photo of it, or type the ISBN). The title, author and cover fill themselves in (from Open Library, with Google Books as a backup, using the Firebase key with the Books API enabled; if the edition has no cover, the app looks one up by title and author), and you're warned if you already have the book on your bookcase or wishlist. Handy in a bookshop too.
- Adding a book you already have shows a warning as you type, matching by ISBN or by title and author (accents, capitals and subtitles ignored). You can still **Add anyway**; if the match is on your wishlist, you can move it to the bookcase instead.
- **Lend a book**: open it and tap **Lend this book**, then type who's borrowing it (or tap someone you've lent to before). A slip of paper with their name sticks out of the book on your shelf, the line under the title counts how many are lent out, and searching for the book says who has it. Tap **It's back** when it's home. Only the name is kept, and only while the book is lent; it syncs to your other devices and is kept in backups.
- When a wishlist book arrives, open it and choose **Got it → move to bookcase**.
- **Import from CSV** (in Settings: tap your avatar at the top right) adds a list of books from a spreadsheet: a Title column and an Author column, or titles in the first column and authors in the second. You see the list first, choose Bookcase or Wishlist and Read or Not read, and books you already have (or that are listed twice) are skipped. Imported books start with drawn covers.

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5173.

## Install it on your Android phone

The app is a PWA: once it's published at an https address, Chrome can install it like a normal app, with its own icon, full screen, and it works offline.

### 1. Build it

```
npm run build
```

This makes a `dist` folder holding the whole app. Your books are never part of it.

### 2. Publish the `dist` folder (free)

**Netlify (easiest):** create a free account at netlify.com, open **Netlify Drop** (app.netlify.com/drop) and drag the `dist` folder onto the page. You get an address like `https://something.netlify.app`, which you can rename under Site configuration. To update the app later, run `npm run build` again and drag the new `dist` onto the site's **Deploys** page.

**GitHub Pages:** this repository already publishes itself: GitHub Actions (`.github/workflows/deploy.yml`) runs the checks and deploys every push to `main`. To build for a GitHub Pages site by hand, note that the site lives under `/<repo-name>/`, so set `BASE_PATH` before building. In PowerShell:

```
$env:BASE_PATH='/<repo-name>/'; npm run build
```

### 3. Install on the phone

Open the address in **Chrome** on your phone, then tap **Install app** (or ⋮ → *Add to Home screen* → *Install*). From then on, open it from its icon.

- Updates: after you publish a new build, the app picks it up the next time it's opened with internet.
- Your library lives on the phone. Use **Download backup** in Settings now and then and keep the file somewhere safe, such as Google Drive.

## Scanning from this computer's dev server

Once the app is published and installed, scanning just works. To try it on your phone before publishing, note that browsers only allow the live camera on https pages, so run:

```
npm run dev:phone
```

Open the **Network** address it prints (https://192.168…) on your phone. The first time, the browser warns that the certificate isn't trusted, because it's a home-made one for this computer: choose *Advanced → Continue* to go on. Without https, **Take or choose a photo** still works.

Note: books are saved per browser, so books added on the phone are kept on the phone, not on this computer. Use Download / Restore backup in Settings to move them across.

## Where your books are kept

**Signed in (avatar menu → Sign in with Google):** books live in Firebase Firestore under your Google account, so every device you sign in on shows the same library. Each device also keeps an offline copy; changes made offline sync when you're back online. The first sign-in on a device moves the books saved there into your online library, skipping ones already there (matched by ISBN, or title and author). Signing out removes the device's copy; your books stay online.

**Signed out:** books are saved in this browser's IndexedDB, on this device only.

Either way, **Download backup** in Settings (avatar menu → Settings) saves everything to a file, and **Restore backup** loads it back (replacing the current library).

### Firebase setup

- Web app settings: `src/firebaseConfig.js` (not secret; set it to `null` to run without sync).
- Security rules: `firestore.rules`, pasted into Firebase console → Firestore Database → Rules. Only the signed-in owner can read or change their books, and only book-shaped records are accepted. A new field on books (as `lentTo` was for lending) has to be added there, and the rules pasted in again, **before** the app that uses it is published; otherwise saving it fails while signed in.
- Google sign-in must allow the site's domain: Firebase console → Authentication → Settings → Authorized domains.
- Blind-date clues: Firebase console → AI Logic, with the **Gemini Developer API**. App Check (reCAPTCHA Enterprise, site key in `src/firebaseConfig.js`) is required for it; the browser key's API restrictions must include Firebase App Check API and Firebase AI Logic API.

## Checks

```
npm run check
```

runs all three, as GitHub does before publishing:

- `npm run lint`: ESLint.
- `npm test`: unit tests (Vitest) for searching, sorting, backups, CSV import, ISBNs, duplicates, clues, lending and syncing (with a stand-in for Firebase, so the real library is never touched).
- `npm run test:e2e`: Playwright opens the built app in Chrome at phone size and goes through the main journeys (adding, searching, backups, the windows, lending, the blind date), with an accessibility check (axe, WCAG 2.1 AA) on each screen. These tests can't reach the internet or Firebase.

## How the code is laid out

- `src/App.jsx` puts the screen together; each part has its own file and its own stylesheet beside it (`Header.jsx` and `Header.css`, `Bookcase`, `BookDialog`, `LendSheet`, `BlindDate`…).
- `src/ui/`: what every window shares: `Dialog`, `Button`, `Segmented` (the Read / Not read switch), the icons and the form styles.
- `src/styles/base.css`: the app's colours, text sizes and corners, named in one place (`--green`, `--text-m`, `--radius-l`…). Change one there to change it everywhere.
- Data: `library.js` (saving and syncing), `cloud.js` (Firebase), `storage.js` (the device's copy), `backup.js`, `shelf.js` (search, filter and sort), `lending.js`.

Ideas we've set aside for later (such as sharing clues between people) are in [IDEAS.md](IDEAS.md).
