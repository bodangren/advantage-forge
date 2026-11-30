import { resolve } from 'node:path';
import type { Page } from 'playwright';
import { afterEach } from 'vitest';

const openPages = new Set<Page>();
const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const STAGE_GLOBAL = '__measureBrowserStage';

/** Registers a page for the per-case teardown sweep. */
export function trackPage<T extends Page>(page: T): T {
  openPages.add(page);
  return page;
}

/** Captures the shared Stage3D instance before a game mount starts. */
export async function prepareBrowserTeardown(page: Page): Promise<void> {
  // Keep native import() inside a string so Vitest does not rewrite it for SSR.
  const code =
    '(async () => { const module = await import(' +
    JSON.stringify(STAGE_URL) +
    '); const prototype = module.Stage3D.prototype;' +
    ' if (prototype.__measureTeardownPatched) return;' +
    ' prototype.__measureTeardownPatched = true;' +
    ' const original = prototype.frame;' +
    ' prototype.frame = function (...args) {' +
    ' window.__measureBrowserStage = this; return original.apply(this, args); };' +
    ' return true; })()';
  await page.evaluate(code);
}

async function bounded<T>(operation: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(label)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Destroys the mounted game, stops the shared renderer, then closes the page. */
export async function closePage(page: Page): Promise<void> {
  if (page.isClosed()) {
    openPages.delete(page);
    return;
  }
  try {
    await bounded(
      page.evaluate(async () => {
        const qc = (window as unknown as { __apk3d?: { go?: (route: unknown) => Promise<void> } }).__apk3d;
        if (qc && typeof qc.go === 'function') await qc.go({ name: 'select' });
      }),
      15_000,
      'mounted game teardown timed out',
    );
  } catch {
    // Page close below is the final fail-safe when the host cannot unmount.
  }
  try {
    await bounded(
      page.evaluate((key) => {
        const stage = (window as unknown as Record<string, { pause?: () => void } | undefined>)[key];
        if (stage && typeof stage.pause === 'function') stage.pause();
      }, STAGE_GLOBAL),
      5_000,
      'shared stage pause timed out',
    );
  } catch {
    // Page close below stops any remaining browser animation.
  }
  try {
    await page.close();
  } finally {
    openPages.delete(page);
  }
}

/** Closes every page still registered for this test file. */
export async function closeTrackedPages(): Promise<void> {
  for (const page of [...openPages]) await closePage(page);
}

afterEach(async () => {
  await closeTrackedPages();
});
