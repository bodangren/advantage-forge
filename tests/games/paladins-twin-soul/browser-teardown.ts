import { resolve } from 'node:path';
import type { Page } from 'playwright';
import { afterEach } from 'vitest';

const openPages = new Set<Page>();
const STAGE_URL = `/@fs${resolve(process.cwd(), 'src/apk3d/stage/stage.ts')}`;
const STAGE_GLOBAL = '__measureBrowserStage';

export type CleanupStatus = 'already_closed' | 'not_mounted_before_init' | 'cleaned' | 'failed';
export type CleanupStep = 'inspect' | 'unmount' | 'pause' | 'verify' | 'close';

export interface CleanupFailure {
  step:
    | CleanupStep
    | 'go_missing'
    | 'stage_missing'
    | 'renderer_not_stopped'
    | 'game_still_mounted'
    | 'hook_remains'
    | 'stage_not_paused'
    | 'phaser_not_destroyed';
  message: string;
}

export interface CleanupResult {
  status: CleanupStatus;
  renderer: 'three' | 'phaser' | null;
  failures: CleanupFailure[];
}

export interface CleanupSnapshot {
  mounted: boolean;
  renderer: 'three' | 'phaser' | null;
  hasGo: boolean;
  hasStage: boolean;
}

export interface CleanupVerification {
  rendererStopped: boolean;
  gameUnmounted: boolean;
  hooksRemoved: boolean;
  stagePaused: boolean;
  phaserDestroyed: boolean;
}

export interface CleanupOperations {
  inspect(): Promise<CleanupSnapshot>;
  unmount(): Promise<void>;
  pauseStage(): Promise<void>;
  verify(renderer: 'three' | 'phaser' | null): Promise<CleanupVerification>;
  close(): Promise<void>;
}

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Runs the supported teardown in order and reports every failed step. */
export async function runCleanup(operations: CleanupOperations): Promise<CleanupResult> {
  const failures: CleanupFailure[] = [];
  let renderer: 'three' | 'phaser' | null = null;
  let snapshot: CleanupSnapshot;
  try {
    snapshot = await operations.inspect();
    renderer = snapshot.renderer;
  } catch (error) {
    failures.push({ step: 'inspect', message: errorMessage(error) });
    try {
      await operations.close();
    } catch (closeError) {
      failures.push({ step: 'close', message: errorMessage(closeError) });
    }
    return { status: 'failed', renderer, failures };
  }

  if (!snapshot.mounted) {
    try {
      await operations.close();
    } catch (error) {
      failures.push({ step: 'close', message: errorMessage(error) });
    }
    return {
      status: failures.length === 0 ? 'not_mounted_before_init' : 'failed',
      renderer,
      failures,
    };
  }

  if (!snapshot.hasGo)
    failures.push({ step: 'go_missing', message: 'supported host unmount is unavailable' });
  if (!snapshot.hasStage) {
    failures.push({ step: 'stage_missing', message: 'shared Stage3D instance was not captured' });
  }
  if (snapshot.hasGo) {
    try {
      await operations.unmount();
    } catch (error) {
      failures.push({ step: 'unmount', message: errorMessage(error) });
    }
  }
  if (snapshot.hasStage) {
    try {
      await operations.pauseStage();
    } catch (error) {
      failures.push({ step: 'pause', message: errorMessage(error) });
    }
  }
  try {
    const verified = await operations.verify(renderer);
    if (!verified.rendererStopped) {
      failures.push({ step: 'renderer_not_stopped', message: 'host still reports a mounted renderer' });
    }
    if (!verified.gameUnmounted) {
      failures.push({ step: 'game_still_mounted', message: 'game layer remains mounted' });
    }
    if (!verified.hooksRemoved) {
      failures.push({ step: 'hook_remains', message: 'game test hook remains after unmount' });
    }
    if (!verified.stagePaused) {
      failures.push({ step: 'stage_not_paused', message: 'shared Stage3D is not paused' });
    }
    if (renderer === 'phaser' && !verified.phaserDestroyed) {
      failures.push({ step: 'phaser_not_destroyed', message: 'Phaser canvas remains after destroy' });
    }
  } catch (error) {
    failures.push({ step: 'verify', message: errorMessage(error) });
  }
  try {
    await operations.close();
  } catch (error) {
    failures.push({ step: 'close', message: errorMessage(error) });
  }
  return { status: failures.length === 0 ? 'cleaned' : 'failed', renderer, failures };
}

/** Destroys the mounted game, stops the shared renderer, verifies both, then closes the page. */
export async function closePage(page: Page): Promise<CleanupResult> {
  if (page.isClosed()) {
    openPages.delete(page);
    return { status: 'already_closed', renderer: null, failures: [] };
  }
  const result = await runCleanup({
    inspect: () =>
      bounded(
        page.evaluate((key) => {
          const qc = (
            window as unknown as {
              __apk3d?: { renderer?: () => 'three' | 'phaser' | null; go?: unknown };
            }
          ).__apk3d;
          const renderer = typeof qc?.renderer === 'function' ? qc.renderer() : null;
          const stage = (window as unknown as Record<string, { pause?: () => void } | undefined>)[key];
          return {
            mounted: !!(
              document.querySelector('.game-layer.on') ||
              renderer ||
              (window as unknown as { __apk3dGame?: unknown }).__apk3dGame ||
              (window as unknown as { __apk3dView2d?: unknown }).__apk3dView2d
            ),
            renderer,
            hasGo: typeof qc?.go === 'function',
            hasStage: !!stage && typeof stage.pause === 'function',
          };
        }, STAGE_GLOBAL),
        5_000,
        'browser cleanup inspection timed out',
      ),
    unmount: () =>
      bounded(
        page.evaluate(async () => {
          const qc = (window as unknown as { __apk3d?: { go?: (route: unknown) => Promise<void> } }).__apk3d;
          if (!qc || typeof qc.go !== 'function') throw new Error('supported host unmount is unavailable');
          await qc.go({ name: 'select' });
        }),
        15_000,
        'mounted game teardown timed out',
      ),
    pauseStage: () =>
      bounded(
        page.evaluate((key) => {
          const stage = (window as unknown as Record<string, { pause?: () => void } | undefined>)[key];
          if (!stage || typeof stage.pause !== 'function') throw new Error('shared Stage3D is unavailable');
          stage.pause();
        }, STAGE_GLOBAL),
        5_000,
        'shared stage pause timed out',
      ),
    verify: (renderer) =>
      bounded(
        page.evaluate(
          ({ before, key }) => {
            const qc = (window as unknown as { __apk3d?: { renderer?: () => unknown } }).__apk3d;
            const rendererAfter = typeof qc?.renderer === 'function' ? qc.renderer() : null;
            const stage = (window as unknown as Record<string, { paused?: boolean } | undefined>)[key];
            return {
              rendererStopped: rendererAfter === null,
              gameUnmounted: !document.querySelector('.game-layer.on'),
              hooksRemoved: !(
                (window as unknown as { __apk3dGame?: unknown }).__apk3dGame ||
                (window as unknown as { __apk3dView2d?: unknown }).__apk3dView2d
              ),
              stagePaused: !!stage && stage.paused === true,
              phaserDestroyed: before !== 'phaser' || !document.querySelector('.game-layer canvas'),
            };
          },
          { before: renderer, key: STAGE_GLOBAL },
        ),
        5_000,
        'browser cleanup verification timed out',
      ),
    close: () => bounded(page.close(), 10_000, 'page close timed out'),
  });
  openPages.delete(page);
  if (result.status === 'failed') {
    throw new Error(
      `browser cleanup failed: ${result.status === 'failed' ? result.failures.map((failure) => `${failure.step}: ${failure.message}`).join('; ') : ''}`,
    );
  }
  return result;
}

/** Closes every page still registered for this test file. */
export async function closeTrackedPages(): Promise<void> {
  const failures: string[] = [];
  for (const page of [...openPages]) {
    try {
      await closePage(page);
    } catch (error) {
      failures.push(errorMessage(error));
    }
  }
  if (failures.length > 0) throw new Error(failures.join('; '));
}

afterEach(async () => {
  await closeTrackedPages();
});
