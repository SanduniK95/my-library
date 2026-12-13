# Ideas for later

Things we've talked about and decided not to build yet, with the thinking behind them.

## Shared blind-date clues (if the app is ever shared with other people)

**Today:** Gemini writes the "Blind date with a book" clues for each book once, and they're
saved on that person's own copy of the book (`clues` / `cluesFor` on `users/{uid}/books/{id}`).
That syncs them across one person's devices, but two people with the same book each pay for
their own set of clues.

**The idea:** keep one shared set of clues per book, for everyone. For example a
`sharedClues/{isbn}` collection (or a key made from the title and author when there's no ISBN).
The app would look there first and only ask Gemini when nobody has clues for that book yet.
Popular books would then be written once in total, so AI calls would drop a lot as more
people used the app.

**Why not now:** it's one person's app, so there's nothing to share yet. And a collection that
everyone can write to needs much more care than private books:

- **Who can write:** anyone signed in could save rude or spoiler-filled "clues" for everyone.
  Writing would need to move to a Cloud Function (so only Gemini's output is saved), which
  needs Firebase's pay-as-you-go Blaze plan.
- **Matching books:** the same book has many ISBNs (hardback, paperback, translations), so
  clues would need to be keyed by the work, not the edition (Open Library's work id is a
  good candidate).
- **Fixing bad clues:** a way to report or regenerate a poor set, since everyone would see it.
- **Privacy:** only the book's identity and its clues would be shared, never whose shelf it's on.

**If we build it:** keep the per-book copy as well (it's what makes clues appear instantly and
work offline), and add the shared lookup before the Gemini call in `src/clues.js`.
