import { defineConfig, devices } from '@playwright/test';

/**
 * Visual regression and behavioural checks.
 *
 * Determinism is enforced deliberately: a single worker, a fixed viewport, a
 * fixed device scale factor, and software rendering. A flaky visual suite gets
 * ignored within a week, which is worse than having none.
 */

/**
 * Which port the suite drives, overridable with `PW_PORT`.
 *
 * The default stays 3000, so CI and a bare `npm run test:visual` behave exactly
 * as before. The override exists because `vite.config.ts` pins `server.port` to
 * 3000 *without* `strictPort`: a dev server already holding 3000 does not make
 * Vite fail, it makes Vite quietly serve on 3001. Playwright would then find
 * something alive on 3000, honour `reuseExistingServer`, and run the entire
 * suite against somebody else's checkout. That failure presents as a pile of
 * render bugs, which is the most expensive possible way to be wrong.
 *
 * So the port is threaded through all three places that must agree: the
 * `baseURL` the specs navigate against, the `url` Playwright polls, and the dev
 * server's own flags. `--strictPort` goes with it so a busy port is a loud
 * failure rather than a silent reassignment.
 */
const PORT = Number(process.env.PW_PORT ?? 3000);
const ORIGIN = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: false,
  // SwiftShader does not gain a GPU from a second worker. Run 43983652687
  // already used one worker; a second context would only add another
  // rasteriser on the same cores.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,

  /**
   * Per-test budget for the behavioural project.
   *
   * The engine-eval project overrides this. Its previous override was 600s per
   * hull, and on run 43983652687 every hull consumed the entire 600s inside a
   * canvas readback or a screenshot stability wait, which is where the 1h 14m
   * went. 90s is enough for a behavioural spec once a frame actually finishes,
   * and a hang fails here instead of stacking ten-minute stalls.
   */
  timeout: 90_000,
  /**
   * Caps a wedged suite. The job timeout is the other half: this stops
   * Playwright itself, the workflow timeout stops the runner.
   */
  globalTimeout: process.env.CI ? 30 * 60 * 1000 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    baseURL: ORIGIN,
    // A retained trace of a multi-minute WebGL test screenshots every action.
    // Five of those, kept after failure, are what pushed the runner into
    // closing the browser late in run 43983652687. CI keeps the HTML report.
    trace: process.env.CI ? 'off' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      // Headless Chromium has no GPU; SwiftShader gives a deterministic
      // software WebGL2 implementation, which is what makes pixels comparable
      // from run to run and machine to machine. The dev server this config
      // starts pairs these flags with VITE_SOFTWARE_RENDER, which drops the
      // passes SwiftShader cannot finish. The production composer is unchanged.
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--disable-lcd-text',
        '--disable-dev-shm-usage',
        '--disable-gpu-sandbox',
      ],
    },
  },

  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    },
  },

  projects: [
    {
      // What pull requests and pushes run. One interaction per spec.
      name: 'behaviour',
      testMatch: /render\.spec\.ts/,
    },
    {
      // Five hulls, three conditions, a reload, and stills. Nightly,
      // workflow_dispatch, and a PR labelled `visual` — not every push.
      name: 'engine-eval',
      testMatch: /engine-eval\.spec\.ts/,
      timeout: 240_000,
    },
  ],

  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      VITE_SOFTWARE_RENDER: 'true',
    },
  },
});
