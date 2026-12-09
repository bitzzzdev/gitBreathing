import fs from 'node:fs/promises';
import path from 'node:path';
import { writeShowerGif, writeShowerPng } from './shower-gif';
import { svg } from 'ascii.rest/svg';
import { createBreathingPiece } from '../src/breathing';
import { IDS, STYLES, type StyleId } from '../src/styles';

type Config = {
  username: string;
  platform?: 'github' | 'gitlab' | 'custom';
  styles?: StyleId[];
  maxContributions?: number;
  contributions?: number;
  resolution?: number;
  frames?: number;
  fps?: number;
  powerCurve?: number;
  background?: 'transparent' | 'dark';
  seed?: string;
  styleWeights?: Partial<Record<StyleId, number>>;
  styleColors?: Partial<Record<StyleId, string[]>>;
  effects?: { glow?: boolean; particles?: boolean; secondaryCuts?: boolean; motion?: boolean; particleDensity?: number; strokeScale?: number };
  outputDir?: string;
};

const configPath = process.env.GITBREATHING_CONFIG || 'gitbreathing.json';
const config = JSON.parse(await fs.readFile(configPath, 'utf8')) as Config;
const username = (config.username || process.env.GITBREATHING_USERNAME || 'anonymous').trim();
const contributions = Number(process.env.CONTRIBUTIONS ?? config.contributions ?? 0);
if (!Number.isFinite(contributions) || contributions < 0) throw new Error('CONTRIBUTIONS must be a non-negative number.');
const max = Math.max(1, Number(config.maxContributions ?? 5000));
const curve = Math.max(0.1, Math.min(4, Number(config.powerCurve ?? 1)));
const power = Math.pow(Math.min(1, contributions / max), curve);
const styles = (config.styles ?? ['sun', 'water', 'mist']).filter((value): value is StyleId => IDS.includes(value));
if (!styles.length) throw new Error(`Choose at least one supported style: ${IDS.join(', ')}.`);
const frames = Math.max(4, Math.min(60, Math.round(Number(config.frames ?? 24))));
const fps = Math.max(4, Math.min(30, Math.round(Number(config.fps ?? 12))));
const seed = config.seed || `${config.platform || 'custom'}:${username.toLowerCase()}:${styles.join(',')}`;
const outputDir = config.outputDir || 'dist';
await fs.mkdir(outputDir, { recursive: true });

const options = { styles, power, seed, styleWeights: config.styleWeights, styleColors: config.styleColors };
const activeStyles = styles.filter((id) => (config.styleWeights?.[id] ?? 1) > 0);
const totalFrames = frames * Math.max(1, activeStyles.length);
const duration = totalFrames / fps;
const piece = createBreathingPiece(options, duration);
const animatedSvg = svg(piece, {
  dark: true,
  seconds: duration,
  fps,
  scale: 9,
  budget: false,
  label: `GitBreathing ASCII commit shower for ${username}`,
});
await fs.writeFile(path.join(outputDir, 'slash.svg'), animatedSvg, 'utf8');
await fs.writeFile(path.join(outputDir, 'slash.txt'), piece.default()(0), 'utf8');
await writeShowerPng(path.join(outputDir, 'slash.png'), options);
await writeShowerGif(path.join(outputDir, 'slash.gif'), options, frames, fps);

const metadata = {
  generator: 'GitBreathing',
  version: '1.1.0',
  username,
  platform: config.platform || 'custom',
  contributions,
  power: Number(power.toFixed(4)),
  styles,
  lineage: Object.fromEntries(styles.map((id) => [id, STYLES[id].parent])),
  resolution: { columns: piece.meta.cols, rows: piece.meta.rows },
  frames: totalFrames,
  framesPerStyle: frames,
  fps,
  seed,
  outputs: ['slash.svg', 'slash.gif', 'slash.png', 'slash.txt'],
};
await fs.writeFile(path.join(outputDir, 'metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);
console.log(`GitBreathing commit shower rendered ${styles.join(' + ')} for ${username}: ${contributions} contributions, ${Math.round(power * 100)}% power.`);
console.log(`Wrote ${path.join(outputDir, 'slash.svg')}, slash.gif, slash.png, slash.txt and metadata.json.`);
