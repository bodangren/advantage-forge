import lily from './sprout-lily.js';

/**
 * Science P3 picture Lily: the sprout-lily definition with one added preset.
 * The `thai` preset uses the asset's own variants: tan skin `#d49a72` and black
 * hair `#231a17`, so Lily reads as a Thai schoolgirl in the workbook pictures.
 * Geometry, rig, clips, and every other preset stay exactly as in sprout-lily.
 */
export default {
  ...lily,
  name: 'science-p3-lily',
  description:
    'Lily of Chibi Sprouts in the science workbook Thai look: tan skin, black bob hair, blue shirt with white collar, red pleated skirt; the sprout-lily definition with a thai preset added.',
  presets: {
    ...lily.presets,
    thai: { skin: 'tan', hair: 'black', eyes: 'brown', cloth: 'blue' },
  },
};
