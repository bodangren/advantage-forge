import { defineAsset, mixRgb, rgb, sdf, type Rgb } from '../src/index.js';

/**
 * Design note — flat pastel day backdrop for wide Sprouts sets (street, farmyard, green).
 *
 * Role: a clean horizon behind a wide outdoor set. The curved sky dome is for close, looking-up
 *   song shots; this flat plane is for wide shots where the dome's edge would enter the frame.
 * Size: 60 m wide, 30 m tall, 0.2 m deep, standing on y = 0 with the face toward +Z.
 * One idea: a warm cream band at the horizon fading to a soft blue day sky. No cloud, no text.
 * Palette: horizon #fce7c8, mid #dceef7, top #9bcdea.
 * Materials: vertex-coloured, matte, with an emissive lift so the gradient stays pastel.
 * Rig/animation: none.
 */

const HORIZON = rgb('#fce7c8');
const MID = rgb('#dceef7');
const TOP = rgb('#9bcdea');
const BAND = 0.04;

export default defineAsset({
  name: 'storytime-backdrop-day',
  description: 'A wide flat pastel day backdrop, warm at the horizon and soft blue above.',
  detail: 0.8,
  texture: false,

  build(k) {
    // The panel reaches below the ground and above the frame, so no edge enters a wide shot.
    const plane = sdf.box([60, 100, 0.2], 0.05).at(0, 30, -14);
    const paint = (_x: number, y: number, _z: number): Rgb => {
      const t = Math.min(1, Math.max(0, y / 80));
      return t < BAND ? mixRgb(HORIZON, MID, t / BAND) : mixRgb(MID, TOP, (t - BAND) / (1 - BAND));
    };
    k.body('backdrop', plane.paintFn(paint), {
      color: '#9bcdea',
      emissive: '#dceef7',
      emissiveIntensity: 0.9,
      roughness: 1,
      metalness: 0,
      detail: 0.8,
      maxTriangles: 5000,
    });
  },
});
