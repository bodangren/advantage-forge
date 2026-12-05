/**
 * Red r3 probe barrel. It mirrors `src/games/magic-defense/core/index.ts`, but the simulation
 * comes from `sim-mutant-never-ends.ts`, which holds the probe fault: the run never ends.
 * `probe/vitest-victory.config.ts` aliases the core index of the tests to this file.
 * Production source does not change.
 */
export * from '../../../../src/games/magic-defense/core/types.js';
export {
  isVocabularyInput,
  wordsOf,
  waveSizes,
  targetsOf,
  distinctTerms,
  formationOf,
  standingCastles,
  roundOf,
  type MagicDefenseInput,
} from '../../../../src/games/magic-defense/core/content.js';
export {
  TUNING,
  createMagicDefense,
  type MagicDefenseOptions,
  type MagicDefenseSimulation,
} from './sim-mutant-never-ends.js';
export {
  MAGIC_DEFENSE_GAME_ID,
  evidenceItemsOf,
  evidenceOf,
  scoreOf,
  resultsOf,
  type EvidenceStory,
} from '../../../../src/games/magic-defense/core/evidence.js';
