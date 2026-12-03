import { defineAsset, mixRgb, rgb, sdf, type AssetDefinition, type Rgb } from '../../src/index.js';

/**
 * A curved sky backdrop for the Sprouts weather set.
 *
 * The shape is the upper front quarter of a thin spherical shell: it stands on the horizon
 * (y = 0), opens toward +Z, and its outer face reads from the song camera looking up and north.
 * One builder serves the day, overcast, and night domes so the silhouette stays identical and
 * only the gradient changes. The asset is vertex coloured: a gradient needs no UV atlas.
 */

const R = 12; // radius in metres; the placed dome spans 24 m and rises 12 m
const SHELL = 0.3; // thickness in metres
const HAZE_TOP = 0.22; // share of the height given to the warm horizon band

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export interface SkyDomePalette {
  readonly name: string;
  readonly description: string;
  /** Colour at the horizon band. */
  readonly horizon: string;
  /** Colour just above the horizon band. */
  readonly haze: string;
  /** Colour at the top of the dome. */
  readonly top: string;
}

export function skyDome(p: SkyDomePalette): AssetDefinition {
  const horizon = rgb(p.horizon);
  const haze = rgb(p.haze);
  const top = rgb(p.top);

  // halfSpace([0,-1,0], 0) keeps y >= 0; halfSpace([0,0,-1], 0) keeps z >= 0.
  const shell = sdf
    .sphere(R)
    .subtract(sdf.sphere(R - SHELL))
    .intersect(sdf.halfSpace([0, -1, 0], 0))
    .intersect(sdf.halfSpace([0, 0, -1], 0));

  const paint = (_x: number, y: number, _z: number): Rgb => {
    const t = clamp01(y / R);
    if (t < HAZE_TOP) return mixRgb(horizon, haze, t / HAZE_TOP);
    return mixRgb(haze, top, (t - HAZE_TOP) / (1 - HAZE_TOP));
  };

  return defineAsset({
    name: p.name,
    description: p.description,
    detail: 0.07,
    texture: false,
    build(k) {
      k.body('sky', shell.paintFn(paint), {
        color: p.top,
        // A backdrop must not go brown under the warm hemisphere ground light. The emissive lift
        // keeps the gradient readable in every light group; the vertex colours still carry it.
        emissive: p.haze,
        emissiveIntensity: 0.9,
        roughness: 1,
        metalness: 0,
        maxTriangles: 12000,
      });
    },
  });
}
