import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const outDir = process.env.STAFF_TEST_DIST || 'dist';
const server = await preview({build: {outDir}, preview:{host:'127.0.0.1',port:5194}});
let browser;
try {
  const local = server.resolvedUrls.local[0];
  const origin = 'https://app.example.invalid/';
  browser = await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'})});
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors = [], modules = [];
  const account = {email:'demo@example.invalid',name:'Simulasi',role:'admin',id:'test-admin'};
  let signedIn = false;
  const ticket='lbb_session_v2_'+'12345678-1234-1234-1234-123456789abc'.repeat(2);
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{
    if (r.request().resourceType() === 'script') {
      modules.push(r.url());
      if (!r.ok() || !r.headers()['content-type']?.includes('javascript')) errors.push(r.url());
    }
  });
  await page.route('**/*',async route=>{
    const req = route.request();
    const url = req.url();
    if (url.startsWith(origin)) {
      const response = await route.fetch({url:local+url.slice(origin.length)});
      return route.fulfill({response});
    }
    if (url.startsWith('https://accounts.google.com/gsi/client')) return route.fulfill({
      contentType:'application/javascript',
      body:"window.google={accounts:{oauth2:{initTokenClient:({callback})=>({requestAccessToken:()=>callback({access_token:'demo-token'})})}}}"
    });
    if(url.startsWith('https://www.googleapis.com/oauth2/v3/userinfo')) return route.fulfill({json:account});
    if(url.startsWith('https://script.google.com/') && req.method()==='POST') {
      const body = JSON.parse(req.postData());
      const auth = body.accessToken==='demo-token' || body.accessToken===ticket;
      if (auth) signedIn=true;
      return route.fulfill({json:{success:true,identity:auth?{...account,user:account,sessionExpiresAt:Date.now()+86400000,...(body.startSession?{appSession:ticket}:{})}:{role:'publik'},
        data:{teams:[],settings:[{}],staging:[],scores:[]}}});
    }
    return route.abort();
  });
  await page.goto(origin);
  await page.getByText('Lihat Rundown Lengkap Acara').waitFor();
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.match(csp,/script-src 'self'/);
  // Harmless local proof: an untrusted inline script must never execute.
  await page.evaluate(()=>{const s=document.createElement('script');s.textContent='window.__lbbInlineExecuted=true';document.head.appendChild(s);});
  assert.equal(await page.evaluate(()=>Boolean(window.__lbbInlineExecuted)),false);
  assert.ok(!modules.some(url=>/accounts.google|vendor-three|Kampus3D|html2canvas|AdminDashboard/.test(url)));
  await page.getByRole('button',{name:'Masuk',exact:true}).first().click();
  await page.waitForFunction(()=>Boolean(window.google?.accounts?.oauth2));
  await page.getByText('Masuk dengan Google',{exact:true}).first().click();
  await page.waitForFunction(()=>(sessionStorage.getItem('lbb_muallimin_active_role_v3')==='admin'||localStorage.getItem('lbb_muallimin_active_role_v3')==='admin'));
  await page.waitForFunction(()=>document.body.innerText.includes('Pendaftaran') || document.body.innerText.includes('PENDAFTARAN'));
  assert.ok(signedIn && modules.some(url=>url.includes('AdminDashboard')));
  await page.reload();
  await page.waitForFunction(()=>document.body.innerText.includes('Pendaftaran') || document.body.innerText.includes('PENDAFTARAN'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('lbb_muallimin_current_user_v4')),null);
  assert.deepEqual(errors,[]);
  console.log('Build produksi: beranda ringan, login Google simulasi dan pemulihan sesi admin OK');
} finally {
  await browser?.close();
  await server.close();
}
