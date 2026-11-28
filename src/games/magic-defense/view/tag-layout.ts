/** Badge-only placement. Meaning text lives in the reserved rail, not at scene points. */

/** A screen rectangle. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One measured missile badge and the point it belongs to. */
export interface BadgeRequest {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  keepOut: readonly Box[];
}

/** The bottom centre used by the HUD anchor. */
export interface BadgePlacement {
  x: number;
  y: number;
}

const EDGE = 2;
const GAP = 2;
const OWN_RADIUS = 64;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const hit = (a: Box, b: Box): boolean =>
  a.left < b.right + GAP && a.right > b.left - GAP && a.top < b.bottom + GAP && a.bottom > b.top - GAP;

/** Clamps a badge centre inside the free scene. */
function centerAt(request: BadgeRequest, free: Box, x: number, y: number): { x: number; y: number } {
  const halfW = request.width / 2;
  const halfH = request.height / 2;
  const left = free.left + EDGE + halfW;
  const right = free.right - EDGE - halfW;
  const top = free.top + EDGE + halfH;
  const bottom = free.bottom - EDGE - halfH;
  return {
    x: right >= left ? clamp(x, left, right) : (free.left + free.right) / 2,
    y: bottom >= top ? clamp(y, top, bottom) : (free.top + free.bottom) / 2,
  };
}

const boxAt = (request: BadgeRequest, center: { x: number; y: number }): Box => ({
  left: center.x - request.width / 2,
  top: center.y - request.height / 2,
  right: center.x + request.width / 2,
  bottom: center.y + request.height / 2,
});

/** Candidate centres keep the badge on its missile and outside every solid zone. */
function candidates(
  request: BadgeRequest,
  free: Box,
): { center: { x: number; y: number }; distance: number }[] {
  const out: { center: { x: number; y: number }; distance: number }[] = [];
  for (const radius of [0, 16, 32, 48, OWN_RADIUS]) {
    for (let step = 0; step < 16; step += 1) {
      const angle = -Math.PI / 2 + (step * Math.PI * 2) / 16;
      const center = centerAt(
        request,
        free,
        request.x + Math.cos(angle) * radius,
        request.y - 10 + Math.sin(angle) * radius,
      );
      out.push({ center, distance: Math.hypot(center.x - request.x, center.y - request.y) });
    }
  }
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

/** Places one numbered badge. Controls are solid; mages are a preferred keep-out. */
export function layoutBadge(request: BadgeRequest, free: Box, solid: readonly Box[]): BadgePlacement {
  let nearestSolid: { center: { x: number; y: number }; distance: number } | undefined;
  for (const candidate of candidates(request, free)) {
    if (candidate.distance > OWN_RADIUS + 0.01) continue;
    const box = boxAt(request, candidate.center);
    if (!solid.every((zone) => !hit(box, zone))) continue;
    if (!nearestSolid) nearestSolid = candidate;
    if (request.keepOut.every((zone) => !hit(box, zone)))
      return { x: candidate.center.x, y: candidate.center.y + request.height / 2 };
  }
  if (nearestSolid) return { x: nearestSolid.center.x, y: nearestSolid.center.y + request.height / 2 };
  // A very crowded scene gets the nearest point that stays clear of controls and the card.
  let best: { center: { x: number; y: number }; distance: number } | undefined;
  for (let y = free.top + EDGE + request.height / 2; y <= free.bottom - EDGE - request.height / 2; y += 24) {
    for (let x = free.left + EDGE + request.width / 2; x <= free.right - EDGE - request.width / 2; x += 24) {
      const center = { x, y };
      if (!solid.every((zone) => !hit(boxAt(request, center), zone))) continue;
      const distance = Math.hypot(x - request.x, y - request.y);
      if (!best || distance < best.distance) best = { center, distance };
    }
  }
  const center = best?.center ?? centerAt(request, free, request.x, request.y - 10);
  return { x: center.x, y: center.y + request.height / 2 };
}
