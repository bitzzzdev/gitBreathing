import { IDS, type StyleId } from './styles';
import { showerPalette, type ShowerOptions } from './commit-shower';

export const PIXEL_WIDTH = 160;
export const PIXEL_HEIGHT = 80;

type Point = readonly [number, number];
type RGB = [number, number, number];
const TAU = Math.PI * 2;
// Slot zero is reserved for transparency in the canvas, PNG, SVG, and GIF.
const OUTLINE = 1;
const STYLE_OFFSET = 2;
const basePalette: RGB[] = [[0, 0, 0], [21, 30, 46]];
const DRAGON_STYLES = new Set<StyleId>(['water', 'flame', 'thunder', 'sun', 'moon', 'serpent']);
const travel: Record<StyleId, [number, number]> = {
  sun: [2, 14], moon: [1.4, 17], water: [1.65, 15], flame: [2.15, 12],
  thunder: [2.65, 10], wind: [2.1, 17], stone: [1.1, 5], insect: [2.25, 9],
  serpent: [2.9, 12], flower: [1.45, 14], love: [2.0, 17], sound: [1.7, 10],
  beast: [2.5, 10], mist: [1.4, 7],
};

const color = (hex: string): RGB => [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
function seedNumber(seed: string) {
  let value = 2166136261;
  for (const char of seed) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value;
}
function random(seed: number, i: number) {
  const a = Math.imul(seed ^ Math.imul(i + 1, 0x9e3779b1), 0x85ebca6b);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}

export function createPixelBreathing(options: ShowerOptions) {
  const palette = [...basePalette, ...showerPalette(options).map(color)];
  const active = options.styles.filter((style) => (options.styleWeights?.[style] ?? 1) > 0);
  const seed = seedNumber(options.seed);
  function frame(progress: number) {
    const pixels = new Uint8Array(PIXEL_WIDTH * PIXEL_HEIGHT);
    const cycle = progress - Math.floor(progress);
    const position = cycle * active.length;
    const style = active[Math.floor(position)];
    const time = position - Math.floor(position);
    const phase = time * TAU;
    const power = style ? Math.max(0, Math.min(1, options.power * (options.styleWeights?.[style] ?? 1))) : 0;
    if (!style) return pixels;
    const tone = STYLE_OFFSET + IDS.indexOf(style) * 3;

    const put = (x: number, y: number, shade: number) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && x < PIXEL_WIDTH && y >= 0 && y < PIXEL_HEIGHT) pixels[y * PIXEL_WIDTH + x] = shade;
    };
    const box = (x: number, y: number, w: number, h: number, shade: number) => {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) put(x + dx, y + dy, shade);
    };
    const disk = (x: number, y: number, rx: number, ry: number, shade: number) => {
      for (let dy = -Math.ceil(ry); dy <= ry; dy++) for (let dx = -Math.ceil(rx); dx <= rx; dx++) {
        if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) put(x + dx, y + dy, shade);
      }
    };
    const line = (x: number, y: number, endX: number, endY: number, shade: number, width = 1) => {
      const steps = Math.ceil(Math.max(Math.abs(endX - x), Math.abs(endY - y), 1));
      for (let i = 0; i <= steps; i++) box(x + (endX - x) * i / steps, y + (endY - y) * i / steps, width, width, shade);
    };
    const polygon = (points: Point[], shade: number) => {
      const yMin = Math.ceil(Math.min(...points.map((p) => p[1])));
      const yMax = Math.ceil(Math.max(...points.map((p) => p[1])));
      for (let y = yMin; y < yMax; y++) {
        const hits: number[] = [];
        points.forEach(([x1, y1], i) => {
          const [x2, y2] = points[(i + 1) % points.length];
          if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) hits.push(x1 + (x2 - x1) * (y - y1) / (y2 - y1));
        });
        hits.sort((a, b) => a - b);
        for (let i = 0; i + 1 < hits.length; i += 2) {
          for (let x = Math.ceil(hits[i]); x <= hits[i + 1]; x++) put(x, y, shade);
        }
      }
    };

    const [turns, amplitude] = travel[style];
    const dragon = DRAGON_STYLES.has(style);
    const noseX = 122 + Math.sin(phase) * (6 + power * 3);
    const noseY = 31 + Math.cos(phase) * 5;
    const spine = (t: number): Point => {
      const wave = Math.sin(t * TAU * turns - phase);
      const bend = style === 'thunder' || style === 'stone' || style === 'beast' ? Math.asin(wave) * 0.64 : wave;
      return [7 + (noseX - 7) * t, 57 - t * (57 - noseY) + bend * Math.sin(t * Math.PI) * amplitude];
    };
    for (let i = 0; i < Math.round(4 + power * 132); i++) {
      const [x, y] = spine(0.04 + random(seed, i + 405) * 0.94);
      const fall = (time + random(seed, i + 570)) % 1;
      const width = i % 9 === 0 ? 2 : 1;
      if (fall < 0.65) {
        box(x, -8 + (y + 8) * fall / 0.65, width, i % 6 === 0 ? 4 : 2, i % 5 === 0 ? tone + 1 : tone);
      } else {
        const burst = (fall - 0.65) / 0.35;
        const dx = (random(seed, i + 730) - 0.5) * 38 * burst;
        const dy = Math.sin(burst * Math.PI) * (7 + random(seed, i + 860) * 13);
        box(x + dx, y - dy, width, width, i % 4 === 0 ? tone + 2 : tone);
      }
    }
    const samples = Array.from({ length: 126 }, (_, i) => {
      const t = i / 125;
      const [x, y] = spine(t);
      return { x, y, r: 0.8 + Math.pow(t, 0.72) * (4 + power * 4) };
    });
    for (const {x, y, r} of samples) disk(x, y + 2, r + 2, r + 1, OUTLINE);
    for (const {x, y, r} of samples) disk(x, y, r + 1, r * 0.86, tone);
    for (const {x, y, r} of samples) disk(x, y - r * 0.27, r, r * 0.49, tone + 1);
    for (let i = 4; i < samples.length; i++) {
      const {x, y, r} = samples[i];
      const streak = (i / 18 + time * 3) % 1;
      if (streak < 0.53) disk(x, y - r * 0.58, r * 0.5, 0.8, tone + 2);
      if (i % 9 === 0 && i > 17) {
        line(x, y + r * 0.56, x + 3, y + r * 0.06, tone + 1);
        if (style === 'flame' || style === 'water' || style === 'wind') {
          polygon([[x - 3, y - r * 0.44], [x + 6, y - r - 3], [x + 2, y - r * 0.33]], tone + 1);
        }
      }
    }

    const x = noseX;
    const y = noseY;
    if (dragon) {
      const head = (points: Point[], shade: number) => polygon(points.map(([dx, dy]) => [x + dx, y + dy]), shade);
      const serpent = style === 'serpent';
      if (!serpent) {
        head([[-12,-4],[-14,-14],[-9,-12],[-8,-20],[-5,-13],[0,-16],[0,-7]], OUTLINE);
        head([[-12,-5],[-12,-13],[-8,-10],[-7,-17],[-5,-10],[-1,-13],[-1,-5]], tone + 2);
        head([[-14,3],[-18,8],[-9,7],[-14,13],[-4,10],[1,4]], tone);
      }
      head([[-14,1],[-11,-7],[-3,-10],[5,-8],[9,-5],[18,-5],[21,-1],[18,4],[12,4],[8,10],[-5,10],[-11,7]], OUTLINE);
      head([[-13,1],[-9,-6],[-2,-8],[5,-6],[9,-3],[17,-3],[19,-1],[17,2],[8,2],[10,5],[6,8],[-4,8],[-10,5]], tone);
      head([[-11,0],[-6,-5],[2,-6],[7,-3],[16,-2],[17,0],[7,1],[2,0],[-4,5],[-9,4]], tone + 1);
      head([[-4,-5],[2,-5],[5,-3],[0,-2],[-4,-3]], tone + 2);
      box(x + 1, y - 4, 2, 1, OUTLINE);
      put(x + 15, y - 2, OUTLINE);
      box(x + 7, y + 3, 3, 1, tone + 2);
      if (serpent) {
        const tongue = 2 * Math.sin(phase);
        line(x + 15, y + 4, x + 24, y + 4 + tongue, tone + 2);
        line(x + 21, y + 4 + tongue, x + 25, y + 7 + tongue, tone + 2);
      } else {
        const whisker = 3 * Math.sin(phase);
        line(x + 12, y + 1, x + 20, y + 6, tone + 1);
        line(x + 20, y + 6, x + 27, y + 2 + whisker, tone + 2);
      }
    } else {
      const point = (angle: number, r: number): Point => [x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.77];
      const ring = (r: number, start: number, length: number, shade: number) => {
        for (let i = 0; i < 36; i++) {
          const [ax, ay] = point(start + length * i / 36, r);
          const [bx, by] = point(start + length * (i + 1) / 36, r);
          line(ax, ay, bx, by, shade);
        }
      };
      switch (style) {
        case 'wind':
        case 'sound':
        case 'mist':
          for (let i = 0; i < 4; i++) ring(6 + i * 4, phase * 0.9 - i * 0.5, style === 'sound' ? TAU : 3.5, tone + i % 3);
          break;
        case 'flower':
        case 'insect':
          for (let i = 0; i < (style === 'flower' ? 5 : 4); i++) {
            const [px, py] = point(i * TAU / (style === 'flower' ? 5 : 4) + phase * 0.1, 7);
            disk(px, py, 5, 4, tone);
            disk(px, py - 1, 4, 2, tone + 1);
          }
          disk(x, y, 3, 2, tone + 2);
          break;
        case 'love':
          disk(x - 5, y - 3, 6, 5, tone + 1);
          disk(x + 5, y - 3, 6, 5, tone + 1);
          polygon([[x - 11, y - 2], [x + 11, y - 2], [x, y + 11]], tone + 1);
          box(x - 7, y - 5, 4, 2, tone + 2);
          break;
        case 'stone':
        case 'beast':
          for (let i = 0; i < 4; i++) {
            const sx = x - 9 + i * 6;
            polygon([[sx - 4, y + 9], [sx, y - 6 - i * 2], [sx + 5, y - 9], [sx + 5, y + 4]], tone + i % 3);
          }
          break;
      }
    }
    // Keep the placement fixed while activity changes the silhouette's footprint.
    const scale = 0.48 + power * 0.52;
    if (scale === 1) return pixels;
    const scaled = new Uint8Array(pixels.length);
    const cx = PIXEL_WIDTH / 2;
    const cy = PIXEL_HEIGHT / 2;
    for (let y = 0; y < PIXEL_HEIGHT; y++) {
      const fromY = Math.round(cy + (y - cy) / scale);
      if (fromY < 0 || fromY >= PIXEL_HEIGHT) continue;
      for (let x = 0; x < PIXEL_WIDTH; x++) {
        const fromX = Math.round(cx + (x - cx) / scale);
        if (fromX >= 0 && fromX < PIXEL_WIDTH) scaled[y * PIXEL_WIDTH + x] = pixels[fromY * PIXEL_WIDTH + fromX];
      }
    }
    return scaled;
  }
  return { frame, palette, active };
}
