import { Card2D } from '../../../src/apk3d/view2d/card2d.ts';
const cssW = 390, cssH = 844, gameW = 480, gameH = 960;
const stub = () => new Proxy(function () {}, { get: (t, p) => (p === 'width' || p === 'height' ? 40 : stub()), apply: () => stub() });
const parent = { style: {}, append() {}, getBoundingClientRect: () => ({ left: 0, top: 0, right: cssW, bottom: cssH }) };
const canvas = { parentElement: parent, getBoundingClientRect: () => ({ left: 0, top: 0, right: cssW, bottom: cssH }) };
const scene = {
  scale: { width: gameW, height: gameH, displaySize: { width: cssW, height: cssH } },
  game: { canvas },
  add: {
    graphics: stub,
    text: () => Object.assign(stub(), { width: 40, height: 24 }),
    container: () => Object.assign(stub(), { x: 0, y: 0, list: [], width: 0, height: 0, setPosition(x, y) { this.x = x; this.y = y; return this; } }),
  },
};
const card = new Card2D(scene, () => ({ x: 10, y: 480, width: 460, height: 470 }), () => {}, 'bottom', 18000, { nativeAnswers: true });
card.begin();
card.choose([{ id: '0', text: 'cat' }, { id: '1', text: 'dog' }, { id: '2', text: 'bird' }]);
const buttons = parent.children?.[0]?.children ?? [];
console.log(JSON.stringify(buttons.map((b) => ({ left: b.style.left, top: b.style.top, width: b.style.width, height: b.style.height })), null, 1));
