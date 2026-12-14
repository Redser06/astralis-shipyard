/**
 * The Playwright dev server sets `VITE_SOFTWARE_RENDER=true`. The suite launches
 * Chromium on SwiftShader — GitHub-hosted runners have no GPU — and the full
 * pipeline does not finish a frame before a canvas readback. Run 43983652687
 * spent 1h 14m in those timeouts: each `page.evaluate` of the framebuffer sat
 * behind an in-flight software frame until the test budget ran out.
 *
 * Production builds leave the variable unset. What changes under the flag is
 * the cost of a frame, not which ship is on screen: no shadow map, no composer
 * (SMAA and bloom), and `frameloop="demand"` so the rasteriser stops between
 * interactions instead of filling the command buffer the readback then waits on.
 * Composer MSAA stays off in production too. SMAA is the anti-aliasing; the
 * composer's default of 8 was a second pass piled on top of it.
 */
export const SOFTWARE_RENDER =
  (import.meta as unknown as { env?: { VITE_SOFTWARE_RENDER?: string } }).env
    ?.VITE_SOFTWARE_RENDER === 'true';
