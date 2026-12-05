/** Key-light positions for the scene groups. The oak turn is the one per-scene override. */
export type LightGroup = 'dark' | 'bright' | 'interior' | 'outdoor';

export function keyLightPosition(sceneName: string, group: LightGroup): readonly [number, number, number] {
  // The old oak stands west of the trail bend at (-2.5, -3.5). Light from the north-east casts
  // its shadow south-west, beside the trail. No other scene uses this key position.
  if (sceneName === 'forest') return [22, 32, -14];
  // The catacombs mockup is a bright cutaway room with short soft shadows, so the sun stands
  // high. No other scene uses this key position.
  if (sceneName === 'catacombs') return [-8, 56, 12];
  // The mausoleum mockup is a bright marble hall; the sun stands high over the aisle.
  // No other scene uses this key position.
  if (sceneName === 'mausoleum') return [-9, 52, 13];
  switch (group) {
    case 'dark': return [-5, 46, -3];
    case 'bright': return [-14, 26, 19];
    case 'interior': return [14, 30, 20];
    default: return [-22, 32, -14];
  }
}
