import { addPart, mapTint, motion, profile, sdf } from '../../../src/index.js';
import { rivenHumanoid, RIVEN } from './parts/humanoid-kind.js';
import { knightHelm } from './parts/knight-helm.js';
import { knightArmor } from './parts/knight-armor.js';
import { knightArms } from './parts/knight-arms.js';

/**
 * The knight stands 1.6 m tall before the helm and faces +Z.
 * A brass brow frames the face. The plume and the heart carry the same livery.
 * Pale steel contrasts with dark mail, leather and the wine red cape.
 * The pointed shield balances the low sword across the silhouette.
 * The base supplies the rig. The shield bash, fall and salute complete the hero clips.
 */
export default rivenHumanoid({
  name: 'knight',
  description: 'A Riven knight with a plumed helm, a short sword and a heart shield.',
  reference: 'docs/hero-mockups/knight_001.jpg',
  variants: {
    eyes: { brown: '#5a4030', blue: '#465f78', green: '#4f6445' },
    hair: { black: '#211b18', auburn: '#7a4a38', blond: '#9c8760' },
    skin: { fair: '#c99a78', tan: '#a9866a', brown: '#7d5c46' },
    cloth: { red: '#963337', blue: '#405b84', green: '#456346' },
  },
  presets: {
    royal: { eyes: 'blue', hair: 'blond', skin: 'fair', cloth: 'blue' },
    warden: { eyes: 'green', hair: 'auburn', skin: 'tan', cloth: 'green' },
    champion: { eyes: 'brown', hair: 'black', skin: 'brown', cloth: 'red' },
  },
  undershirt: false,
  pants: false,
  shoes: false,
  hair: false,
  handClearance: 0.025,
  // The shield arm holds its guard in every kind clip, as the Chibi Quest knight's does, so the
  // shield stays by the body in the walk. The extra clips still move it.
  pose: { L: { elbow: [0.19, 1.0, 0.012], wrist: [0.205, 0.77, 0.055] } },
  paintSkin(skin, h) {
    // The cheek guards frame a narrower smile than the one on the bare head.
    const chin = sdf.box([0.17, 0.07, 0.2]).at(0, 1.337, 0.12);
    const smile = sdf.extrude(profile.arc(0.12, 0.009, 246, 294), 0.25).at(0, 1.46, 0.13);
    // The face sits inside the helm, so the eyes and the brows carry more contrast than on the
    // bare base: a bright sclera, a large dark iris, a dark lid line, and a heavy brow.
    const [eyeX, eyeY] = h.joints.EYE;
    const z = h.faceZ(eyeX, eyeY);
    const both = (s: sdf.Shape) => s.mirror('x', 0);
    const sclera = both(sdf.ellipsoid([0.032, 0.016, 0.06]).at(eyeX, eyeY, z + 0.01));
    const iris = both(sdf.ellipsoid([0.013, 0.015, 0.05]).at(eyeX, eyeY - 0.001, z + 0.02));
    const pupil = both(sdf.ellipsoid([0.007, 0.009, 0.04]).at(eyeX, eyeY - 0.001, z + 0.03));
    const lid = both(sdf.ellipsoid([0.033, 0.004, 0.06]).at(eyeX, eyeY + 0.016, z + 0.01));
    const brow = both(sdf.ellipsoid([0.04, 0.008, 0.06]).rotateZ(9).at(eyeX + 0.004, eyeY + 0.03, z + 0.005));
    return skin
      .paintWhere(chin, h.tint.skin!)
      .paintWhere(smile, '#713f36')
      .paintWhere(sclera, '#f7eedb')
      .paintWhere(iris, h.tint.iris!)
      .paintWhere(pupil, '#160f0b')
      .paintWhere(lid, '#241611')
      .paintWhere(brow, '#241611');
  },
  extra(k, h) {
    // The kind's walk serves the whole base. The knight lifts the knee more in the swing and
    // lets the sword arm counter-swing a little. The kind's walk pose is wrapped, not replaced:
    // the clip keeps its name and its count.
    const define = k.animation.bind(k);
    k.animation = (name, def) => {
      if (name !== 'walk') return define(name, def);
      define(name, {
        ...def,
        pose: (t, p) => {
          const out = { ...def.pose(t, p) };
          const swing = (offset: number) => {
            const q = (((p - 0.25 + offset) % 1) + 1) % 1;
            return q >= 0.6 ? Math.sin((Math.PI * (q - 0.6)) / 0.4) : 0;
          };
          const add = (bone: string, rotate: readonly [number, number, number]) => {
            const base = out[bone]?.rotate ?? ([0, 0, 0] as const);
            out[bone] = { ...out[bone], rotate: [base[0] + rotate[0], base[1] + rotate[1], base[2] + rotate[2]] };
          };
          const s = Math.sin(2 * Math.PI * p);
          add('leg.L', [-9 * swing(0), 0, 0]);
          add('shin.L', [22 * swing(0), 0, 0]);
          add('leg.R', [-9 * swing(0.5), 0, 0]);
          add('shin.R', [22 * swing(0.5), 0, 0]);
          add('upperarm.R', [-12 * s, 0, 0]);
          add('forearm.R', [6 * Math.max(0, s), 0, 0]);
          add('hand.R', [5 * s, 0, 0]);
          return out;
        },
      });
    };
    const helm = knightHelm(mapTint(k, { plume: 'cloth' }));
    const pose = (s: sdf.Shape) => s.at(0, RIVEN.headY, 0);
    addPart(k, helm, { pose });
    const hair = sdf.ellipsoid([0.145, 0.175, 0.162]).at(0, 1.45, -0.01)
      .subtract(sdf.ellipsoid([0.14, 0.175, 0.22]).at(0, 1.335, 0.105))
      .intersect(pose(helm.regions!.inside!));
    k.body('hair', hair, { color: k.tint('hair'), roughness: 0.65, bone: 'head' });
    knightArmor(k, h.torso);
    knightArms(k);

    k.animation('attack2', {
      duration: 0.75, loop: false,
      pose: (_, p) => {
        const push = motion.keys(p, [[0, 0], [0.25, -0.12], [0.46, 1], [0.6, 0.95], [1, 0]] as const);
        return {
          chest: { rotate: [8 * push, -20 * push, 0] },
          'upperarm.L': { rotate: [-68 * push, 0, 12 * push] },
          'forearm.L': { rotate: [48 * push, 0, 0] },
          cloak: { rotate: [12 * push, 0, 0] },
        };
      },
    });
    k.animation('death', {
      duration: 1.4, loop: false,
      pose: (_, p) => {
        const fall = motion.keys(p, [[0, 0], [0.2, 0.08], [0.72, 1]] as const);
        const angle = fall * Math.PI / 2;
        return {
          hips: { rotate: [-90 * fall, 0, 0], move: [0, -0.64 * (1 - Math.cos(angle)), -0.45 * fall] },
          head: { rotate: [12 * fall, 15 * fall, 0] },
          'upperarm.R': { rotate: [0, 0, -40 * fall] },
          'upperarm.L': { rotate: [0, 0, 32 * fall] },
          cloak: { scale: [1, 1, 1 - 0.85 * fall] },
        };
      },
    });
    k.animation('victory', {
      duration: 1.2, loop: false,
      pose: (_, p) => {
        const lift = motion.keys(p, [[0, 0], [0.36, 1], [0.48, 0.96], [1, 1]] as const);
        return {
          'upperarm.R': { rotate: [0, 0, -113 * lift] },
          'upperarm.L': { rotate: [-24 * lift, 0, 15 * lift] },
          head: { rotate: [10 * motion.bump(p) - 6 * lift, -12 * lift, 0] },
          chest: { rotate: [-4 * lift, 0, -4 * lift] },
        };
      },
    });
  },
});
