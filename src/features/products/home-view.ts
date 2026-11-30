import type { SettingsRecord } from '../../data';

export type HomeView = NonNullable<SettingsRecord['homeView']>;
export type TileSize = NonNullable<SettingsRecord['homeTileSize']>;

const SIZES: readonly TileSize[] = ['s', 'm', 'l'];

/** One size up or down (pinch/spread, the zoom buttons); stays within small…large. */
export function nextTileSize(size: TileSize, step: 1 | -1): TileSize {
  const i = SIZES.indexOf(size) + step;
  return SIZES[Math.max(0, Math.min(SIZES.length - 1, i))] ?? size;
}
