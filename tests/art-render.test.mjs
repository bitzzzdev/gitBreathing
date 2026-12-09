import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

test('render CLI exports looping pixel and ASCII art from the same settings', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gitbreathing-art-'));
  const outputDir = path.join(dir, 'output');
  const configPath = path.join(dir, 'config.json');
  const styles = ['water', 'sun', 'moon', 'flame', 'thunder', 'wind', 'stone', 'insect', 'serpent', 'flower', 'love', 'sound', 'beast', 'mist'];
  async function render(overrides = {}, contributions = '1200') {
    await writeFile(configPath, JSON.stringify({ username: 'pixel-fixture', outputDir, styles, frames: 4, ...overrides }));
    return spawnSync('npm', ['run', 'render'], {
      encoding: 'utf8', env: { ...process.env, GITBREATHING_CONFIG: configPath, CONTRIBUTIONS: contributions },
    });
  }
  const read = (name) => readFile(path.join(outputDir, name));
  try {
    const result = await render();
    assert.equal(result.status, 0, result.stderr);
    const meta = JSON.parse(await read('metadata.json'));
    assert.equal(meta.artMode, 'pixel');
    assert.deepEqual(meta.styles, styles);
    assert.equal(meta.frames, 56);
    assert.deepEqual(meta.resolution, { columns: 160, rows: 80 });
    const gif = await read('slash.gif');
    const info = await sharp(gif, { animated: true }).metadata();
    assert.equal(info.pages, meta.frames);
    assert.equal(info.loop, 0);
    assert.equal(info.width, 480);
    assert.equal(info.pageHeight, 240);
    assert.match((await read('slash.svg')).toString(), /shape-rendering="crispEdges"/);
    assert.equal(info.hasAlpha, true);
    const decoded = await sharp(gif, { animated: true }).ensureAlpha().raw().toBuffer();
    const stride = info.width * info.pageHeight * 4;
    for (let frame = 0; frame < info.pages; frame++) assert.equal(decoded[frame * stride + 3], 0);
    const svgPixels = await sharp(await read('slash.svg')).ensureAlpha().raw().toBuffer();
    assert.equal(svgPixels[3], 0);

    const footprint = async () => {
      const { data, info } = await sharp(await read('slash.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let left = info.width;
      let right = 0;
      let occupied = 0;
      assert.equal(data[3], 0);
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue;
        const x = ((i - 3) / 4) % info.width;
        left = Math.min(left, x);
        right = Math.max(right, x);
        occupied++;
      }
      return { width: right - left + 1, occupied };
    };
    const low = await render({ styles: ['water'] }, '50');
    assert.equal(low.status, 0, low.stderr);
    const compact = await footprint();
    const high = await render({ styles: ['water'] }, '5000');
    assert.equal(high.status, 0, high.stderr);
    const expanded = await footprint();
    assert.ok(compact.occupied > 0);
    assert.ok(expanded.width >= compact.width * 1.7, JSON.stringify({ compact, expanded }));
    assert.ok(expanded.occupied >= compact.occupied * 4, JSON.stringify({ compact, expanded }));
    const same = await render();
    assert.equal(same.status, 0, same.stderr);
    assert.deepEqual(await read('slash.gif'), gif);

    const ascii = await render({ artMode: 'ascii', styles: ['water', 'mist'], styleWeights: { mist: 0 } });
    assert.equal(ascii.status, 0, ascii.stderr);
    const asciiMeta = JSON.parse(await read('metadata.json'));
    assert.equal(asciiMeta.artMode, 'ascii');
    assert.equal(asciiMeta.frames, 4);
    assert.match((await read('slash.txt')).toString(), /WATER BREATHING/);
    assert.equal((await sharp(await read('slash.gif'), { animated: true }).metadata()).pages, 4);
    const pixel = await render({ artMode: 'pixel', styles: ['water'] });
    assert.equal(pixel.status, 0, pixel.stderr);
    await assert.rejects(read('slash.txt'), { code: 'ENOENT' });
    const invalid = await render({ artMode: 'invalid' });
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /artMode must be pixel or ascii/);
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
});
