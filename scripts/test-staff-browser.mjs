import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';

// Local fixtures exercise routing and lazy modules, without contacting the live spreadsheet.
const cases = [
  ['admin', 'admin', 'AdminDashboard'],
  ['juri', 'juri', 'JuryScoringApp'],
  ['penginput', 'juri', 'JuryScoringApp'],
  ['verifikator', 'rekap_nilai', 'RekapNilaiView'],
  ['finalisator', 'rekap_nilai', 'RekapNilaiView'],
  ['dp', 'dp', 'DaerahPersiapanView'],
  ['staging', 'staging', 'StagingDashboard'],
  ['checkin', 'checkin', 'BasecampCheckInView'],
  ['checkin', 'checkout', 'BasecampCheckOutView'],
  ['checkin', 'field_trial', 'FieldTrialView'],
  ['checkin', 'field_trial', 'FieldTrialView', 'draft'],
  ['superadmin', 'superadmin', 'SuperadminPanel'],
  ['superadmin', 'rab', 'RabFinanceView'],
  ['superadmin', 'staff_home', 'StaffHomeView'],
  ['superadmin', 'tm', 'TechnicalMeetingView'],
  ['peserta', 'tm', 'TechnicalMeetingView'],
  ['peserta', 'peserta_dashboard', 'ParticipantDashboard'],
  ['publik', 'field_trial', 'FieldTrialView'],
  ['admin', 'live_leaderboard', 'LiveLeaderboard'],
  ['superadmin', 'live_leaderboard', 'LiveLeaderboard'],
  ['juri', 'live_leaderboard', 'LiveLeaderboard'],
  ['peserta', 'live_leaderboard', 'LiveLeaderboard'],
  ['publik', 'live_leaderboard', 'LiveLeaderboard'],
  ['publik', 'admin', 'AuthModal'],
  ['peserta', 'juri', 'AuthModal'],
  ['juri', 'superadmin', 'AuthModal'],
  ['verifikator', 'rab', 'AuthModal'],
];

const outDir = process.env.STAFF_TEST_DIST;
if (outDir) cases.push(['verifikator','rekap_nilai','RekapNilaiView','stale-recap']);
const options = { host: '127.0.0.1', port: 5187, open: false };
let server, browser;
try {
  if (outDir) {
    server = await preview({ build: { outDir }, preview: options });
  } else {
    server = await createServer({
      server: { ...options, hmr: false, watch: null },
      cacheDir: 'node_modules/.vite-staff-test',
    });
    await server.listen();
  }
  const origin = server.resolvedUrls.local[0];
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }), headless: true });
  const failures = [];
  for (const [role, view, component, scenario] of cases) {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    const errors = [];
    const scripts = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.request().resourceType() !== 'script') return;
      scripts.push(new URL(response.url()).pathname.split('/').pop());
      if (!response.ok() || !response.headers()['content-type']?.includes('javascript')) {
        errors.push(response.status() + ' ' + response.url());
      }
    });
    page.on('requestfailed', request => {
      if (scenario === 'stale-recap' && request.url().includes('RekapNilaiView-') && request.failure()?.errorText === 'net::ERR_ABORTED') return;
      if (request.resourceType() === 'script' && request.url().startsWith(origin)) errors.push(request.url());
    });
    await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    let recapRequests = 0;
    if (scenario === 'stale-recap') {
      await page.route(origin + 'index.html?releaseCheck=*', route => route.fulfill({
        contentType:'text/html', body:'<script type="module" src="/assets/main-next1234.js"></script>'
      }));
      await page.route('**/assets/RekapNilaiView-*.js', route => ++recapRequests === 1
        ? route.fulfill({status:404,body:'Removed old build'}) : route.continue());
    }
    await page.addInitScript(({ role, view, scenario }) => {
      if (window.top !== window) return;
      const team = {
        id: 'test-01', schoolName: 'SMP Simulasi', jenjang: 'SMP',
        regCode: 'SIM-001', email: 'team@example.invalid', status: 'verified', files: {},
      };
      const user = { role, id: role, name: 'Simulasi ' + role, email: role + '@example.invalid' };
      if (role === 'peserta') {
        user.teamId = team.id;
        user.email = team.email;
        localStorage.setItem('lbb_muallimin_current_team_id_v5', team.id);
      }
      if (role !== 'publik') localStorage.setItem('lbb_muallimin_current_user_v4', JSON.stringify(user));
      if (view === 'superadmin' && role === 'superadmin') {
        const staff = ['superadmin','admin','checkin','dp','staging','juri','penginput','verifikator','finalisator']
          .map(r => ({ id:r, role:r, name:r, email:r+'@example.invalid', googleAvatar:'https://lh3.googleusercontent.com/example' }));
        localStorage.setItem('lbb_muallimin_users_v4', JSON.stringify(staff));
      }
      if (view === 'live_leaderboard') localStorage.setItem('lbb_localhost_scores_cleared','1');
      let fixture = [team];
      if (role === 'checkin') {
        fixture = [{...team, schoolName:'MIN 1 YOGYAKARTA', jenjang:'SD'}];
        localStorage.setItem('lbb_muallimin_settings_v10',JSON.stringify({
          trialSchedulePublished:scenario !== 'draft', trialScheduleRatifiedAt:scenario === 'draft' ? null : '2027-01-11T08:00:00.000Z',
          trialPlan:{SD:{slots:[team.id]},SMP:{slots:[]}}
        }));
      }
      if (['admin','staff_home','live_leaderboard'].includes(view) && ['admin','superadmin'].includes(role)) {
        fixture = ['SD','SMP'].flatMap(jenjang => Array.from({length: jenjang === 'SD' ? 9 : 18}, (_,i)=>({...team,jenjang,id:jenjang+i,schoolName:jenjang+' Simulasi '+i,status:'registered'})));
        if (view === 'staff_home') fixture.forEach((t,i) => {
          const file = {url:'https://example.invalid/test'};
          t.files = {schoolLogo:file,paymentProof:file,integrityPact:file,dantonCard:file,recommendationLetter:i%2 ? file : null};
        });
        fixture.push({...team,id:'fixture-testing',jenjang:'SD',schoolName:'SD TESTING'}, {...team,id:'fixture-rejected',jenjang:'SD',status:'rejected'});
        localStorage.setItem('lbb_muallimin_settings_v10', JSON.stringify({registrationOpen:false,quotaSD:18,quotaSMP:18}));
      }
      localStorage.setItem('lbb_muallimin_teams_v5', JSON.stringify(fixture));
      localStorage.setItem('lbb_muallimin_active_role_v3', role);
      localStorage.setItem('lbb_muallimin_active_view_v1', view);
    }, { role, view, scenario });
    try {
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      if (scenario === 'stale-recap') {
        await page.waitForResponse(r => r.url().includes('RekapNilaiView-') && r.ok(), {timeout:10000});
        assert.equal(recapRequests,2);
        assert.equal(errors.filter(e => e.startsWith('404 ') && e.includes('RekapNilaiView-')).length,1);
        errors.splice(errors.findIndex(e => e.startsWith('404 ') && e.includes('RekapNilaiView-')),1);
        await page.waitForFunction(() => !sessionStorage.getItem('lbb:rekap:release-retry'),null,{timeout:4000});
      }
      await page.waitForFunction(() => {
        const text = document.querySelector('#root')?.innerText.trim();
        return text && !/^memuat tampilan/i.test(text);
      }, null, { timeout: 15000 });
      if (component === 'AuthModal') {
        await page.getByRole('heading', { name:'Masuk Portal Tim' }).waitFor({timeout:6000});
        assert.deepEqual(await page.locator('meta[name="theme-color"]').evaluateAll(nodes => nodes.map(n=>n.content)), ['#080809']);
      }
      if (view === 'superadmin' && role === 'superadmin') {
        await page.getByText('Akun & Role Petugas', { exact:false }).first().click({timeout:5000});
        for (const width of [1366,390]) {
          await page.setViewportSize({width,height:840});
          const cells = page.locator('table tbody tr td:first-child');
          const icons = cells.locator('span[aria-hidden="true"] svg');
          await icons.first().waitFor({timeout:4000});
          assert.equal(await cells.locator('img').count(), 0);
          assert.equal(new Set(await icons.evaluateAll(nodes => nodes.map(n => n.innerHTML))).size, 9);
        }
      }
      if (role === 'checkin' && view === 'checkin') {
        await page.setViewportSize({width:390,height:844});
        const badge = page.locator('img[src*="school-logos-original"]').first();
        await badge.waitFor({timeout:4000});
        await badge.evaluate(img => img.decode());
        assert.equal(await page.getByText('Presensi UCL',{exact:true}).count(),0);
        await page.setViewportSize({width:1366,height:840});
        await page.getByText('Uji Coba Lapangan',{exact:true}).first().click({timeout:5000});
        await page.getByText('Pos Presensi Gladi',{exact:true}).first().waitFor({timeout:6000});
      }
      if (scenario === 'draft') {
        await page.getByText('Jadwal Gladi Belum Disahkan').waitFor({timeout:5000});
        assert.equal(await page.getByTitle('Check-In Peleton').count(),0);
      } else if (role === 'checkin' && view === 'field_trial') {
        await page.setViewportSize({width:390,height:844});
        assert.equal(await page.getByTitle('Edit Jam Manual / Catatan').count(),0);
        assert.doesNotMatch(await page.locator('body').innerText(),/Sinkron Hasil TM|Cabut Pengesahan|Sahkan & Terbitkan/i);
        await page.getByTitle('Check-In Peleton',{exact:true}).click({timeout:5000});
        await page.getByText('Di Lokasi',{exact:true}).first().click({timeout:5000});
        await page.getByTitle('Check-Out Peleton',{exact:true}).click({timeout:5000});
        await page.getByText('Selesai',{exact:true}).first().click({timeout:5000});
        await page.getByText(/^Selesai \(/).first().waitFor({timeout:5000});
      }
      const body = await page.locator('body').innerText();
      assert.ok(scripts.some(name => name === component + '.jsx' || name.startsWith(component + '-')), component);
      assert.doesNotMatch(body, /Terjadi Gangguan Sistem|Akses Ditolak/i);
      if (['admin', 'staff_home', 'rab'].includes(view) && ['admin', 'superadmin'].includes(role)) {
        if (view === 'staff_home') {
          await page.getByText('Berkas awal', {exact:true}).first().waitFor({state:'attached',timeout:6000});
          for (const width of [1366,390]) {
            await page.setViewportSize({width,height:840});
            const rows = page.locator('tr').filter({hasText:/Simulasi/});
            assert.equal(await rows.count(),27);
            await page.getByRole('button',{name:'Belum ada surat',exact:true}).click();
            assert.equal(await rows.count(),14);
            await page.getByRole('button',{name:'Hapus filter',exact:true}).click();
            assert.equal(await rows.count(),27);
            const visible = (await rows.allInnerTexts()).join(' ');
            assert.match(visible,/4\/4/);
            assert.match(visible,/belum diunggah/i);
            assert.match(visible,/sudah diunggah/i);
            assert.doesNotMatch(await page.locator('body').innerText(),/G1:|G2:/);
            await page.locator('button[title^="Filter SD"]').click({timeout:3000});
            await page.waitForFunction(()=>document.body.innerText.includes('Tampilkan semua'),null,{timeout:3000});
            assert.equal(await rows.count(),9);
            assert.doesNotMatch((await rows.allInnerTexts()).join(' '),/SMP Simulasi/);
            await page.getByText(/Tampilkan semua/).first().click({timeout:3000});
          }
        }
        const label = view === 'rab' ? 'semua nominal RAB' : 'nominal penerimaan';
        const show = page.getByRole('button', { name: 'Tampilkan ' + label });
        const hide = page.getByRole('button', { name: 'Sembunyikan ' + label });
        for (const width of [1366, 390]) {
          await page.setViewportSize({ width, height: 840 });
          await show.first().waitFor({ timeout: 5000 });
          assert.doesNotMatch(await page.locator('body').innerText(), /Rp\s*\d/);
          assert.equal(await page.locator('[title^="Rp"]').count(), 0);
          await show.first().click({ timeout: 5000 });
          assert.match(await page.locator('body').innerText(), /Rp\s*\d/);
          await hide.first().click({ timeout: 5000 });
          assert.doesNotMatch(await page.locator('body').innerText(), /Rp\s*\d/);
        }
        await show.first().click();
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
        await show.first().waitFor({ timeout: 5000 });
        await page.setViewportSize({ width: 1280, height: 720 });
      }
      if (view === 'tm' && role === 'superadmin') {
        for (const width of [1366,390]) {
          await page.setViewportSize({width, height:840});
          for (const [label,count,range] of [['SD / MI',9,'#05 – #09'],['SMP / MTs',18,'#06 – #10']]) {
            await page.getByLabel('Pilih Jenjang Undian Technical Meeting').getByText(label,{exact:true}).first().click({timeout:10000});
            await page.getByText(range+' Pasukan Upacara').waitFor({timeout:5000});
            assert.equal(await page.getByText('Slot kosong',{exact:true}).count(),count);
            assert.equal(await page.getByText('★ Upacara',{exact:true}).count(),5);
          }
        }
      }
      if (['admin','staff_home'].includes(view) && ['admin','superadmin'].includes(role)) {
        for (const width of [1366,390]) {
          await page.setViewportSize({width,height:840});
          const text = await page.locator('body').innerText();
          assert.match(text,/0?9\s*\/\s*0?9/);
          assert.match(text,/18\s*\/\s*18/);
          assert.match(text,/Pendaftaran Ditutup/i);
          assert.doesNotMatch(text,/Sisa 9 slot/i);
          if (view === 'staff_home') assert.match(text,/27\s*\/\s*27/);
        }
      }
      if (view === 'live_leaderboard') {
        const waiting = page.getByText(/Menunggu hasil penilaian/i);
        if (['admin','superadmin'].includes(role)) {
          for (const width of [1366,390]) {
            await page.setViewportSize({width,height:970});
            for (const [label,count] of [['SD / MI (9)',9],['SMP / MTs (18)',18]]) {
              await page.getByText(label,{exact:true}).first().click({timeout:4500});
              await waiting.waitFor({timeout:4500});
              const text = await page.locator('body').innerText();
              assert.ok(text.includes(count+' peleton terdaftar'));
              if (width >= 768) assert.ok(text.includes('0/'+count));
              assert.doesNotMatch(text,/SD Simulasi|SMP Simulasi|SD TESTING/i);
              assert.equal(await page.getByText('Belum Ada Juara',{exact:true}).count(),6);
              for (const rank of [1,2,3]) {
                assert.equal(await page.getByText('HARAPAN '+rank,{exact:true}).count(),1);
              }
            }
          }
          await page.getByText('Danton',{exact:true}).first().click({timeout:4500});
          assert.equal(await page.getByText('Belum Ada Juara',{exact:true}).count(),3);
          await page.getByText('Juara Umum',{exact:true}).first().click({timeout:4500});
          assert.equal(await page.getByText('Belum Ada Juara',{exact:true}).count(),1);
          await page.getByText('Tabel',{exact:true}).first().click({timeout:4500});
          assert.equal(await waiting.count(),0);
        } else {
          assert.equal(await waiting.count(),0);
        }
      }
      assert.deepEqual(errors, []);
      console.log(role, view, component, 'OK');
    } catch (error) {
      failures.push({ role, view, errors, error: error.message, text: (await page.locator('body').innerText()).slice(0, 160) });
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  await server?.close();
}
