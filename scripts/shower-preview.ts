import fs from 'node:fs/promises';
import { IDS } from '../src/styles';
import { writeShowerGif } from './shower-gif';

await fs.mkdir('docs/preview', { recursive: true });
const options = { power: 0.72, seed: 'gitbreathing-readme' };
await writeShowerGif('docs/preview/commit-shower.gif', { ...options, styles: ['water'] }, 24, 12);
await writeShowerGif('docs/preview/breathing-styles.gif', { ...options, styles: IDS }, 18, 10);
