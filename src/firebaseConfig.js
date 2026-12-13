// Firebase web app settings (Firebase console → Project settings → Your apps → Web app → Config).
// These values are not secret: they only say which project to talk to. The Firestore
// security rules (firestore.rules) are what keep each person's books private.
//
// Set this to null and the app works on its own, saving books in the browser only.
export const firebaseConfig = {
  apiKey: 'AIzaSyAIObVlG5EmZJiUVk3j0QoXAVPCgtgYkUs',
  authDomain: 'my-library-c272f.firebaseapp.com',
  projectId: 'my-library-c272f',
  storageBucket: 'my-library-c272f.firebasestorage.app',
  messagingSenderId: '258372110031',
  appId: '1:258372110031:web:99dded67dbf929bbc599ba',
};

// App Check proves requests come from this app, so nobody else can use its Gemini allowance
// (Firebase console → App Check → Apps → the web app → reCAPTCHA Enterprise → site key).
// The site key is not secret either. Empty means App Check is off.
export const appCheckSiteKey = '6LeOwUYuAAAAAG4PXVlzEBN3d6UHZNHZ_KZfntHd';
