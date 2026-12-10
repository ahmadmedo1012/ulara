import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  outputDir: 'probe-tmp/out',
  use: { baseURL: 'http://localhost:5314' },
  reporter: [['list']],
});
