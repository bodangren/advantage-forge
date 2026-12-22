import { profile, sdf, type AssetContext } from '../../../../src/index.js';
import { RIVEN } from './humanoid-kind.js';

export function knightArmor(k: AssetContext, torso: sdf.Shape) {
  const steel = { color: '#b2bac3', metalness: 0.78, roughness: 0.39 };
  const cloth = { color: k.tint('cloth'), roughness: 0.86 };
  const pair = (s: sdf.Shape) => s.mirror('x', 0);
  const band = (y: number, height: number) => sdf.box([0.6, height, 0.6]).at(0, y, 0);
  const { shoulder, elbow, wrist, hip, knee, ankle } = RIVEN;
  const plate = torso.round(0.024).smoothIntersect(0.01, band(1.104, 0.36));
  k.body('cuirass', plate, { ...steel, bone: 'chest' });
  const skirt = torso.round(0.013).intersect(band(0.835, 0.22)).bone('hips');
  const sleeve = sdf.cone(shoulder, elbow, 0.051, 0.042).bone('upperarm.L');
  k.body('mail', skirt.union(pair(sleeve)), {
    color: '#535965', roughness: 0.55, metalness: 0.64,
    bump: (x, y, z) => 0.001 * Math.sin(320 * y) * Math.cos(280 * (x + z)),
  });
  const shoulderPose = (s: sdf.Shape) => pair(s.rotateZ(-18).at(0.176, 1.25, 0).bone('upperarm.L'));
  const lame = sdf.ellipsoid([0.09, 0.081, 0.101]).intersect(band(0.04, 0.12)).round(0.004);
  const lames = lame.union(lame.scale(1.09).at(0, -0.049, 0));
  k.body('pauldrons', shoulderPose(lames), steel);
  const edging = shoulderPose(lames.round(0.004).intersect(band(-0.017, 0.014).union(band(-0.068, 0.014))));
  const cuff = sdf.cone(elbow, wrist, 0.045, 0.037)
    .union(sdf.cylinder(0.052, 0.045, 0.01).at(0.188, 0.945, 0.015)).bone('forearm.L');
  const fist = sdf.ellipsoid([0.053, 0.063, 0.062]).at(0.205, 0.724, 0.044).bone('hand.L');
  k.body('gauntlets', pair(cuff.smoothUnion(0.012, fist)), steel);
  const belt = torso.round(0.033).smoothIntersect(0.006, band(0.94, 0.068));
  k.body('belt', belt.bone('spine'), { color: '#5c3c2b', roughness: 0.7 });
  const buckle = sdf.box([0.069, 0.079, 0.025], 0.009).at(0, 0.94, sdf.raycast(belt, [0, 0.94, 1], [0, 0, -1])![2]);
  const tasset = torso.round(0.036).subtract(torso.round(0.015))
    .smoothIntersect(0.009, sdf.box([0.115, 0.164, 0.23], 0.018).rotateZ(7).at(0.119, 0.825, 0.052));
  k.body('tassets', pair(tasset.bone('leg.L')), steel);
  const studs = pair(sdf.sphere(0.018).at(...sdf.surfacePoint(tasset, [0.1, 0.865, 0.25], 0)).bone('leg.L'));
  k.body('trim', sdf.union(edging, buckle.bone('spine'), studs), { color: '#bd9250', roughness: 0.33, metalness: 0.84 });
  const flap = sdf.extrude(profile.polygon([[0, 0.92], [0.047, 0.92], [0.075, 0.64], [0.013, 0.61]]), 0.019, 0.004);
  k.body('tabard', pair(flap.rotateX(-5).at(0, 0, 0.194).bone('leg.L')), cloth);
  const scarf = sdf.torus(0.103, 0.04).scale([1.15, 1, 1]).rotateX(14).at(0, 1.255, 0)
    .union(sdf.torus(0.118, 0.029).rotateX(19).at(0, 1.229, 0));
  k.body('scarf', scarf, { ...cloth, bone: 'chest' });
  // The cape is a shell of revolution: it wraps the back, hangs close at the shoulders, and
  // flares below the waist. Angular folds and a scalloped hem give it cloth volume. The shell is
  // thick and stands clear of the cuirass, the belt, and the tassets, so the armor never shows
  // through it, and the folds stay below the shell thickness.
  const capeProfile = profile.polygon([
    [0.135, 1.31], [0.17, 1.3], [0.18, 1.18], [0.19, 1.02], [0.204, 0.86],
    [0.224, 0.68], [0.252, 0.48], [0.28, 0.3], [0.255, 0.272], [0.228, 0.42],
    [0.2, 0.61], [0.185, 0.79], [0.172, 0.95], [0.16, 1.12], [0.122, 1.31],
  ]);
  const capeShell = sdf.revolve(capeProfile)
    .displace(0.006, (x, y, z) => Math.sin(5 * Math.atan2(x, -z) + 1.6 * y))
    .intersect(sdf.halfSpace([0, 0, 1], -0.015))
    .intersect(sdf.halfSpace([0, -1, 0], -0.27));
  const capeNotch = (x: number, z: number) => sdf.sphere(0.05).at(x, 0.28, z);
  const cape = capeShell
    .smoothSubtract(0.02, capeNotch(-0.2, -0.16), capeNotch(-0.08, -0.25), capeNotch(0.08, -0.25), capeNotch(0.2, -0.16));
  k.body('cape', cape.bone('cloak'), cloth);
  k.body('leggings', pair(sdf.cone(hip, knee, 0.064, 0.049).bone('leg.L')), { color: '#343640', roughness: 0.83 });
  // The greave follows the calf: widest below the knee, a shin ridge in front, and a narrow ankle.
  const calf = sdf.revolve(profile.polygon([
    [0, 0.45], [0.048, 0.445], [0.058, 0.4], [0.066, 0.32], [0.062, 0.26],
    [0.051, 0.18], [0.04, 0.11], [0.036, 0.068], [0, 0.062],
  ]));
  const ridge = sdf.capsule([0, 0.42, 0.05], [0, 0.12, 0.032], 0.013);
  // A knee cop that blends into the greave: a flat plate with rounded edges and a point below.
  const poleyn = sdf.box([0.142, 0.096, 0.05], 0.02).rotateX(-8).at(0, 0.448, 0.038)
    .union(sdf.cone([0, 0.418, 0.056], [0, 0.386, 0.044], 0.033, 0.012));
  // The greave is built upright and then tilted onto the leg line from the knee to the ankle.
  const tilt = (Math.atan2(ankle[0] - knee[0], knee[1] - ankle[1]) * 180) / Math.PI;
  const shin = calf.smoothUnion(0.012, ridge).smoothUnion(0.014, poleyn)
    .paintWhere(band(0.346, 0.019).union(band(0.131, 0.023)), '#ac874e')
    .at(0, -ankle[1], 0).rotateZ(tilt).at(ankle[0], ankle[1], 0).bone('shin.L');
  // A long pointed sabaton: a heel, a raised instep, and a toe that tapers to a point.
  const sabaton = sdf.chain([
    [0, 0.048, -0.062, 0.044],
    [0, 0.062, -0.005, 0.06],
    [0, 0.055, 0.055, 0.056],
    [0, 0.038, 0.115, 0.042],
    [0, 0.022, 0.165, 0.024],
    [0, 0.014, 0.205, 0.006],
  ], 0.008).scale([1.12, 0.85, 1]).at(ankle[0] + 0.011, 0, 0).smoothIntersect(0.006, sdf.halfSpace([0, -1, 0], -0.004))
    .paintWhere(band(0.006, 0.012), '#383941')
    .paintWhere(band(0.05, 0.008), '#8e959f').bone('foot.L');
  k.body('greaves', pair(shin.union(sabaton)), steel);
}
