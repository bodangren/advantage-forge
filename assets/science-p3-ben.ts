import ben from './sprout-ben.js';

/**
 * Science P3 picture Ben: the sprout-ben definition with one added preset.
 * The `thai` preset uses the asset's own variants: tan skin `#d49a72` and black
 * hair `#231a17`, so Ben reads as a Thai schoolboy in the workbook pictures.
 * Geometry, rig, clips, and every other preset stay exactly as in sprout-ben.
 */
export default {
  ...ben,
  name: 'science-p3-ben',
  description:
    'Ben of Chibi Sprouts in the science workbook Thai look: tan skin, black tousled hair, blue T-shirt and jeans; the sprout-ben definition with a thai preset added.',
  presets: {
    ...ben.presets,
    thai: { skin: 'tan', hair: 'black', eyes: 'brown', cloth: 'blue' },
  },
};
