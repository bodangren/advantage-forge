/** The low-end phone preset: a small shadow map and one device pixel per CSS pixel. */
export const PHONE_PRESET = {
  shadowMapSize: 1024,
  pixelRatio: 1,
} as const;

export const DEFAULT_SHADOW_MAP_SIZE = 4096;

/** `?phone=low` selects the preset on the scene page. The default keeps the desktop viewer. */
export function isLowEndPhone(params: URLSearchParams): boolean {
  return params.get('phone') === 'low';
}
