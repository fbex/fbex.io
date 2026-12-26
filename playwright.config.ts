import { defineConfig, devices } from '@playwright/test';

const PORT = 4329;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // The shader runs on the CPU here (see launchOptions). Parallel pages would
  // starve each other, and GSAP stretches its timeline when frames take long.
  workers: isCI ? 1 : undefined,
  expect: { timeout: 15_000 },
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Small on purpose: shader cost grows with the pixel count. 640 px
        // still gets the desktop layout (Tailwind's sm breakpoint).
        viewport: { width: 640, height: 360 },
        // CI runners have no GPU; render WebGL in software so the backdrop
        // tests exercise the real shader.
        launchOptions: {
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
  ],
  // Serves the existing dist/, so the tests see exactly what gets deployed.
  webServer: {
    // --ignore-lock keeps the server in the foreground: Astro otherwise
    // detaches it when run by a coding agent, and Playwright loses track of it.
    command: `npx astro preview --port ${PORT} --ignore-lock`,
    port: PORT,
    reuseExistingServer: false,
  },
});
