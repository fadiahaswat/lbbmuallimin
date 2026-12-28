import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import fs from 'node:fs/promises';
const originPort = 5196;
const server = await createServer({server:{host:'127.0.0.1',port:originPort,hmr:false,watch:null},cacheDir:'node_modules/.vite-receipt-test',define:{'import.meta.env.VITE_APPS_SCRIPT_URL':JSON.stringify('https://script.google.com/mock')}});
const ticket='lbb_session_v2_'+'a'.repeat(72);
const team={id:'fixture-smp',email:'team@example.invalid',schoolName:'SMP Contoh Peserta',jenjang:'SMP',regCode:'LBB27-SMP-ABCD-1234',status:'registered',paymentStatus:'paid',feeAmount:400108,registeredAt:'2026-11-28T10:00:00+07:00',files:{}};
let browser;
try {
  await server.listen();
  const origin=server.resolvedUrls.local[0];
  browser=await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'}),args:['--no-sandbox'],headless:true});
  for (const width of [390,1366]) {
    const page=await browser.newPage({viewport:{width,height:844},acceptDownloads:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let fresh={...team};
    let requestCount=0;
    await page.route(url=>!url.href.startsWith(origin), async route=>{
      const req=route.request();
      if(req.url().startsWith('https://script.google.com/')&&req.method()==='POST') {
        const body=JSON.parse(req.postData());
        if(body.query?.action==='get' && body.query?.table==='teams'){
          assert.equal(body.accessToken,ticket);assert.equal(body.query.id,team.id);
          requestCount++;return route.fulfill({json:{success:true,data:[fresh]}});
        }
        if(body.query?.action==='getAll')return route.fulfill({json:{success:true,data:{teams:[team],settings:[{id:'competition_settings',registrationOpen:false}]},identity:{email:team.email,role:'peserta',sessionExpiresAt:Date.now()+86400000}}});
      }
      return route.abort();
    });
    await page.addInitScript(({team,ticket})=>{
      if(window.top!==window)return;
      localStorage.setItem('lbb_muallimin_current_team_id_v5',team.id);
      localStorage.setItem('lbb_muallimin_current_user_v4',JSON.stringify({role:'peserta',teamId:team.id,email:team.email,name:'Official Contoh'}));
      localStorage.setItem('lbb_muallimin_teams_v5',JSON.stringify([team]));
      localStorage.setItem('lbb_muallimin_active_role_v3','peserta');
      localStorage.setItem('lbb_muallimin_active_view_v1','peserta_dashboard');
      localStorage.setItem('lbb_participant_active_tab','documents');
      localStorage.setItem('lbb_app_session_v2',ticket);
    },{team,ticket});
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    const card=page.getByRole('region',{name:'Kuitansi pendaftaran'});
    await card.waitFor({timeout:30000});
    await card.getByText('Rp400.108 · Terverifikasi').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    const btn=card.getByRole('button',{name:'Cetak / Unduh Kuitansi PDF'});
    // server revocation has priority over cached paid state
    fresh={...team,paymentStatus:'unverified'};
    await btn.click();
    await card.getByRole('alert').getByText(/setelah pembayaran diverifikasi/).waitFor();
    fresh={...team,email:'other@example.invalid'};
    await btn.click();await card.getByRole('alert').getByText(/akun peleton/).waitFor();
    fresh={...team};
    const promised=page.waitForEvent('download',{timeout:30000});
    await btn.click();const pdf=await promised;
    assert.equal(pdf.suggestedFilename(),'Kuitansi-LBB-2027-LBB27-SMP-ABCD-1234.pdf');
    const path='/tmp/receipt-test-'+width+'.pdf';await pdf.saveAs(path);
    assert.ok((await fs.stat(path)).size>10000);
    assert.equal(requestCount,3);
    assert.deepEqual(errors,[]);
    await page.screenshot({path:'/tmp/receipt-portal-'+width+'.png',fullPage:false});
    console.log('participant receipt '+width+'px: PDF downloaded; stale/revoked and other-team payment blocked');
    await page.close();
  }
  for(const width of [390,1366]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    const errs=[];page.on('pageerror',err=>errs.push(err.message));
    await page.route(url=>!url.href.startsWith(origin),route=> {
      if(route.request().url().startsWith('https://script.google.com/'))return route.fulfill({json:{success:true,data:{teams:[],settings:[{id:'competition_settings',registrationOpen:false}],staging:[]},identity:{role:'publik'}}});
      return route.abort();
    });
    await page.goto(origin);
    const countdown=page.getByLabel('Hitung mundur menuju hari-H lomba');
    await countdown.waitFor({timeout:30000});
    for(const label of ['Hari','Jam','Menit','Detik'])await countdown.getByText(label,{exact:true}).waitFor();
    assert.equal(await countdown.getByText('Menuju Hari-H Lomba',{exact:true}).count(),0);
    assert.equal(await countdown.getByText(/Sedayu, Bantul/).count(),0);
    await page.screenshot({path:'/tmp/countdown-'+width+'.png'});
    const button=page.getByText('Masuk Portal Peserta',{exact:true}).first();
    await button.click();
    await page.getByRole('heading',{name:'Masuk Portal Tim'}).waitFor();
    const bg=await page.locator('main').evaluate(el=>getComputedStyle(el).backgroundColor);
    assert.equal(bg,'rgb(8, 8, 9)');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errs,[]);
    await page.screenshot({path:'/tmp/login-dark-'+width+'.png'});
    console.log('countdown and OLED login '+width+'px OK');
    await page.close();
  }
}finally{await browser?.close();await server.close();}
