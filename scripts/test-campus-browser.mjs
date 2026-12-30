import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Gunakan Chrome terpasang dengan profil sementara, terpisah dari browser pengguna.
let server, browser;
try {
  let origin = process.env.MAP_TEST_ORIGIN;
  if (!origin) {
    server = await createServer({
      // File edits and dependency discovery must not reload the document mid-test.
      server: { host: '127.0.0.1', port: 5184, open: false, hmr: false, watch: null },
      cacheDir: 'node_modules/.vite-campus-test',
    });
    await server.listen();
    origin = server.resolvedUrls.local[0];
  }
  origin = new URL(origin).origin;
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }), headless: true });
  for (const [path, failures, width, height] of [
    ['/peta-3d', 0, 1280, 720],
    ['/?view=peta3d', 1, 390, 844],
    ['/peta-3d', Infinity, 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    let attempts = 0;
    page.setDefaultTimeout(45000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && /THREE\.|WebGL|ErrorBoundary caught/.test(message.text())) {
        errors.push(message.text());
      }
    });
    page.on('response', response => {
      if (response.request().resourceType() === 'script' && response.url().startsWith(origin + '/') && !response.ok()) {
        errors.push(response.status() + ' ' + response.url());
      }
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const campusModule = url.pathname === '/src/components/map3d/Kampus3DPrototype.jsx'
        || /^\/assets\/Kampus3DPrototype-[\w-]+\.js$/.test(url.pathname);
      if (campusModule && ++attempts <= failures) {
        return route.abort('connectionfailed');
      }
      return route.continue();
    });
    try {
      await page.goto(origin + path, { waitUntil: 'commit' });
      const fallback = page.getByText('Terjadi Gangguan Sistem', { exact: true });
      if (failures === Infinity) {
        await fallback.waitFor();
        assert.equal(attempts, 2, 'Kegagalan permanen harus berhenti setelah satu percobaan ulang');
      } else {
        const start = page.getByRole('button', { name: /Mulai Jelajah/i });
        await start.or(fallback).waitFor();
        assert.equal(await fallback.count(), 0, await page.locator('body').innerText());
        await page.locator('canvas').first().waitFor();
        await start.click();
        for (const mode of ['bahu', 'ikuti', 'udara']) {
          await page.getByTitle(new RegExp('^Kamera: ' + mode)).click();
        }
        await page.getByTitle(/^Kamera: dekat/).waitFor();
        if (process.env.MAP_SHOTS) {
          await page.waitForTimeout(1500);
          await page.screenshot({ path: process.env.MAP_SHOTS + '/dekat' + width + '.png' });
        }
        await page.keyboard.down('w');
        await page.keyboard.press('Space');
        await page.waitForTimeout(400);
        await page.keyboard.up('w');
        await page.getByTitle('Peta Besar (M)').click();
        await page.getByRole('button', { name: /Pos SMP\/MTs/i }).click();
        await page.getByRole('heading', { name: /Pos SMP\/MTs/i }).waitFor();
        // Exercise the outdoor HDR probes and near-water render in all presets.
        for (const mode of ['senja', 'malam', 'siang']) {
          await page.getByTitle(new RegExp('^Waktu: ' + mode)).waitFor();
          if (process.env.MAP_SHOTS) {
            await page.waitForTimeout(1200);
            await page.screenshot({ path: process.env.MAP_SHOTS + '/embung-' + mode + '-' + width + '.png' });
          }
          await page.getByTitle(new RegExp('^Waktu: ' + mode)).click();
        }
        await page.getByTitle(/^Waktu: senja/).waitFor();
        await page.getByTitle('Peta Besar (M)').click();
        await page.getByRole('button', { name: /Masjid Hajah Yuliana/i }).click();
        await page.getByRole('heading', { name: /Masjid Hajah Yuliana/i }).waitFor();
        assert.equal(await page.getByText('Denah Kampus', { exact: true }).count(), 0);
        if (width < 768) {
          const jump = await page.getByRole('button', { name: /Loncat/i }).boundingBox();
          const info = await page.getByRole('button', { name: 'Teleport', exact: true }).boundingBox();
          assert.ok(info.y + info.height < jump.y, 'Kartu menutupi tombol loncat');
        }
        await page.getByTitle('Peta Besar (M)').click();
        await page.getByRole('button', { name: /Tempat Transit Peserta/i }).click();
        await page.getByRole('radio', { name: 'Lt 2' }).click();
        await page.getByText('KM-CS', { exact: true }).waitFor();
        assert.equal(await page.getByText('Denah Kampus', { exact: true }).count(), 0);
        assert.equal(attempts, failures + 1);
        assert.deepEqual(errors, []);
      }
      console.log(path, width, 'OK, permintaan modul:', attempts);
    } catch (error) {
      console.error({ path, attempts, errors, text: (await page.locator('body').innerText()).slice(0, 600) });
      throw error;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server?.close();
}
