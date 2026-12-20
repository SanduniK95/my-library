// The basics first (before any component, so theirs come after), then what every window's forms share; each component brings its own styles.
import './styles/base.css';
import './ui/forms.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerSW } from 'virtual:pwa-register';
import { updateCheckDone, updateFound } from './startup.js';

// Keep the installed app up to date: check for a new version when the app is
// opened or brought back to the front (Android often resumes it instead of
// restarting), and every 30 minutes while it's open. When one has been
// downloaded, reload into it, but never while a dialog is open.
const reloadWhenIdle = () => {
  if (document.querySelector('dialog[open]')) setTimeout(reloadWhenIdle, 2000);
  else window.location.reload();
};
// Nothing to check without a connection or service worker support (or in dev mode).
if (import.meta.env.DEV || !navigator.onLine || !('serviceWorker' in navigator)) updateCheckDone();

registerSW({
  immediate: true,
  onNeedReload: reloadWhenIdle,
  onRegisterError: updateCheckDone,
  onRegisteredSW(_url, registration) {
    if (!registration) return updateCheckDone();

    // On opening, look for a new version while the loading screen is up. If an
    // older version is running and a new one is found, the page reloads into it.
    if (navigator.onLine) {
      registration
        .update()
        .then(() => {
          const incoming = registration.installing || registration.waiting;
          if (incoming && navigator.serviceWorker.controller) updateFound();
          else updateCheckDone();
        })
        .catch(updateCheckDone);
    }

    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    setInterval(check, 30 * 60 * 1000);
  },
});

// Ask the phone to keep the library even when storage runs low.
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
