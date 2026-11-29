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
  /** Every other held missile point. A badge must stay nearest its own point. */
  rivals?: readonly { x: number; y: number }[];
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
  const add = (x: number, y: number): void => {
    const center = centerAt(request, free, x, y);
    out.push({ center, distance: Math.hypot(center.x - request.x, center.y - request.y) });
  };
  const outward = {
    x: request.x - (free.left + free.right) / 2,
    y: request.y - (free.top + free.bottom) / 2,
  };
  const outwardLength = Math.hypot(outward.x, outward.y) || 1;
  for (const radius of [0, 8, 16, 24, 32, 40, 48, 56, OWN_RADIUS]) {
    for (let step = 0; step < 16; step += 1) {
      const angle = -Math.PI / 2 + (step * Math.PI * 2) / 16;
      add(request.x + Math.cos(angle) * radius, request.y - 10 + Math.sin(angle) * radius);
    }
    add(
      request.x + (outward.x / outwardLength) * radius,
      request.y - 10 + (outward.y / outwardLength) * radius,
    );
  }
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

/** A candidate is valid only while its own missile is the nearest held missile. */
function nearestOwn(request: BadgeRequest, center: { x: number; y: number }): boolean {
  const own = Math.hypot(center.x - request.x, center.y - request.y);
  return (request.rivals ?? []).every((rival) => {
    const other = Math.hypot(center.x - rival.x, center.y - rival.y);
    return own + 0.01 < other;
  });
}

/** Places one numbered badge. Controls are solid; mages are a preferred keep-out. */
export function layoutBadge(request: BadgeRequest, free: Box, solid: readonly Box[]): BadgePlacement {
  const ownCandidates = candidates(request, free).filter(
    (candidate) => candidate.distance <= OWN_RADIUS + 0.01 && nearestOwn(request, candidate.center),
  );
  let nearestSolid: { center: { x: number; y: number }; distance: number } | undefined;
  for (const candidate of ownCandidates) {
    const box = boxAt(request, candidate.center);
    if (!solid.every((zone) => !hit(box, zone))) continue;
    if (!nearestSolid) nearestSolid = candidate;
    if (request.keepOut.every((zone) => !hit(box, zone)))
      return { x: candidate.center.x, y: candidate.center.y + request.height / 2 };
  }
  if (nearestSolid) return { x: nearestSolid.center.x, y: nearestSolid.center.y + request.height / 2 };

  // Close missiles need a finer outward offset than the radial candidates provide.
  let bestKeepOut: { center: { x: number; y: number }; distance: number } | undefined;
  let bestSolid: { center: { x: number; y: number }; distance: number } | undefined;
  const top = free.top + EDGE + request.height / 2;
  const bottom = free.bottom - EDGE - request.height / 2;
  const left = free.left + EDGE + request.width / 2;
  const right = free.right - EDGE - request.width / 2;
  for (let y = top; y <= bottom; y += 6) {
    for (let x = left; x <= right; x += 6) {
      const center = { x, y };
      const distance = Math.hypot(x - request.x, y - request.y);
      if (distance > OWN_RADIUS + 0.01 || !nearestOwn(request, center)) continue;
      if (!solid.every((zone) => !hit(boxAt(request, center), zone))) continue;
      if (!bestSolid || distance < bestSolid.distance) bestSolid = { center, distance };
      if (request.keepOut.every((zone) => !hit(boxAt(request, center), zone))) {
        if (!bestKeepOut || distance < bestKeepOut.distance) bestKeepOut = { center, distance };
      }
    }
  }
  const center = (bestKeepOut ?? bestSolid)?.center ?? centerAt(request, free, request.x, request.y - 10);
  return { x: center.x, y: center.y + request.height / 2 };
}
