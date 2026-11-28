/**
 * Where the held Thai meanings go. One pure function turns the measured sizes and the keep-out
 * rectangles of a frame into the box of every tag. A box is accepted only when it is the box the
 * HUD will draw (already clamped), inside the free scene, and clear of every keep-out and every
 * tag placed before it. When no floating spot fits at a readable size, every held meaning goes
 * into one fixed tray at the bottom of the free scene, which keeps the controls and the answer
 * card clear by construction.
 */

/** A screen rectangle. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The size of one tag and the screen point it hangs above. */
export interface TagRequest {
  key: string;
  /** The point the tag wants to hang above (the bottom centre of its box). */
  x: number;
  y: number;
  /** The drawn size of the tag at scale 1 (the layout size, before any transform). */
  width: number;
  height: number;
  /** The font size of the Thai meaning at scale 1. */
  fontPx: number;
  /** The rectangles of the mages: a meaning over a mage is unreadable. */
  keepOut: readonly Box[];
}

/** Where one tag goes: the bottom centre of its box and the scale it is drawn at. */
export interface TagPlacement {
  x: number;
  y: number;
  scale: number;
  /** The tag sits in the tray. */
  tray: boolean;
  /** Another held missile is nearer than the own one: the HUD draws a line from the tag to its own missile. */
  leader: boolean;
}

export interface TagLayoutInput {
  requests: readonly TagRequest[];
  /** The free scene rectangle. */
  free: Box;
  /** The status controls: no tag covers one. */
  controls: readonly Box[];
  /** The answer card: a bottom sheet or a side panel, null while it has no box. */
  card: Box | null;
  /** The earlier placements of the same layout: a tag keeps its spot while the spot stays valid. */
  previous: ReadonlyMap<string, TagPlacement & { width: number; height: number; fontPx: number }>;
  /** Once the tray was needed it stays, until the layout changes. */
  tray: boolean;
}

export interface TagLayout {
  placements: Map<string, TagPlacement>;
  tray: boolean;
}

/** The clearance around the controls, the card, and every other tag. */
export const GAP = 3;
/** The clearance around a mage: a mage moves with its animation, so a new spot keeps more room. */
export const MAGE_GAP = 8;
/** A tag that already has a spot keeps it until a keep-out comes closer than this. */
export const STAY_GAP = 1;
/** The clearance between a tag and the edge of the free scene. */
export const EDGE = 4;
/** The rendered Thai text never goes below this size (CSS px); a hair over 11 absorbs rounding. */
export const MIN_TEXT_PX = 11.05;
/** The drawn sizes tried before the smallest readable one. */
const STEPS = [1, 0.85, 0.7, 0.55];

/** The drawn sizes a tag may take, largest first, never below the readable floor. */
export function scalesOf(fontPx: number): number[] {
  const floor = fontPx > 0 ? Math.min(1, MIN_TEXT_PX / fontPx) : 1;
  const scales = STEPS.filter((s) => s > floor + 0.01);
  scales.push(floor);
  return scales;
}

const hit = (a: Box, b: Box, gap: number): boolean =>
  a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;

const lastOf = (values: readonly number[]): number => values[values.length - 1]!;

/**
 * The box centre is nearer to the own missile than to any other held missile. The other missiles
 * are the points of the other requests of the same layout.
 */
function nearestOwn(box: Box, own: TagRequest, requests: readonly TagRequest[]): boolean {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const ownDistance = Math.hypot(cx - own.x, cy - own.y);
  return requests.every((other) => other === own || Math.hypot(cx - other.x, cy - other.y) >= ownDistance);
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** The box of a tag drawn at `scale` with its bottom centre at (x, y). */
const boxOf = (request: TagRequest, scale: number, x: number, y: number): Box => {
  const w = request.width * scale;
  const h = request.height * scale;
  return { left: x - w / 2, top: y - h, right: x + w / 2, bottom: y };
};

/** The free scene without the edge clearance. */
const inner = (free: Box): Box => ({
  left: free.left + EDGE,
  top: free.top + EDGE,
  right: free.right - EDGE,
  bottom: free.bottom - EDGE,
});

/** The bottom centre that puts the box of the tag inside the free scene, nearest to (x, y). */
function clampedSpot(
  request: TagRequest,
  scale: number,
  free: Box,
  x: number,
  y: number,
): { x: number; y: number } {
  const room = inner(free);
  const w = request.width * scale;
  const h = request.height * scale;
  return {
    x:
      room.right - room.left >= w
        ? clamp(x, room.left + w / 2, room.right - w / 2)
        : (free.left + free.right) / 2,
    y: room.bottom - room.top >= h ? clamp(y, room.top + h, room.bottom) : (free.top + free.bottom + h) / 2,
  };
}

const insideFree = (box: Box, free: Box): boolean =>
  box.left >= free.left + EDGE - 0.01 &&
  box.top >= free.top + EDGE - 0.01 &&
  box.right <= free.right - EDGE + 0.01 &&
  box.bottom <= free.bottom - EDGE + 0.01;

/** The floating search for one tag: the nearest accepted spot at the largest size that fits. */
function floatingSpot(
  request: TagRequest,
  requests: readonly TagRequest[],
  free: Box,
  solid: readonly Box[],
  mages: readonly Box[],
): (TagPlacement & { box: Box }) | null {
  // A spot that keeps the tag nearest its own missile wins at any readable size; only when none
  // exists does the tag take the nearest clear spot and carry a leader line to its own missile.
  for (const associated of [true, false]) {
    const spot = floatingSpotAt(request, requests, free, solid, mages, associated);
    if (spot) return spot;
  }
  return null;
}

function floatingSpotAt(
  request: TagRequest,
  requests: readonly TagRequest[],
  free: Box,
  solid: readonly Box[],
  mages: readonly Box[],
  associated: boolean,
): (TagPlacement & { box: Box }) | null {
  for (const scale of scalesOf(request.fontPx)) {
    const w = request.width * scale;
    const h = request.height * scale;
    const room = inner(free);
    const xs = [request.x];
    const ys = [request.y];
    for (const [zones, gap] of [
      [solid, GAP],
      [mages, MAGE_GAP],
    ] as const) {
      for (const zone of zones) {
        xs.push(zone.left - gap - w / 2 - 0.01, zone.right + gap + w / 2 + 0.01);
        ys.push(zone.top - gap - 0.01, zone.bottom + gap + h + 0.01);
      }
    }
    for (let i = 0; i <= 8; i++) {
      xs.push(room.left + w / 2 + ((room.right - room.left - w) * i) / 8);
      ys.push(room.bottom - ((room.bottom - room.top - h) * i) / 8);
    }
    const seen = new Set<string>();
    const spots: { x: number; y: number; distance: number }[] = [];
    for (const wantedX of xs) {
      for (const wantedY of ys) {
        const spot = clampedSpot(request, scale, free, wantedX, wantedY);
        const id = `${spot.x.toFixed(1)},${spot.y.toFixed(1)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        spots.push({ ...spot, distance: (spot.x - request.x) ** 2 + (spot.y - request.y) ** 2 });
      }
    }
    // The nearest spot first; the sort is stable, so equal distances keep their generated order.
    spots.sort((a, b) => a.distance - b.distance);
    for (const spot of spots) {
      const box = boxOf(request, scale, spot.x, spot.y);
      if (
        insideFree(box, free) &&
        solid.every((zone) => !hit(box, zone, GAP)) &&
        mages.every((zone) => !hit(box, zone, MAGE_GAP)) &&
        (!associated || nearestOwn(box, request, requests))
      ) {
        return {
          x: spot.x,
          y: spot.y,
          scale,
          tray: false,
          leader: !associated && !nearestOwn(box, request, requests),
          box,
        };
      }
    }
  }
  return null;
}

/** The region the tray may use: the free scene above the answer card, below the status controls and the mages. */
function trayRegion(free: Box, controls: readonly Box[], card: Box | null, mages: readonly Box[]): Box {
  const room = inner(free);
  let { left, top, right, bottom } = room;
  const mid = free.top + (free.bottom - free.top) / 2;
  for (const control of controls) if (control.bottom <= mid) top = Math.max(top, control.bottom + GAP);
  if (card && card.right > free.left && card.left < free.right && card.bottom > free.top) {
    // A bottom sheet spans the screen: the tray stays above it. A side panel: the tray stays beside it.
    if (card.right - card.left >= (free.right - free.left) * 0.9) bottom = Math.min(bottom, card.top - GAP);
    else right = Math.min(right, card.left - GAP);
  }
  // The tray is a strip at the bottom: it starts under the lowest mage that reaches into it.
  for (const mage of mages) {
    if (mage.right > left && mage.left < right && mage.top < bottom && mage.bottom + MAGE_GAP > top)
      top = Math.min(bottom, Math.max(top, mage.bottom + MAGE_GAP));
  }
  return { left, top, right, bottom };
}

/** The rows the tags make at one size: left to right in the order of their castles. */
function packRows(
  order: readonly TagRequest[],
  scale: number,
  room: number,
): { items: TagRequest[]; width: number; height: number }[] {
  const own = (r: TagRequest): number => Math.max(lastOf(scalesOf(r.fontPx)), Math.min(scale, 1));
  const rows: { items: TagRequest[]; width: number; height: number }[] = [];
  for (const request of order) {
    const w = request.width * own(request);
    const h = request.height * own(request);
    const row = rows[rows.length - 1];
    if (row && row.width + GAP + w <= room) {
      row.items.push(request);
      row.width += GAP + w;
      row.height = Math.max(row.height, h);
    } else rows.push({ items: [request], width: w, height: h });
  }
  return rows;
}

/**
 * The height of the strip that holds every tag at the smallest readable size (rows, gaps, and
 * the clearance to the edge and to the mages). The game reserves it before it places the camera,
 * so the mages never stand in the strip.
 */
export function trayStrip(requests: readonly TagRequest[], roomWidth: number): number {
  if (requests.length === 0) return 0;
  const order = [...requests].sort((a, b) => a.x - b.x);
  const floor = Math.min(...order.map((r) => lastOf(scalesOf(r.fontPx))));
  const rows = packRows(order, floor, Math.max(0, roomWidth));
  return rows.reduce((sum, row) => sum + row.height + GAP, 0) + EDGE + MAGE_GAP;
}

/**
 * Packs the tags into rows at the bottom of the region, at the largest size where the whole tray
 * fits. At the smallest readable size the tray is used as it is.
 */
function trayPlacements(requests: readonly TagRequest[], region: Box): Map<string, TagPlacement> {
  const order = [...requests].sort((a, b) => a.x - b.x);
  const floor = Math.min(...order.map((r) => lastOf(scalesOf(r.fontPx))));
  const scales = [...new Set([...STEPS.filter((s) => s > floor + 0.01), floor])];
  const room = region.right - region.left;
  let best = new Map<string, TagPlacement>();
  for (const scale of scales) {
    const own = (r: TagRequest): number => Math.max(lastOf(scalesOf(r.fontPx)), Math.min(scale, 1));
    const placements = new Map<string, TagPlacement>();
    let bottom = region.bottom;
    for (const row of packRows(order, scale, room)) {
      let left = region.left + (room - row.width) / 2;
      for (const request of row.items) {
        const s = own(request);
        const w = request.width * s;
        placements.set(request.key, { x: left + w / 2, y: bottom, scale: s, tray: true, leader: false });
        left += w + GAP;
      }
      bottom -= row.height + GAP;
    }
    best = placements;
    // The rows stop at the region top: this size fits, so it is the largest one that does.
    if (bottom + GAP >= region.top - 0.01) break;
  }
  return best;
}

/** Places every tag: floating where a spot fits at a readable size, otherwise in the tray. */
export function layoutTags(input: TagLayoutInput): TagLayout {
  const { requests, free, controls, card, previous } = input;
  if (requests.length === 0) return { placements: new Map(), tray: false };
  const base = [...controls, ...(card ? [card] : [])];
  if (!input.tray) {
    const placements = new Map<string, TagPlacement>();
    const taken: Box[] = [];
    let fits = true;
    for (const request of requests) {
      const solid = [...base, ...taken];
      // A tag keeps its earlier spot while that spot is still the same size and still clear.
      const before = previous.get(request.key);
      let placed: (TagPlacement & { box: Box }) | null = null;
      if (
        before &&
        !before.tray &&
        before.width === request.width &&
        before.height === request.height &&
        before.fontPx === request.fontPx
      ) {
        const box = boxOf(request, before.scale, before.x, before.y);
        if (
          insideFree(box, free) &&
          solid.every((zone) => !hit(box, zone, STAY_GAP)) &&
          request.keepOut.every((zone) => !hit(box, zone, STAY_GAP)) &&
          (before.leader || nearestOwn(box, request, requests))
        ) {
          placed = { x: before.x, y: before.y, scale: before.scale, tray: false, leader: before.leader, box };
        }
      }
      if (!placed) placed = floatingSpot(request, requests, free, solid, request.keepOut);
      if (!placed) {
        fits = false;
        break;
      }
      placements.set(request.key, {
        x: placed.x,
        y: placed.y,
        scale: placed.scale,
        tray: false,
        leader: placed.leader,
      });
      taken.push(placed.box);
    }
    if (fits) return { placements, tray: false };
  }
  const mages = requests.flatMap((request) => request.keepOut);
  const placements = trayPlacements(requests, trayRegion(free, controls, card, mages));
  // A tray tag far from its own missile carries the leader line.
  for (const request of requests) {
    const spot = placements.get(request.key);
    if (!spot) continue;
    const w = request.width * spot.scale;
    const h = request.height * spot.scale;
    spot.leader = !nearestOwn(
      { left: spot.x - w / 2, top: spot.y - h, right: spot.x + w / 2, bottom: spot.y },
      request,
      requests,
    );
  }
  return { placements, tray: true };
}
