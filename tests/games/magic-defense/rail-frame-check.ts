import { expect } from 'vitest';

/**
 * Shared rail-frame contract for the Magic Defense meaning rail (FR-10).
 *
 * `checkRailFrame` is the same per-frame check that
 * `views-tag-contract.test.ts` runs against live 3D frames. It lives here so
 * the lightweight unit fixture in `views-rail-frame-unit.test.ts` can call
 * the real function instead of a copy: a sample with empty keep-outs, and a
 * sample with an extra badge, must both make it report failures.
 */

export const MIN_TEXT_PX = 11;
export const OVERLAP_TOL_PX = 0.5;
export const BADGE_OWN_PX = 64;

export interface Viewport {
  width: number;
  height: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface RailItem {
  marker: string;
  missileId: string;
  meaning: string;
  active: boolean;
  activeMark: string;
  box: Box;
  fontPx: number;
  renderedPx: number;
  visible: boolean;
}

export interface Badge {
  marker: string;
  box: Box;
}

export interface RailSample {
  railCount: number;
  railRole: string;
  railName: string;
  rail: Box;
  railScroll: { scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number };
  /**
   * The rail's actual clipping viewport. DOM getBoundingClientRect of an
   * offscreen scroll child may extend behind the card while CSS clipping
   * prevents any pixel there from rendering, so the overlap loops below test
   * the visible portion (the item box intersected with this content box), not
   * the raw box. Absent for legacy samplers, which keep the strict raw-box
   * behavior. The rail box itself stays a hard keep-out either way.
   */
  railClip?: RailClip;
  items: RailItem[];
  badges: Badge[];
  floatingTags: number;
  thaiOutside: number;
  leaders: number;
  controls: Box[];
  texts: Box[];
  mages: Box[];
  missiles: { id: string; prompt: string; x: number; y: number }[];
  heldCount: number;
  coverShown: boolean;
  canvas: Box | null;
}

/** The rail's clipping viewport: its content box plus the computed overflow on each axis. */
export interface RailClip {
  contentBox: Box;
  overflowX: string;
  overflowY: string;
}

export function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right - OVERLAP_TOL_PX &&
    a.right > b.left + OVERLAP_TOL_PX &&
    a.top < b.bottom - OVERLAP_TOL_PX &&
    a.bottom > b.top + OVERLAP_TOL_PX
  );
}

export function inside(inner: Box, outer: Box): boolean {
  return (
    inner.left >= outer.left - OVERLAP_TOL_PX &&
    inner.top >= outer.top - OVERLAP_TOL_PX &&
    inner.right <= outer.right + OVERLAP_TOL_PX &&
    inner.bottom <= outer.bottom + OVERLAP_TOL_PX
  );
}

/** The intersection of two boxes, or null when they share no area. */
export function intersect(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left + OVERLAP_TOL_PX || bottom <= top + OVERLAP_TOL_PX) return null;
  return { left, top, right, bottom };
}

/**
 * The rendered portion of one rail item: the raw DOM box intersected with the
 * rail's clipping viewport on each axis that actually clips. An axis with
 * `overflow: visible` clips nothing, so the raw extent stands there.
 */
export function visibleItemBox(item: Box, clip: RailClip): Box | null {
  const c = clip.contentBox;
  const box: Box = {
    left: clip.overflowX === 'visible' ? item.left : Math.max(item.left, c.left),
    top: clip.overflowY === 'visible' ? item.top : Math.max(item.top, c.top),
    right: clip.overflowX === 'visible' ? item.right : Math.min(item.right, c.right),
    bottom: clip.overflowY === 'visible' ? item.bottom : Math.min(item.bottom, c.bottom),
  };
  if (box.right <= box.left + OVERLAP_TOL_PX || box.bottom <= box.top + OVERLAP_TOL_PX) return null;
  return box;
}

/** Every rail contract check for one settled frame; failures accumulate as readable lines. */
export function checkRailFrame(
  frame: RailSample,
  viewport: Viewport,
  label: string,
  frameIndex: number,
  failures: string[],
): void {
  const view: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
  if (!(frame.railCount >= 1)) {
    failures.push(`${label} frame ${frameIndex}: no reserved meaning rail (.md-rail) is shown`);
    return;
  }
  if (!inside(frame.rail, view)) {
    failures.push(
      `${label} frame ${frameIndex}: the rail [${frame.rail.left.toFixed(1)}..${frame.rail.right.toFixed(1)}` +
        ` x ${frame.rail.top.toFixed(1)}..${frame.rail.bottom.toFixed(1)}] leaves the viewport` +
        ` ${viewport.width}x${viewport.height}`,
    );
  }
  for (const zone of frame.mages) {
    if (overlaps(frame.rail, zone)) failures.push(`${label} frame ${frameIndex}: the rail overlaps a mage`);
  }
  for (const zone of frame.controls) {
    if (overlaps(frame.rail, zone))
      failures.push(`${label} frame ${frameIndex}: the rail overlaps a HUD control or answer`);
  }
  for (const zone of frame.texts) {
    if (overlaps(frame.rail, zone))
      failures.push(`${label} frame ${frameIndex}: the rail covers the spell instruction`);
  }
  if (!(frame.floatingTags === 0)) {
    failures.push(
      `${label} frame ${frameIndex}: ${frame.floatingTags} floating meaning tags (.md-tag) remain in the scene`,
    );
  }
  if (!(frame.thaiOutside === 0)) {
    failures.push(
      `${label} frame ${frameIndex}: Thai text outside the rail and the answer card` +
        ` (${frame.thaiOutside} nodes)`,
    );
  }
  if (!(frame.leaders === 0)) {
    failures.push(`${label} frame ${frameIndex}: ${frame.leaders} leader lines remain in the HUD`);
  }
  expect(frame.items.length, `${label}: the rail holds one item per held missile (labeled count)`).toBe(
    frame.heldCount,
  );
  expect(frame.missiles.length, `${label}: every held missile projects to the scene (labeled count)`).toBe(
    frame.heldCount,
  );
  const markers = frame.items.map((item) => item.marker);
  expect(
    markers.filter((marker) => marker.length > 0).length,
    `${label}: every rail item carries a marker (labeled count)`,
  ).toBe(frame.items.length);
  expect(new Set(markers).size, `${label}: rail markers are unique (labeled markers)`).toBe(markers.length);
  const order = frame.items.map((item) => item.missileId).join(',');
  const expected = frame.missiles.map((missile) => missile.id).join(',');
  expect(order, `${label}: the rail order follows the missile order (labeled ids)`).toBe(expected);
  const active = frame.items.filter((item) => item.active);
  expect(active.length, `${label}: exactly one rail item is active (labeled count)`).toBe(1);
  // A keep-out sample is only meaningful when it is nonempty: controls, the
  // spell instruction, and every visible mage must be present, or the overlap
  // loops above pass vacuously. A firing run always holds missiles, so a live
  // sample with no keep-outs at all is a broken probe, not a passing frame.
  if (
    frame.heldCount > 0 &&
    frame.controls.length === 0 &&
    frame.texts.length === 0 &&
    frame.mages.length === 0
  ) {
    failures.push(
      `${label} frame ${frameIndex}: the keep-out sample is empty (no controls, spell instruction, or mages)` +
        ` with ${frame.heldCount} held missiles; the overlap checks pass vacuously`,
    );
  }
  // A mage keep-out sample is only meaningful when it is nonempty: every
  // visible mage must be present, or the mage overlap loops above pass
  // vacuously while a live probe silently drops the projection.
  if (frame.heldCount > 0 && frame.mages.length === 0) {
    failures.push(
      `${label} frame ${frameIndex}: the mage keep-out sample is empty` +
        ` with ${frame.heldCount} held missiles; the rail-to-mage overlap checks pass vacuously`,
    );
  }
  for (const item of frame.items) {
    const id = `${label} frame ${frameIndex} marker "${item.marker}"`;
    if (!(item.meaning.length > 0)) failures.push(`${id} carries no meaning text`);
    const own = frame.missiles.find((missile) => missile.id === item.missileId);
    if (!own) {
      failures.push(`${id} names no held missile (data-missile "${item.missileId}")`);
    } else if (!item.meaning.includes(own.prompt)) {
      failures.push(`${id} meaning does not hold its missile meaning "${own.prompt}"`);
    }
    if (!(item.fontPx >= MIN_TEXT_PX || item.renderedPx >= MIN_TEXT_PX)) {
      failures.push(
        `${id} renders ${item.renderedPx.toFixed(1)} CSS px text, below the ${MIN_TEXT_PX} floor`,
      );
    }
    if (!item.visible) failures.push(`${id} is not visible`);
    if (item.active && !(item.activeMark.trim().length > 0)) {
      failures.push(`${id} marks the active meaning by colour alone (no visible text mark)`);
    }
    if (!inside(item.box, view)) {
      const scrollable =
        frame.railScroll.scrollHeight > frame.railScroll.clientHeight + 1 ||
        frame.railScroll.scrollWidth > frame.railScroll.clientWidth + 1;
      if (!scrollable) failures.push(`${id} leaves the viewport and the rail does not scroll`);
    }
    // Option A correction: an offscreen scroll child renders no pixel outside
    // the rail's clipping viewport, so the keep-out loops test the visible
    // portion, not the raw DOM box. The rail box itself stays a hard keep-out
    // (checked above). Without clip data the strict raw-box behavior stands.
    if (frame.railClip) {
      const clip = frame.railClip;
      const c = clip.contentBox;
      if (clip.overflowX === 'visible' || clip.overflowY === 'visible') {
        failures.push(
          `${id} the rail overflow is not clipped` +
            ` (overflow-x: ${clip.overflowX}, overflow-y: ${clip.overflowY});` +
            ` offscreen item pixels can render over the card`,
        );
      }
      const itemHeight = item.box.bottom - item.box.top;
      const itemWidth = item.box.right - item.box.left;
      const clipHeight = c.bottom - c.top;
      const clipWidth = c.right - c.left;
      if (!(itemHeight <= clipHeight + 1)) {
        failures.push(
          `${id} stands ${itemHeight.toFixed(1)} px tall in a` +
            ` ${clipHeight.toFixed(1)} px rail viewport,` +
            ` so no scroll can reveal the whole meaning`,
        );
      }
      if (!(itemWidth <= clipWidth + 1)) {
        failures.push(
          `${id} stands ${itemWidth.toFixed(1)} px wide in a` +
            ` ${clipWidth.toFixed(1)} px rail viewport,` +
            ` so no scroll can reveal the whole meaning`,
        );
      }
      const seen = visibleItemBox(item.box, clip);
      if (seen) {
        for (const zone of frame.mages) {
          if (overlaps(seen, zone)) failures.push(`${id} overlaps a mage`);
        }
        for (const zone of frame.controls) {
          if (overlaps(seen, zone)) failures.push(`${id} overlaps a HUD control or answer`);
        }
        for (const zone of frame.texts) {
          if (overlaps(seen, zone)) failures.push(`${id} covers the spell instruction`);
        }
      }
    } else {
      for (const zone of frame.mages) {
        if (overlaps(item.box, zone)) failures.push(`${id} overlaps a mage`);
      }
      for (const zone of frame.controls) {
        if (overlaps(item.box, zone)) failures.push(`${id} overlaps a HUD control or answer`);
      }
      for (const zone of frame.texts) {
        if (overlaps(item.box, zone)) failures.push(`${id} covers the spell instruction`);
      }
    }
  }
  for (const missile of frame.missiles) {
    const matches = frame.badges.filter((badge) =>
      frame.items.some((item) => item.marker === badge.marker && item.missileId === missile.id),
    );
    if (!(matches.length === 1)) {
      failures.push(
        `${label} frame ${frameIndex}: missile ${missile.id} has ${matches.length} badges sharing its marker (want 1)`,
      );
      continue;
    }
    const badge = matches[0]!;
    if (!frame.canvas || !inside(badge.box, frame.canvas)) {
      failures.push(`${label} frame ${frameIndex}: the badge for ${missile.id} leaves the scene`);
    }
    for (const zone of frame.controls) {
      if (overlaps(badge.box, zone))
        failures.push(`${label} frame ${frameIndex}: the badge for ${missile.id} covers a HUD control`);
    }
    const distance = Math.hypot(
      (badge.box.left + badge.box.right) / 2 - missile.x,
      (badge.box.top + badge.box.bottom) / 2 - missile.y,
    );
    if (!(distance <= BADGE_OWN_PX)) {
      failures.push(
        `${label} frame ${frameIndex}: the badge for ${missile.id} sits` +
          ` ${distance.toFixed(1)} px from its own missile (limit ${BADGE_OWN_PX})`,
      );
    }
    // Nearest-own: the badge must read as its own missile's number, not a
    // neighbour's. A badge inside the outer limit but nearer another held
    // missile still sends the student to the wrong missile (C-R17-1).
    const ownX = (badge.box.left + badge.box.right) / 2;
    const ownY = (badge.box.top + badge.box.bottom) / 2;
    for (const other of frame.missiles) {
      if (other.id === missile.id) continue;
      const rival = Math.hypot(ownX - other.x, ownY - other.y);
      if (!(distance < rival)) {
        failures.push(
          `${label} frame ${frameIndex}: the badge for ${missile.id} sits` +
            ` ${distance.toFixed(1)} px from its own missile but ${rival.toFixed(1)} px` +
            ` from ${other.id}, so it reads as the wrong missile`,
        );
      }
    }
  }
  // No two badges may overlap: stacked numbers are unreadable even when each
  // badge stays inside the outer distance of its own missile.
  for (let a = 0; a < frame.badges.length; a += 1) {
    for (let b = a + 1; b < frame.badges.length; b += 1) {
      if (overlaps(frame.badges[a]!.box, frame.badges[b]!.box)) {
        failures.push(
          `${label} frame ${frameIndex}: the badges for "${frame.badges[a]!.marker}"` +
            ` and "${frame.badges[b]!.marker}" overlap`,
        );
      }
    }
  }
  // Parity runs both ways. The missile loop above walks from missiles to
  // badges, so an extra badge whose marker matches no rail item would pass
  // silently; every badge must belong to exactly one rail item, and every
  // rail item must carry exactly one badge.
  for (const badge of frame.badges) {
    const owners = frame.items.filter((item) => item.marker === badge.marker);
    if (!(owners.length === 1)) {
      failures.push(
        `${label} frame ${frameIndex}: badge marker "${badge.marker}" matches ${owners.length} rail items (want 1)`,
      );
    }
  }
  for (const item of frame.items) {
    const owned = frame.badges.filter((badge) => badge.marker === item.marker);
    if (!(owned.length === 1)) {
      failures.push(
        `${label} frame ${frameIndex}: rail item marker "${item.marker}" matches ${owned.length} badges (want 1)`,
      );
    }
  }
}
