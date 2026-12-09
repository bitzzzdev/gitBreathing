import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const addr = server.httpServer.address();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', acceptDownloads: true });
  await page.goto(`http://127.0.0.1:${addr.port}/`);
  const select = page.getByLabel('Art mode');
  assert.equal(await select.inputValue(), 'pixel');
  const canvas = page.getByRole('img', { name: 'Pixel art breathing style preview' });
  await canvas.waitFor();
  const footprint = () => {
    const canvas = document.querySelector('.pixel-preview');
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    if (data[3] !== 0) return -1;
    return data.reduce((total, value, i) => total + Number(i % 4 === 3 && value > 0), 0);
  };
  const slider = page.getByLabel('Contribution total');
  await slider.press('Home');
  await page.waitForFunction(footprint);
  const compact = await page.evaluate(footprint);
  assert.ok(compact > 0);
  await slider.press('End');
  await page.waitForFunction(({ minimum }) => {
    const canvas = document.querySelector('.pixel-preview');
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return data[3] === 0 && data.reduce((total, value, i) => total + Number(i % 4 === 3 && value > 0), 0) >= minimum;
  }, { minimum: compact * 3 });
  await select.selectOption('ascii');
  await page.locator('.art-stage [aria-label="Animated GitBreathing ASCII slash preview"]').waitFor();
  assert.equal(await canvas.count(), 0);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Export README configuration/ }).click(),
  ]);
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.equal(JSON.parse(Buffer.concat(chunks)).artMode, 'ascii');
  await select.selectOption('pixel');
  await canvas.waitFor();
  console.log('Browser verified pixel default, ASCII selection, configuration export and return to pixel.');
} finally {
  await browser.close();
  await server.close();
}
