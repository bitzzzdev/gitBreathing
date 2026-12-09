import type { Meta, Piece } from 'ascii.rest';
import {
  createCommitShower, showerPalette, SHOWER_COLS, SHOWER_ROWS, type ShowerOptions,
} from './commit-shower';

export type BreathingOptions = ShowerOptions;

export function createBreathingPiece(options: BreathingOptions, duration = Math.max(1, options.styles.length) * 2): Piece<BreathingOptions> {
  const meta = {
    name: 'gitbreathing',
    category: 'effects',
    note: 'A contribution-powered ASCII commit shower',
    cols: SHOWER_COLS,
    rows: SHOWER_ROWS,
    fps: 12,
    loop: duration,
    palette: showerPalette(options),
    ground: '#080a10',
    cell: 2,
    options,
  } satisfies Meta<BreathingOptions>;

  return {
    meta,
    default: (overrides = {}) => {
      const render = createCommitShower({ ...options, ...overrides });
      return (time, env) => render(time / duration, env?.color);
    },
  };
}
