import { describe, expect, it } from 'vitest';
import { places as classroom } from '../scenes/maps/classroom.js';
import { places as lake } from '../scenes/maps/lake-shore.js';
import { places as meadow } from '../scenes/maps/meadow.js';
import { songRoomPlaces, songStageProps } from '../src/song/room-filter.js';
import type { Prop } from '../src/song/timeline.js';

describe('songRoomPlaces', () => {
  it('removes the lake boulder and bush from the Sprouts camera corridor', () => {
    const kept = songRoomPlaces('lake-shore', lake());
    expect(kept.some((p) => p.asset === 'boulder' && p.at[0] === -3.4 && p.at[2] === 6.2)).toBe(false);
    expect(kept.some((p) => p.asset === 'bush' && p.at[0] === -1.8 && p.at[2] === 7.9)).toBe(false);
    expect(kept.some((p) => p.asset === 'sea-water')).toBe(true);
    expect(kept.some((p) => p.asset === 'dock')).toBe(true);
  });

  it('keeps a blocker outside the corridor', () => {
    const places = [{ asset: 'boulder', at: [-8.6, 0, -4.6] as const }];
    expect(songRoomPlaces('lake-shore', places)).toEqual(places);
  });

  it('keeps fantasy map characters out of Sprouts songs', () => {
    const kept = songRoomPlaces('meadow', meadow());
    expect(kept.some((p) => p.asset === 'farmer')).toBe(false);
    expect(kept.some((p) => p.asset === 'villager')).toBe(false);
    expect(kept.some((p) => p.asset === 'apple-tree')).toBe(true);
  });

  it('leaves the classroom furniture in place', () => {
    expect(songRoomPlaces('classroom', classroom())).toEqual(classroom());
  });

  it('leaves the middle aisle clear of desks and chairs', () => {
    const aisle = classroom().filter((p) =>
      Math.abs(p.at[0]) < 1 && p.at[2] > -0.5 && p.at[2] < 2 && (p.asset.includes('desk') || p.asset.includes('chair')),
    );
    expect(aisle).toEqual([]);
  });
});

describe('songStageProps', () => {
  it('removes the standing notice board from the classroom aisle', () => {
    const props: Prop[] = [
      { asset: 'notice-board', x: 0, z: -2 },
      { asset: 'storytime-cork-board', x: 0, z: -2 },
      { asset: 'table', x: 1.6, z: -1.2 },
      { asset: 'apple', held: 'Pat', hand: 'R' },
    ];
    const kept = songStageProps('classroom', props);
    expect(kept.some((p) => p.asset === 'notice-board')).toBe(false);
    expect(kept.some((p) => p.asset === 'storytime-cork-board')).toBe(false);
    expect(kept.some((p) => p.asset === 'table')).toBe(true);
    expect(kept.some((p) => p.asset === 'apple')).toBe(true);
  });

  it('leaves props on other maps unchanged', () => {
    const props = [{ asset: 'notice-board', x: 0, z: -2 }];
    expect(songStageProps('meadow', props)).toEqual(props);
  });
});
