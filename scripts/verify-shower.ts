import assert from 'node:assert/strict';
import sharp from 'sharp';
import { IDS, STYLES } from '../src/styles';
import { createCommitShower, showerPalette, SHOWER_COLS, SHOWER_ROWS } from '../src/commit-shower';

const config = { styles: IDS, power: 0.72, seed: 'test' };
const draw = createCommitShower(config);
const colors = new Uint8Array(SHOWER_COLS * SHOWER_ROWS);
const palette = showerPalette(config);
assert.equal(draw(0, colors), draw(1));
assert.equal(draw(0.25), createCommitShower(config)(0.25));
assert.notEqual(draw(0), draw(0.03));

for (const [index, style] of IDS.entries()) {
  const frame = draw((index + 0.5) / IDS.length, colors);
  assert.match(frame, /^[ -~\n]+$/);
  assert.ok(frame.includes(STYLES[style].name.toUpperCase()));
  const rows = frame.split('\n');
  assert.equal(rows.length, SHOWER_ROWS);
  assert.ok(rows.every((row) => row.length === SHOWER_COLS));
  assert.ok(colors.every((color) => color < palette.length));
}
const water = { ...config, styles: ['water'] as ['water'] };
const calm = createCommitShower({ ...water, power: 0 })(0.2);
const shower = createCommitShower(water)(0.2);
assert.ok(shower.includes('o  _`>'));
assert.ok(shower.replace(/\s/g, '').length > calm.replace(/\s/g, '').length);
assert.equal(createCommitShower({ ...water, styleWeights: { water: 0 } })(0).trim(), '');
assert.equal(showerPalette({ ...water, styleColors: { water: ['#abc'] } })[IDS.indexOf('water') * 3], '#aabbcc');

for (const [asset, frames] of [['commit-shower', 24], ['breathing-styles', 18 * IDS.length]] as const) {
  const info = await sharp(`docs/preview/${asset}.gif`, { animated: true }).metadata();
  assert.equal(info.pages, frames);
  assert.equal(info.loop, 0);
}
console.log('Verified style order, ASCII frames, activity, colors, determinism and looping GIFs.');
