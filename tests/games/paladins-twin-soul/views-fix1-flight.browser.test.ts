/**
 * Review fix round 1 runtime pins, part 2: the soul flight and the diver oracle
 * (Review A F3 with Review C F2; Review A F4).
 *
 * - Soul flight: after a captor strike, the new soul is first observed near the
 *   captor box, and after the settle it rests at its slot beside the paladin
 *   (fails at Red: each soul spawns at its final slot, so the first box is far
 *   from the captor). A mutation that spawns the soul at its slot fails these
 *   rows.
 * - Diver oracle: the test captures the actual diver id during the flight and
 *   compares that shade's own pre-dive and settled boxes (Review A F4). Chain
 *   D waits for the dive before the resize.
 *
 * Same section 15 rules as the contract file: one live mount at a time,
 * helper teardown, tracked pages with a 0-page afterAll, own server, bounded
 * labeled waits, one harness, fixed seeds, labeled live-geometry messages with
 * n > 0 asserted, no second process.
 */
import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeTrackedPages } from './browser-teardown.js';
import {
  canvasRect,
  closeHarness,
  launchBrowser,
  mountPaladin,
  setViewport,
  startServer,
} from './browser-harness.js';
import {
  captorOf,
  dispatchCommand,
  projectSnapshot,
  readHookScene,
  readHookState,
  requireScene,
  settleEvents,
  wrongOf,
  type HookScene,
} from './views-zone.js';
import { RECT_TOL_PX } from './layout-spec.js';

let server: ViteDevServer | undefined;
let browser: Browser | undefined;

beforeAll(async () => {
  server = await startServer();
  browser = await launchBrowser();
}, 120_000);

afterEach(async () => {
  await closeTrackedPages();
});

afterAll(async () => {
  await closeTrackedPages();
  const pages = (browser?.contexts() ?? []).flatMap((context) => context.pages());
  expect(pages.length, 'labeled open pages after the fix1 flight file').toBe(0);
  await closeHarness(browser, server);
});

function centerOf(box: { x: number; y: number; width: number; height: number }): {
  x: number;
  y: number;
} {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function gapOf(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

async function soulFlight(renderer: 'three' | 'phaser', caseLabel: string): Promise<void> {
  const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer });
  await setViewport(page, { width: 390, height: 844 }, caseLabel);
  const before = await requireScene(page, caseLabel);
  const stateBefore = await readHookState(page);
  const twinsBefore = stateBefore?.twins ?? -1;
  expect(twinsBefore, `labeled twins count above or at 0 at ${caseLabel}`).toBeGreaterThanOrEqual(0);
  const captor = captorOf(stateBefore);
  expect(captor, `labeled captor at ${caseLabel}`).not.toBeNull();
  const canvas = await canvasRect(page);
  expect(canvas, `labeled live canvas present at ${caseLabel}`).not.toBeNull();
  const projectedBefore = projectSnapshot(before, canvas!);
  expect(
    projectedBefore.souls.length,
    `labeled soul count above or at 0 at ${caseLabel}`,
  ).toBeGreaterThanOrEqual(0);
  const captorIndex = before.shades.findIndex((shade) => shade.id === captor);
  expect(captorIndex, `labeled captor shade in the scene at ${caseLabel}`).toBeGreaterThanOrEqual(0);
  const captorCss = centerOf(
    renderer === 'three'
      ? projectedBefore.shades[captorIndex]!
      : projectSnapshot(before, canvas!).shades[captorIndex]!,
  );
  const result = await dispatchCommand(page, { type: 'strike', shade: captor });
  expect(result, `labeled captor strike dispatched at ${caseLabel}`).toBe('ok');
  const soulCount = (): Promise<number> =>
    readHookScene(page).then((snapshot) => snapshot?.souls.length ?? -1);
  await expect.poll(soulCount, { timeout: 15_000 }).toBe(twinsBefore + 1);
  const flying = await readHookScene(page);
  expect(flying, `labeled scene read at first soul sighting at ${caseLabel}`).not.toBeNull();
  const firstSoulCss = centerOf(projectSnapshot(flying!, (await canvasRect(page))!).souls.at(-1)!);
  expect(
    gapOf(firstSoulCss, captorCss),
    `labeled new soul starts near its captor at ${caseLabel}`,
  ).toBeLessThanOrEqual(150);
  const settled = await settleEvents(page, `${caseLabel} settled`);
  expect(settled.souls.length, `labeled soul count follows twins at ${caseLabel} settled`).toBe(
    twinsBefore + 1,
  );
  const settledCanvas = await canvasRect(page);
  expect(settledCanvas, `labeled live canvas present at ${caseLabel} settled`).not.toBeNull();
  const projectedSettled = projectSnapshot(settled, settledCanvas!);
  const homeSoulCss = centerOf(projectedSettled.souls.at(-1)!);
  const paladinCss = centerOf(projectedSettled.paladin);
  expect(
    gapOf(homeSoulCss, paladinCss),
    `labeled settled soul rests beside the paladin at ${caseLabel}`,
  ).toBeLessThanOrEqual(0.45 * settledCanvas!.width);
}

async function diverOracle(renderer: 'three' | 'phaser', caseLabel: string): Promise<void> {
  const page = await mountPaladin(server!, browser!, { story: 'pip-is-brave', renderer });
  await setViewport(page, { width: 390, height: 844 }, caseLabel);
  const before: HookScene = await requireScene(page, caseLabel);
  const stateBefore = await readHookState(page);
  const wrong = wrongOf(stateBefore);
  expect(wrong, `labeled wrong shade at ${caseLabel}`).not.toBeNull();
  const result = await dispatchCommand(page, { type: 'strike', shade: wrong });
  expect(result, `labeled wrong strike dispatched at ${caseLabel}`).toBe('ok');
  let diverId: string | null = null;
  const diverSeen = (): Promise<string | null> =>
    readHookScene(page).then((snapshot) => {
      diverId = snapshot?.diver?.id ?? null;
      return diverId;
    });
  await expect.poll(diverSeen, { timeout: 15_000 }).not.toBeNull();
  expect(diverId, `labeled actual diver captured mid-flight at ${caseLabel}`).not.toBeNull();
  const preDive = before.shades.find((shade) => shade.id === diverId);
  expect(preDive, `labeled pre-dive box of the actual diver at ${caseLabel}`).toBeDefined();
  const settled = await settleEvents(page, `${caseLabel} settled`);
  expect(settled.diver, `labeled diver removed after it settles at ${caseLabel}`).toBeNull();
  const canvas = await canvasRect(page);
  expect(canvas, `labeled live canvas present at ${caseLabel}`).not.toBeNull();
  const post = (await readHookScene(page))?.shades.find((shade) => shade.id === diverId);
  expect(post, `labeled actual diver still placed at ${caseLabel}`).toBeDefined();
  if (preDive && post && canvas) {
    const preIndex = before.shades.findIndex((shade) => shade.id === diverId);
    const fresh = (await readHookScene(page)) ?? settled;
    const postIndex = fresh.shades.findIndex((shade) => shade.id === diverId);
    expect(preIndex, `labeled diver index before at ${caseLabel}`).toBeGreaterThanOrEqual(0);
    expect(postIndex, `labeled diver index after at ${caseLabel}`).toBeGreaterThanOrEqual(0);
    const beforeCss = projectSnapshot(before, canvas).shades[preIndex]!;
    const afterCss = projectSnapshot(fresh, canvas).shades[postIndex]!;
    const drift = gapOf(centerOf(beforeCss), centerOf(afterCss));
    expect(drift, `labeled actual diver returns to its pre-dive box at ${caseLabel}`).toBeLessThanOrEqual(
      RECT_TOL_PX,
    );
  }
}

describe('fix1: the freed soul flies from its captor', () => {
  it('3D soul starts near the captor and settles beside the paladin', async () => {
    await soulFlight('three', 'case=390x844@100 renderer=three fix1=flight shades=n sizes=n');
  }, 150_000);

  it('2D soul starts near the captor and settles beside the paladin', async () => {
    await soulFlight('phaser', 'case=390x844@100 renderer=phaser fix1=flight shades=n sizes=n');
  }, 150_000);
});

describe('fix1: the diver oracle follows the actual diver', () => {
  it('3D diver returns to its own pre-dive box', async () => {
    await diverOracle('three', 'case=390x844@100 renderer=three fix1=diver shades=n sizes=n');
  }, 150_000);

  it('2D diver returns to its own pre-dive box', async () => {
    await diverOracle('phaser', 'case=390x844@100 renderer=phaser fix1=diver shades=n sizes=n');
  }, 150_000);
});
