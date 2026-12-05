import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/probe', testMatch: /\.probe\.ts$/, workers: 1, reporter: [['list']],
  use: { launchOptions: { executablePath: process.env.ULARA_E2E_EXECUTABLE ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] } },
});
