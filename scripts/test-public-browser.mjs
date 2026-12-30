import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const code = 'LBB27-SMP-ABCD-1234';
const team = { schoolName: 'Sekolah Simulasi', regCode: code, jenjang: 'SMP', status: 'verified' };
const server = await createServer({
  server: { host: '127.0.0.1', port: 5191, hmr: false, watch: null },
  cacheDir: 'node_modules/.vite-public-test',
  define: { 'import.meta.env.VITE_APPS_SCRIPT_URL': JSON.stringify('https://script.google.com/mock') },
});
let browser;
try {
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }) });
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(35000);
    const errors = [];
    let offline = false;
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => {
      if (msg.type() === 'error' && /ErrorBoundary|dynamic.*import|module script/i.test(msg.text())) errors.push(msg.text());
    });
    page.on('response', r => {
      if (r.url().startsWith(origin) && r.request().resourceType() === 'script' &&
        (!r.ok() || !r.headers()['content-type']?.includes('javascript'))) errors.push(r.url());
    });
    page.on('requestfailed', r => {
      if (r.url().startsWith(origin) && r.resourceType() === 'script') errors.push(r.url());
    });
    await page.route(url => !url.href.startsWith(origin), route => {
      const req = route.request();
      if (req.url() === 'https://www.googleapis.com/oauth2/v3/userinfo') {
        return route.fulfill({ json: { name: 'Simulasi', email: 'simulasi@example.invalid', email_verified: true } });
      }
      if (req.url().startsWith('https://script.google.com/') && req.method() === 'POST') {
        const body = JSON.parse(req.postData());
        if (body.query?.action === 'registrationStatus') {
          if (body.accessToken) errors.push('Kredensial tidak diperlukan untuk cek status');
          if (offline) return route.abort();
          return route.fulfill({ json: { success: true, data: body.query.regCode === code ? team : null } });
        }
      }
      return route.abort();
    });
    const show = label => page.getByText(label, { exact: true }).first().waitFor();
    const click = label => page.getByText(label, { exact: true }).first().click();
    const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url());
    async function home() {
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await page.goto(origin);
      await show('Lihat Rundown Lengkap Acara');
      await fits();
    }
    try {
      await page.goto(origin + '?reg=DEMO');
      await show('Format kode tidak valid');
      await page.goto(origin + '?reg=LBB27-SD-ABCD-1234');
      await show('Kode pendaftaran tidak ditemukan');
      offline = true;
      await click('Periksa ulang');
      await show('Status belum dapat diperiksa');
      await page.goto(origin + '?reg=' + code);
      await show('Status belum dapat diperiksa');
      offline = false;
      await click('Periksa ulang');
      await show(team.schoolName);
      await page.getByAltText('QR Code ' + code).waitFor();
      await fits();
      await click('Masuk ke Portal Peserta');
      await show('Masuk Portal Tim');

      await home();
      await click('Cek Status Peleton');
      await page.getByLabel('Karakter kode ke-1').pressSequentially('ABCD1234');
      await show(team.schoolName);
      await click('SD / MI');
      await show('Kode pendaftaran tidak ditemukan');
      offline = true;
      await click('SMP / MTs');
      await show('Status belum dapat diperiksa');
      offline = false;
      await click('Periksa ulang');
      await show(team.schoolName);
      await fits();

      await home();
      await click('Lihat Rundown Lengkap Acara');
      await show('Rundown LBB Mu’allimin 2027');
      assert.equal(await page.getByText('Keluar akun').count(), 0);
      await fits();
      await click(width < 640 ? 'TM (11 Jan)' : 'Technical Meeting (11 Jan)');
      await show('Rundown Technical Meeting (TM) Peserta');
      await click('Kembali ke Beranda');
      await click('Pengumuman Juara');
      await page.getByText(/Hasil Lomba Belum Diumumkan/i).waitFor();

      await home();
      await click('Daftar Sekarang');
      await page.getByText(/Lanjut ke Danton/i).click();
      await show('Silakan pilih dan hubungkan Akun Google terlebih dahulu.');
      await page.evaluate(() => {
        window.google = { accounts: { oauth2: {
          initTokenClient: ({ callback }) => ({
            requestAccessToken: () => callback({ access_token: 'offline-simulation' }),
          }),
        } } };
      });
      await click('Pilih Akun Google');
      await show('Ganti Akun');
      await click('Tingkat SMP / MTs');
      await page.getByPlaceholder(/CONTOH: MTS/i).fill('SMP SIMULASI');
      await page.getByPlaceholder(/Jl. Letjen/i).fill('Alamat simulasi');
      const attach = async () => {
        const input = page.locator('input[type="file"]').first();
        await input.setInputFiles({ name: 'simulasi.png', mimeType: 'image/png',
          buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') });
      };
      await attach();
      await click('Heterogen');
      await page.getByText(/Lanjut ke Danton/i).click();
      await page.getByPlaceholder(/NAMA LENGKAP KOMANDAN/).fill('DANTON SIMULASI');
      await attach();
      await page.getByPlaceholder(/NAMA LENGKAP OFFICIAL/).fill('OFFICIAL SIMULASI');
      await page.locator('input[type="tel"]').fill('080000000000');
      await click('Lanjut ke Pembayaran & Pakta Integritas');
      await attach();
      await click('Tanda Tangani Pakta Integritas Online');
      const canvas = page.locator('canvas[width="500"][height="150"]');
      await canvas.hover({ position: { x: 40, y: 70 } });
      const { x, y } = await canvas.boundingBox();
      await page.mouse.down();
      await page.mouse.move(x + 100, y + 90, { steps: 8 });
      await page.mouse.up();
      await click('Simpan & Sahkan Pakta Integritas');
      await page.getByRole('checkbox').check();
      await click('Kirim Pendaftaran Peleton');
      await show('Pendaftaran Berhasil Dikirim!');
      assert.deepEqual(errors, []);
      console.log('Alur publik ' + width + 'px OK');
    } catch (err) {
      console.error(errors, (await page.innerText('body')).slice(0, 850));
      throw err;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
