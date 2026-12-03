import { describe, expect, it } from 'vitest';
import { keyLightPosition } from '../src/scene/key-light.js';

describe('oak clearing key light', () => {
  it('lights the oak clearing from the north-east', () => {
    expect(keyLightPosition('forest', 'outdoor')).toEqual([22, 32, -14]);
  });

  it('leaves every other scene on its group key', () => {
    expect(keyLightPosition('meadow', 'outdoor')).toEqual([-22, 32, -14]);
    expect(keyLightPosition('classroom', 'bright')).toEqual([-14, 26, 19]);
    expect(keyLightPosition('crypt', 'dark')).toEqual([-5, 46, -3]);
    expect(keyLightPosition('tavern', 'interior')).toEqual([14, 30, 20]);
  });
});
