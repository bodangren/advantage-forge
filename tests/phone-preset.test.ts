import { describe, expect, it } from 'vitest';
import { DEFAULT_SHADOW_MAP_SIZE, PHONE_PRESET, isLowEndPhone } from '../src/scene/phone-preset.js';

describe('low-end phone preset', () => {
  it('uses a 1024 shadow map and pixel ratio one', () => {
    expect(PHONE_PRESET.shadowMapSize).toBe(1024);
    expect(PHONE_PRESET.pixelRatio).toBe(1);
    expect(DEFAULT_SHADOW_MAP_SIZE).toBe(4096);
  });

  it('is selected with ?phone=low only', () => {
    expect(isLowEndPhone(new URLSearchParams('phone=low'))).toBe(true);
    expect(isLowEndPhone(new URLSearchParams('scene=market-square'))).toBe(false);
    expect(isLowEndPhone(new URLSearchParams('phone=high'))).toBe(false);
  });
});
