import { noise, profile, sdf, type AssetContext } from '../../../../src/index.js';
import { RIVEN } from './humanoid-kind.js';
const C = { steel: '#bcc2cb', gold: '#bd9250', leather: '#60402d' };
const hard = (s: sdf.Shape) => s.mirror('x', 0);
const heater = profile.polygon(
  [
    [-0.12, 0.2],
    [-0.126, 0.12],
    [-0.12, 0.03],
    [-0.098, -0.07],
    [-0.06, -0.155],
    [0, -0.24],
    [0.06, -0.155],
    [0.098, -0.07],
    [0.12, 0.03],
    [0.126, 0.12],
    [0.12, 0.2],
    [0.04, 0.214],
    [-0.04, 0.214],
  ],
  { smooth: true, samples: 4 },
);

const heart = profile.polygon(
  [
    [0, -0.075],
    [0.03, -0.034],
    [0.066, 0.008],
    [0.069, 0.045],
    [0.038, 0.079],
    [0.009, 0.053],
    [0, 0.036],
    [-0.009, 0.053],
    [-0.038, 0.079],
    [-0.069, 0.045],
    [-0.066, 0.008],
    [-0.03, -0.034],
  ],
  { smooth: true, samples: 5 },
);

export function knightArms(k: AssetContext) {
  // The heart keeps one saturated red-orange in every preset, as the identity reference shows.
  const T = { enamel: k.tint('cloth'), heart: '#cf451c', heartShade: '#8e2a10' };
  // ------------------------------------------------------------------ sword in the right hand
  // Local frame: the grip center at the origin, the blade toward -Y, the flat facing +Z.
  const BLADE_W = 0.038;
  const BLADE_T = 0.011;
  const R = ((BLADE_W / 2) ** 2 + (BLADE_T / 2) ** 2) / BLADE_T;
  const lens = sdf.intersect(
    sdf.cylinder(R, 1).at(0, 0, R - BLADE_T / 2),
    sdf.cylinder(R, 1).at(0, 0, -(R - BLADE_T / 2)),
  );
  const bladeLocal = sdf
    .extrude(
      profile.polygon([
        [-BLADE_W / 2, -0.078],
        [BLADE_W / 2, -0.078],
        [BLADE_W / 2 - 0.003, -0.27],
        [0, -0.33],
        [-BLADE_W / 2 + 0.003, -0.27],
      ]),
      0.2,
    )
    .intersect(lens)
    .paintWhere(sdf.box([0.012, 0.6, 0.2]).at(0, -0.2, 0), '#b3b9c2', 0.003);
  const guardLocal = sdf
    .box([0.11, 0.018, 0.024], 0.008)
    .bend(5)
    .union(hard(sdf.sphere(0.014).at(0.056, -0.008, 0)))
    .at(0, -0.074, 0);
  const pommelLocal = sdf.smoothUnion(0.008, sdf.sphere(0.019).at(0, 0.052, 0), sdf.cone([0, 0.03, 0], [0, 0.045, 0], 0.013, 0.016));
  const gripLocal = sdf.cylinder(0.0135, 0.11, 0.004).at(0, -0.014, 0);
    const [x, y, z] = RIVEN.grip;
  const swordPose = (s: sdf.Shape) => s.scale([1.45, 1.65, 1.35]).rotateX(-36).rotateZ(-36).at(-x, y, z);
  k.body('sword', swordPose(bladeLocal), { color: C.steel, roughness: 0.3, metalness: 0.9, detail: 0.003, bone: 'hand.R' });
  k.body('hilt', swordPose(sdf.union(guardLocal, pommelLocal)), {
    color: C.gold,
    roughness: 0.3,
    metalness: 0.9,
    detail: 0.004,
    bone: 'hand.R',
  });
  k.body('grip', swordPose(gripLocal), {
    color: C.leather,
    roughness: 0.75,
    detail: 0.004,
    bone: 'hand.R',
    bump: (x, y, z) => 0.0012 * Math.abs(Math.sin(noise.noise3(x * 3, y * 3, z * 3) + (x + y) * 260)),
  });

  // ------------------------------------------------------------------ heater shield on the left forearm
  // Local frame: the face toward +Z, the point down. A raised steel rim around a red enamel
  // field, a gold band inside the rim with a V at the top, and a raised heart.
  // The top tips a little forward and the shield sits low on the forearm, so the top edge keeps
  // clear of the left cheek.
  const shieldPose = (s: sdf.Shape) => s.scale(1.32).rotateY(43).at(x + 0.08, y + 0.075, z + 0.092);
  const inner = profile.offsetProfile(heater, -0.022);
  const steelPlate = sdf.union(
    sdf.extrude(heater, 0.024, 0.006),
    sdf.extrude(heater, 0.036, 0.008).subtract(sdf.extrude(inner, 0.1)),
  );
  const handle = sdf.capsule([0, -0.055, -0.095], [0, 0.055, -0.01], 0.018);
  k.body('shield', shieldPose(sdf.union(steelPlate, handle)), {
    color: C.steel,
    roughness: 0.4,
    metalness: 0.8,
    bone: 'forearm.L',
  });
  const heartShape = sdf.extrude(heart, 0.032, 0.008).scale([1.2, 1.2, 1]).at(0, -0.014, 0.005);
  const swirl = sdf.extrude(profile.arc(0.03, 0.006, 200, 360), 0.3).at(0.006, 0.0, 0).union(
    sdf.extrude(profile.arc(0.016, 0.005, 20, 200), 0.3).at(0.02, 0.0, 0),
  );
  const face = sdf
    .union(sdf.extrude(profile.offsetProfile(heater, -0.018), 0.028, 0.005), heartShape.paint(T.heart))
    .paintWhere(swirl.scale([1.2, 1.2, 1]).at(0, -0.014, 0), T.heartShade);
  k.body('shield-face', shieldPose(face), { color: T.enamel, roughness: 0.45, metalness: 0.1, bone: 'forearm.L' });
  const goldBand = sdf
    .extrude(profile.offsetProfile(heater, -0.024), 0.032, 0.004)
    .subtract(sdf.extrude(profile.offsetProfile(heater, -0.036), 0.1));
  const yoke = sdf.extrude(
    profile.polygon([
      [-0.1, 0.2],
      [-0.07, 0.2],
      [0, 0.132],
      [0.07, 0.2],
      [0.1, 0.2],
      [0, 0.1],
    ]),
    0.032,
    0.004,
  );
  // A gold chevron over the heart, as on the identity reference.
  const chevron = sdf.extrude(
    profile.polygon([
      [-0.1, 0.086],
      [-0.08, 0.086],
      [0, 0.016],
      [0.08, 0.086],
      [0.1, 0.086],
      [0, -0.01],
    ]),
    0.034,
    0.004,
  );
  k.body('shield-gold', shieldPose(sdf.union(goldBand, yoke, chevron)), {
    color: C.gold,
    roughness: 0.3,
    metalness: 0.9,
    bone: 'forearm.L',
  });
}
