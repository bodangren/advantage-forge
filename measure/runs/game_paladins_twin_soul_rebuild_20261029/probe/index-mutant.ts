/**
 * Review A probe barrel. It mirrors `src/games/paladins-twin-soul/core/index.ts`, but the
 * simulation comes from `sim-mutant.ts`, which holds mutation M9. `probe/vitest.config.ts`
 * aliases the core index of the tests to this file. Production source does not change.
 */
export * from '../../../../src/games/paladins-twin-soul/core/types.js';
export { isVocabularyInput, wordsOf, targetsOf, shadesOf, type TwinSoulInput } from '../../../../src/games/paladins-twin-soul/core/content.js';
export { TUNING, createTwinSoul, type TwinSoulOptions, type TwinSoulSimulation } from './sim-mutant.js';
export {
  TWIN_SOUL_GAME_ID,
  evidenceItemsOf,
  evidenceOf,
  scoreOf,
  resultsOf,
  type EvidenceStory,
} from '../../../../src/games/paladins-twin-soul/core/evidence.js';
