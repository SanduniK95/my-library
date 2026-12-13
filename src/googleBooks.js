// Google Books requests use the Firebase project's key (with the Books API enabled
// for it), so the app has its own daily allowance instead of the shared, often
// used-up one. The key only works from the published site; elsewhere Google
// refuses and the app carries on with Open Library.
import { firebaseConfig } from './firebaseConfig.js';

export function googleBooksUrl(params) {
  const query = new URLSearchParams(params);
  if (firebaseConfig?.apiKey) query.set('key', firebaseConfig.apiKey);
  return `https://www.googleapis.com/books/v1/volumes?${query}`;
}
