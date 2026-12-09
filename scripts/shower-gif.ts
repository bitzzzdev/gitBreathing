import fs from 'node:fs/promises';
import gifenc from 'gifenc';
import sharp from 'sharp';
import { createCommitShower, showerPalette, SHOWER_COLS, SHOWER_ROWS, type ShowerOptions } from '../src/commit-shower';

const { applyPalette, GIFEncoder } = gifenc;

const cellWidth = 8;
const cellHeight = 12;
const width = SHOWER_COLS * cellWidth;
const height = SHOWER_ROWS * cellHeight;
const ground = '#080a10';
const escaped: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const rgb = (hex: string) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

function frameSvg(frame: string, indices: Uint8Array, palette: string[]) {
  const glyphs = frame.split('\n').flatMap((row, y) => [...row].map((glyph, x) =>
    glyph === ' ' ? '' : `<text x="${x * cellWidth}" y="${y * cellHeight + 10}" fill="${palette[indices[y * SHOWER_COLS + x]]}">${escaped[glyph] ?? glyph}</text>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${ground}"/><g font-family="monospace" font-size="12" font-weight="bold">${glyphs.join('')}</g></svg>`;
}

export async function writeShowerGif(file: string, options: ShowerOptions, framesPerStyle: number, fps: number) {
  const palette = showerPalette(options);
  const background = rgb(ground);
  const gifPalette = [background, ...palette.flatMap((color) =>
    [0.22, 0.42, 0.63, 0.82, 1].map((alpha) =>
      rgb(color).map((value, channel) => Math.round(background[channel] * (1 - alpha) + value * alpha))))];
  const draw = createCommitShower(options);
  const indices = new Uint8Array(SHOWER_COLS * SHOWER_ROWS);
  const activeCount = options.styles.filter((id) => (options.styleWeights?.[id] ?? 1) > 0).length;
  const totalFrames = Math.max(1, activeCount) * framesPerStyle;
  const gif = GIFEncoder();

  for (let frame = 0; frame < totalFrames; frame++) {
    const text = draw(frame / totalFrames, indices);
    const pixels = await sharp(Buffer.from(frameSvg(text, indices, palette))).ensureAlpha().raw().toBuffer();
    gif.writeFrame(applyPalette(pixels, gifPalette), width, height, {
      palette: gifPalette,
      delay: Math.round(1000 / fps),
      repeat: 0,
    });
  }

  gif.finish();
  await fs.writeFile(file, gif.bytes());
}

export async function writeShowerPng(file: string, options: ShowerOptions) {
  const draw = createCommitShower(options);
  const indices = new Uint8Array(SHOWER_COLS * SHOWER_ROWS);
  const palette = showerPalette(options);
  await sharp(Buffer.from(frameSvg(draw(0, indices), indices, palette))).png().toFile(file);
}
