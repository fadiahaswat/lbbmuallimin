import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const server = await createServer({server:{host:'127.0.0.1',port:5191,open:false,hmr:false,watch:null},cacheDir:'node_modules/.vite-logo-test'});
await server.listen();
let browser;
try {
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']}:{channel:'chrome',headless:true});
  const origin=server.resolvedUrls.local[0];
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const seen=[];
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY6IAAAAASUVORK5CYII=','base64');
  await page.route('**/*', route=>{
    let url=route.request().url();
    if(url.startsWith(origin)) return route.continue();
    if(url.includes('logo_test_direct')) {
      seen.push(url); return route.fulfill({contentType:'image/png',body:png});
    }
    if(url.includes('logo_test_fallback')) {
      seen.push(url); return url.startsWith('https://lh3.') ? route.abort() : route.fulfill({contentType:'image/png',body:png});
    }
    if(url.includes('logo_test_missing')) seen.push(url);
    return route.abort();
  });
  await page.addInitScript(()=>{
    if(window.top!==window) return;
    const teams=['direct','fallback','missing'].map((suffix,index)=>({
      id:'test-'+suffix, schoolName:'SD MUHAMMADIYAH JOGOKARIYAN '+suffix.toUpperCase(), jenjang:'SD',
      regCode:'LBB27-SD-TEST-000'+index, status:'registered', waNumber:'08000000000',
      files:{schoolLogo:{url:'https://drive.google.com/file/d/logo_test_'+suffix+'/view'}}
    }));
    localStorage.setItem('lbb_muallimin_current_user_v4',JSON.stringify({id:'admin',role:'superadmin',email:'admin@example.invalid',name:'Simulasi'}));
    localStorage.setItem('lbb_muallimin_teams_v5',JSON.stringify(teams));
    localStorage.setItem('lbb_muallimin_active_role_v3','superadmin');
    localStorage.setItem('lbb_muallimin_active_view_v1','staff_home');
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Pendaftar & Kelengkapan Berkas'}).waitFor({timeout:20000});
  const row=page.locator('tbody tr').filter({hasText:'SD MUHAMMADIYAH JOGOKARIYAN DIRECT'});
  await row.waitFor();
  const summary=await row.evaluate(el=>{
    const text=el.querySelector('p');
    const ch=text.firstChild;
    const word='MUHAMMADIYAH', index=ch.textContent.indexOf(word);
    const tops=[];
    for(let i=index;i<index+word.length;i++){
      const range=document.createRange();range.setStart(ch,i);range.setEnd(ch,i+1);tops.push(range.getBoundingClientRect().top);
    }
    return {wordLines:new Set(tops).size,display:getComputedStyle(el).display,scroll:document.documentElement.scrollWidth,viewport:innerWidth};
  });
  assert.equal(summary.wordLines,1,'Long school word must not split');
  assert.equal(summary.display,'grid','Mobile row renders as two-row grid');
  assert.ok(summary.scroll<=summary.viewport+1,'No horizontal page overflow');
  await page.waitForFunction(()=>[...document.querySelectorAll('tbody tr')].filter(r=>r.innerText.includes('DIRECT')||r.innerText.includes('FALLBACK')).every(r=>r.querySelector('img')?.naturalWidth>0),null,{timeout:20000});
  const missing=page.locator('tbody tr').filter({hasText:'JOGOKARIYAN MISSING'});
  await missing.locator('[aria-label="Logo sekolah tidak tersedia"]').waitFor({timeout:20000});
  assert.ok(seen.find(u=>u.startsWith('https://lh3.')&&u.includes('logo_test_direct')));
  assert.equal(new Set(seen.filter(u=>u.includes('logo_test_missing'))).size,3,'All 3 distinct candidates tried');
  assert.ok(seen.filter(u=>u.includes('logo_test_missing')).length<=6,'No unbounded retry loop');
  assert.ok(seen.find(u=>u.startsWith('https://drive.google.com/thumbnail')&&u.includes('logo_test_fallback')));
  if(process.env.LOGO_TEST_SCREENSHOT) await page.screenshot({path:process.env.LOGO_TEST_SCREENSHOT,fullPage:true});
  await page.setViewportSize({width:1280,height:800});
  assert.equal(await row.evaluate(el=>getComputedStyle(el).display),'table-row','Desktop table retained');
  console.log('mobile 390px logo direct/fallback/missing, word wrap, page overflow and desktop table OK');
} finally {
  await browser?.close();
  await server.close();
}
