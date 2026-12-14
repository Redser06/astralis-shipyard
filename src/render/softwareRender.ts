/**
 * The Playwright dev server sets `VITE_SOFTWARE_RENDER=true`. The suite launches
 * Chromium on SwiftShader — GitHub-hosted runners have no GPU — and the full
 * pipeline does not finish a frame before a canvas readback. Run 43983652687
 * spent 1h 14m in those timeouts: each `page.evaluate` of the framebuffer sat
 * behind an in-flight software frame until the test budget ran out.
 *
 * Playwright starts `vite` (`npm run dev`), so `import.meta.env.DEV` is true
 * there and the flag takes effect. `vite build` statically replaces `DEV` with
 * false, so a production bundle cannot honour the variable even if it is set
 * in the build environment. What changes under the flag is the cost of a
 * frame, not which ship is on screen: no shadow map, no composer (SMAA and
 * bloom), and `frameloop="demand"` so the rasteriser stops between
 * interactions instead of filling the command buffer the readback then waits on.
 */

// This tsconfig does not include `vite/client`, so the Vite env is named here.
declare global {
  interface ImportMeta {
    readonly env: {
      readonly DEV: boolean;
      readonly VITE_SOFTWARE_RENDER?: string;
    };
  }
}

export const SOFTWARE_RENDER =
  import.meta.env.DEV && import.meta.env.VITE_SOFTWARE_RENDER === 'true';
