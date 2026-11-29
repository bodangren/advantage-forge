import { expect, it } from 'vitest';
import { checkRailFrame, type Box, type RailSample } from './rail-frame-check.js';

/**
 * Unit fixture for the rail contract (A-R16-PIN, Review A at 38976fd).
 *
 * `checkRailFrame` in `rail-frame-check.ts` passes two broken samples today:
 * a sample with an empty keep-out list (no controls, no spell instruction, no
 * mages) and a sample with an extra badge (a badge whose marker matches no
 * rail item). The overlap loops pass vacuously on the first, and the
 * missile-to-badge loop never walks from badges back to items on the second.
 *
 * Each case below feeds the real `checkRailFrame` a crafted sample and
 * requires it to report failures. Both fail now with an AssertionError; Green
 * tightens the contract (nonempty keep-outs where those exist; exact
 * badge-to-item parity both ways) without touching `src/`. The third case is
 * a passing guard: a complete sample with exact parity already reports no
 * failures, so the fixtures themselves are sound.
 */

const VIEWPORT = { width: 390, height: 844 };

function box(left: number, top: number, right: number, bottom: number): Box {
  return { left, top, right, bottom };
}

function validFrame(): RailSample {
  return {
    railCount: 1,
    railRole: 'list',
    railName: 'missile meanings',
    rail: box(8, 600, 382, 836),
    railScroll: { scrollWidth: 374, scrollHeight: 236, clientWidth: 374, clientHeight: 236 },
    items: [
      {
        marker: '1',
        missileId: 'm-1',
        meaning: '1 ความหมายหนึ่ง',
        active: true,
        activeMark: '★',
        box: box(12, 604, 186, 640),
        fontPx: 18,
        renderedPx: 18,
        visible: true,
      },
      {
        marker: '2',
        missileId: 'm-2',
        meaning: '2 ความหมายสอง',
        active: false,
        activeMark: '',
        box: box(190, 604, 364, 640),
        fontPx: 18,
        renderedPx: 18,
        visible: true,
      },
    ],
    badges: [
      { marker: '1', box: box(88, 188, 112, 212) },
      { marker: '2', box: box(188, 188, 212, 212) },
    ],
    floatingTags: 0,
    thaiOutside: 0,
    leaders: 0,
    controls: [box(8, 8, 382, 60)],
    texts: [box(8, 400, 382, 440)],
    mages: [box(8, 100, 382, 300)],
    missiles: [
      { id: 'm-1', prompt: 'ความหมายหนึ่ง', x: 100, y: 200 },
      { id: 'm-2', prompt: 'ความหมายสอง', x: 200, y: 200 },
    ],
    heldCount: 2,
    coverShown: false,
    canvas: box(0, 0, 390, 844),
  };
}

it('an empty keep-out sample makes checkRailFrame report failures', () => {
  const frame = validFrame();
  frame.controls = [];
  frame.texts = [];
  frame.mages = [];
  const failures: string[] = [];
  checkRailFrame(frame, VIEWPORT, '320x568 @ 150% unit', 0, failures);
  expect(
    failures,
    'with 2 held missiles and no controls, spell instruction, or mages,' +
      ' the overlap checks pass vacuously, so checkRailFrame must report the empty keep-out sample',
  ).not.toEqual([]);
});

it('an extra badge makes checkRailFrame report failures', () => {
  const frame = validFrame();
  frame.badges = [...frame.badges, { marker: '9', box: box(288, 188, 312, 212) }];
  const failures: string[] = [];
  checkRailFrame(frame, VIEWPORT, '390x844 @ 100% unit', 0, failures);
  expect(
    failures,
    'badge marker "9" matches no rail item, so checkRailFrame must report the unmatched badge',
  ).not.toEqual([]);
});

it('overlapping badges make checkRailFrame report failures', () => {
  const frame = validFrame();
  frame.badges = [
    { marker: '1', box: box(88, 188, 112, 212) },
    { marker: '2', box: box(100, 190, 124, 214) },
  ];
  const failures: string[] = [];
  checkRailFrame(frame, VIEWPORT, '320x568 @ 150% unit', 0, failures);
  expect(
    failures.some((line) => line.includes('overlap')),
    'two badges share the same screen area, so checkRailFrame must report the badge overlap' +
      ` — failures:\n${failures.join('\n')}`,
  ).toBe(true);
});

it('an empty mage sample makes checkRailFrame report failures', () => {
  const frame = validFrame();
  frame.mages = [];
  const failures: string[] = [];
  checkRailFrame(frame, VIEWPORT, '320x568 @ 150% unit', 0, failures);
  expect(
    failures.some((line) => line.includes('mage keep-out sample is empty')),
    'with 2 held missiles and no mage boxes, the rail-to-mage overlap checks pass' +
      ' vacuously, so checkRailFrame must report the empty mage sample' +
      ` — failures:\n${failures.join('\n')}`,
  ).toBe(true);
});

it('a complete sample with exact badge parity reports no failures', () => {
  const frame = validFrame();
  const failures: string[] = [];
  checkRailFrame(frame, VIEWPORT, '390x844 @ 100% unit', 0, failures);
  expect(
    failures,
    `the complete fixture itself is sound — unexpected failures:\n${failures.join('\n')}`,
  ).toEqual([]);
});
