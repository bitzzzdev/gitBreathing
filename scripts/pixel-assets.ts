import fs from 'node:fs/promises';
import path from 'node:path';
import gifenc from 'gifenc';
import sharp from 'sharp';
import { createPixelBreathing, PIXEL_WIDTH, PIXEL_HEIGHT } from '../src/pixel-breathing';

const SCALE = 3;

export async function writePixelAssets(
  outputDir: string, piece: ReturnType<typeof createPixelBreathing>, frames: number, fps: number,
) {
  const { frame, palette } = piece;
  const width = PIXEL_WIDTH * SCALE;
  const height = PIXEL_HEIGHT * SCALE;
  const still = frame(0);
  const rgba = Buffer.alloc(still.length * 4);
  const paths = palette.map(() => '');
  for (let y = 0; y < PIXEL_HEIGHT; y++) {
    for (let x = 0; x < PIXEL_WIDTH;) {
      const start = x;
      const shade = still[y * PIXEL_WIDTH + x];
      do {
        if (shade !== 0) {
          const offset = (y * PIXEL_WIDTH + x) * 4;
          rgba.set(palette[shade], offset);
          rgba[offset + 3] = 255;
        }
        x++;
      } while (x < PIXEL_WIDTH && still[y * PIXEL_WIDTH + x] === shade);
      if (shade !== 0) paths[shade] += `M${start} ${y}h${x - start}v1H${start}z`;
    }
  }
  const svgPaths = paths.map((d, i) => d ? `<path fill="rgb(${palette[i].join(',')})" d="${d}"/>` : '').join('');
  await fs.writeFile(path.join(outputDir, 'slash.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${PIXEL_WIDTH} ${PIXEL_HEIGHT}" shape-rendering="crispEdges"><title>GitBreathing pixel art</title>${svgPaths}</svg>\n`);
  await sharp(rgba, { raw: { width: PIXEL_WIDTH, height: PIXEL_HEIGHT, channels: 4 } })
    .resize(width, height, { kernel: 'nearest' }).png().toFile(path.join(outputDir, 'slash.png'));

  const gif = gifenc.GIFEncoder();
  const enlarged = new Uint8Array(width * height);
  for (let i = 0; i < frames; i++) {
    const source = frame(i / frames);
    for (let y = 0; y < PIXEL_HEIGHT; y++) {
      const row = y * SCALE * width;
      for (let x = 0; x < PIXEL_WIDTH; x++) {
        enlarged.fill(source[y * PIXEL_WIDTH + x], row + x * SCALE, row + (x + 1) * SCALE);
      }
      for (let dy = 1; dy < SCALE; dy++) enlarged.copyWithin(row + dy * width, row, row + width);
    }
    gif.writeFrame(enlarged, width, height, { palette, delay: Math.round(1000 / fps), repeat: 0, transparent: true, transparentIndex: 0 });
  }
  gif.finish();
  await fs.writeFile(path.join(outputDir, 'slash.gif'), gif.bytes());
}
