import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { registerSW } from 'virtual:pwa-register';

// Keep the installed app up to date: check for a new version when the app is
// opened or brought back to the front (Android often resumes it instead of
// restarting), and every 30 minutes while it's open. When one has been
// downloaded, reload into it, but never while a dialog is open.
const reloadWhenIdle = () => {
  if (document.querySelector('dialog[open]')) setTimeout(reloadWhenIdle, 2000);
  else window.location.reload();
};
registerSW({
  immediate: true,
  onNeedReload: reloadWhenIdle,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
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
