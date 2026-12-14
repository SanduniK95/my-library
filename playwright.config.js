// The browser tests (npm run test:e2e): the app's main journeys, run in a real browser at phone
// size, on the built app, with an accessibility check on each screen (e2e/).
//
// They never touch your account or your Firebase data: each test starts signed out with an empty
// browser, puts in its own test books, and the app can't reach the internet (see e2e/fixtures.js).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // More at once and the browsers, each starting a 3D scene, crowd the test server out.
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block', // each test gets the app fresh, not a stored copy
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
