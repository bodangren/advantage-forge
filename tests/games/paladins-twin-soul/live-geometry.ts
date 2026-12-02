/**
 * Test-side geometry oracles for Paladin's Twin Soul Phase 2 (test-strategy.md section 14).
 *
 * The tests never call the product mapping to check the product. The test hook returns
 * actor positions and sizes in scene units (world meters in 3D, game pixels in 2D).
 * This module projects them with its own formula over the live camera or the live
 * canvas rect. The test reads shade buttons, the HUD, the card, and the cover as DOM
 * boxes through `getBoundingClientRect()`. A drawn box that the product computed is
 * never the oracle for a DOM box that the product placed.
 */

export interface CssRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LiveCamera {
  /** Row-major 4x4 view-projection matrix over world meters. */
  viewProjection: readonly number[];
  /** Live canvas CSS rect, from `getBoundingClientRect()`. */
  canvasRect: CssRect;
}

/** Projects a world point to CSS px with the test's own formula (not the product's). */
export function worldToCss(
  point: readonly [number, number, number],
  camera: LiveCamera,
): {
  x: number;
  y: number;
  behind: boolean;
} {
  const m = camera.viewProjection;
  const m0 = m[0] ?? 0;
  const m1 = m[1] ?? 0;
  const m2 = m[2] ?? 0;
  const m3 = m[3] ?? 0;
  const m4 = m[4] ?? 0;
  const m5 = m[5] ?? 0;
  const m6 = m[6] ?? 0;
  const m7 = m[7] ?? 0;
  const m12 = m[12] ?? 0;
  const m13 = m[13] ?? 0;
  const m14 = m[14] ?? 0;
  const m15 = m[15] ?? 0;
  const [x, y, z] = point;
  const cx = m0 * x + m1 * y + m2 * z + m3;
  const cy = m4 * x + m5 * y + m6 * z + m7;
  // Row-major 4x4 (`view/game.ts` `rowMajor`): w is the fourth row, m12..m15.
  const cw = m12 * x + m13 * y + m14 * z + m15;
  const w = cw === 0 ? 1e-9 : cw;
  const ndcX = cx / w;
  const ndcY = cy / w;
  return {
    x: camera.canvasRect.x + (ndcX * 0.5 + 0.5) * camera.canvasRect.width,
    y: camera.canvasRect.y + (1 - (ndcY * 0.5 + 0.5)) * camera.canvasRect.height,
    behind: cw < 0,
  };
}

/** Maps a 2D game pixel point to CSS px from the live canvas and rendering rects. */
export function gameToCss(
  point: readonly [number, number],
  renderingSize: { width: number; height: number },
  cssRect: CssRect,
): { x: number; y: number } {
  return {
    x: cssRect.x + (point[0] / renderingSize.width) * cssRect.width,
    y: cssRect.y + (point[1] / renderingSize.height) * cssRect.height,
  };
}

/** The intersection area of two rects in px squared. */
export function overlapArea(a: CssRect, b: CssRect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** True when the inner rect lies fully inside the outer rect within a tolerance. */
export function inside(inner: CssRect, outer: CssRect, tolPx: number): boolean {
  return (
    inner.x >= outer.x - tolPx &&
    inner.y >= outer.y - tolPx &&
    inner.x + inner.width <= outer.x + outer.width + tolPx &&
    inner.y + inner.height <= outer.y + outer.height + tolPx
  );
}

/** True when two rects share 0 px squared (touching edges are allowed). */
export function disjoint(a: CssRect, b: CssRect): boolean {
  return overlapArea(a, b) === 0;
}

/**
 * The scene-hook shape both renderers expose for the tests
 * (`window.__apk3dGame.test.scene()` in 3D, `window.__apk3dView2d.scene()` in 2D).
 * Boxes are actor centers with sizes in scene units (world meters in 3D, game
 * pixels in 2D). Green owns the final code; this shape is the Red proposal.
 */
export interface HookActorBox {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
}

export interface HookShade {
  id: string;
  term: string;
  state: 'standing' | 'faded' | 'diving';
  box: HookActorBox;
}

export interface HookScene {
  shades: HookShade[];
  paladin: { box: HookActorBox; fallback: boolean; model: string };
  souls: { box: HookActorBox }[];
  bolt: { cx: number; cy: number; cz: number } | null;
  diver: { id: string; cx: number; cy: number; cz: number } | null;
  /** 3D only: row-major 4x4 view-projection matrix over world meters. */
  viewProjection: readonly number[] | null;
  /** 2D only: the live Phaser rendering size. */
  rendering: { width: number; height: number } | null;
}

/** Projects one actor box to a CSS px box through the 3D camera. */
export function projectActor3D(box: HookActorBox, camera: LiveCamera): CssRect {
  const corners: CssRect[] = [];
  for (const sx of [-0.5, 0.5]) {
    for (const sy of [-0.5, 0.5]) {
      const projected = worldToCss([box.cx + sx * box.w, box.cy + sy * box.h, box.cz], camera);
      corners.push({ x: projected.x, y: projected.y, width: 0, height: 0 });
    }
  }
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

/**
 * Projects one actor box to a conservative CSS px box through the 3D camera.
 * The scene hook reports only the box center depth (`box.cz`), so
 * `projectActor3D` samples four corners at that one depth and omits the near
 * side of the shape (Review A F12 = Review C F3: the near side of the paladin
 * shoes projects lower than the center-depth box). This variant projects all
 * eight corners of the live world box: the four x/y corners at the near depth
 * and the four at the far depth. The hook reports no depth extent, so the
 * width stands in for the depth (a chibi figure is about as deep as it is
 * wide). The union over both depths is conservative: the near corners can only
 * widen the extent. Every other caller keeps `projectActor3D` unchanged.
 */
export function projectActor3DFull(box: HookActorBox, camera: LiveCamera): CssRect {
  const points: { x: number; y: number }[] = [];
  for (const dz of [-0.5, 0.5]) {
    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.5, 0.5]) {
        const projected = worldToCss([box.cx + sx * box.w, box.cy + sy * box.h, box.cz + dz * box.w], camera);
        points.push({ x: projected.x, y: projected.y });
      }
    }
  }
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

/** Projects one actor box to a CSS px box through the 2D canvas mapping. */
export function projectActor2D(
  box: HookActorBox,
  rendering: { width: number; height: number },
  cssRect: CssRect,
): CssRect {
  const left = gameToCss([box.cx - box.w / 2, box.cy - box.h / 2], rendering, cssRect);
  const right = gameToCss([box.cx + box.w / 2, box.cy + box.h / 2], rendering, cssRect);
  return { x: left.x, y: left.y, width: right.x - left.x, height: right.y - left.y };
}
