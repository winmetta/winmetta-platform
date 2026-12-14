import { defineConfig, devices } from '@playwright/test';
// BASE_URL points the suite at an already deployed site (the post-deploy check); no local server is started then.
const deployed = process.env.BASE_URL;
// Own port, so the tests never reuse a developer's dev server on 6001 (it serves unbuilt pages).
export default defineConfig({
  testDir: './tests',
  // CI defaults to half the cores; the tests share one read-only preview server, so use them all.
  workers: process.env.CI ? '100%' : undefined,
  use: { baseURL: deployed ?? 'http://127.0.0.1:6009' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: deployed
    ? undefined
    : {
        command: 'npm run preview -- --port 6009 --ignore-lock',
        url: 'http://127.0.0.1:6009',
        reuseExistingServer: false,
      },
});
