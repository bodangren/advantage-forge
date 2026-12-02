/**
 * Stress fixtures of Paladin's Twin Soul Phase 2 (test-strategy.md section 13).
 *
 * (1) The longest English term of the eight demo stories (`comes near`, 10 letters)
 * and a 14 letter synthetic term. (2) The longest Thai meaning of the demo stories
 * (`การทำงานเป็นทีม`) and the same meaning repeated three times with slashes (the
 * Magic Defense crowded fixture). (3) The story with the largest vocabulary
 * (`pip-sees-colors`, 15 words), played to the last soul, for the souls capacity.
 */
import { parseStoryInput, type StoryInput } from '../../../src/apk3d/contracts/index.js';
import { loadStory } from './helpers.js';

export const LONGEST_TERM = 'comes near';
export const SYNTHETIC_TERM = 'qwertyuiopasdf';
export const LONGEST_MEANING = 'การทำงานเป็นทีม';
export const CROWDED_MEANING = `${LONGEST_MEANING} / ${LONGEST_MEANING} / ${LONGEST_MEANING}`;

/** The eight demo stories of the layout matrix (tests/games/paladins-twin-soul/helpers.ts). */
export const DEMO_STORY_IDS = [
  'pip-is-brave',
  'squeaky-the-small-mouse',
  'pip-and-the-red-car',
  'fun-day-at-the-beach',
  'pips-happy-night',
  'pip-sees-colors',
  'the-new-student',
  'the-school-garden',
] as const;

/** The story with the largest vocabulary, for the souls capacity fixture. */
export const LARGEST_STORY_ID = 'pip-sees-colors';

/** A copy of the story with one term replaced by the 14 letter synthetic term. */
export function longTermStory(): StoryInput {
  const story = loadStory('pip-is-brave');
  const vocabulary = story.vocabulary.map((word, index) =>
    index === 0 ? { ...word, term: SYNTHETIC_TERM } : word,
  );
  return parseStoryInput({ ...story, vocabulary }, story.id);
}

/** A copy of the story with one meaning replaced by the tripled crowded meaning. */
export function crowdedMeaningStory(): StoryInput {
  const story = loadStory('pip-is-brave');
  const vocabulary = story.vocabulary.map((word, index) =>
    index === 0 ? { ...word, translation: CROWDED_MEANING } : word,
  );
  return parseStoryInput({ ...story, vocabulary }, story.id);
}

/** The largest-vocabulary story, played to the last soul for the capacity check. */
export function soulsCapacityStory(): StoryInput {
  return loadStory(LARGEST_STORY_ID);
}
