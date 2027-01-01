import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {createMockBackend} from './mock-apps-script.mjs';
const cache=new Map();
const {vmSandbox:g}=createMockBackend({CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}});
const team={email:'mock@example.org',id:'tm123',schoolName:'SD A',status:'registered',jenjang:'SD',files:{},regCode:'LBB27-SD-XXXX-YYYY'};
g.rows_=(_,name)=>name==='teams'?[team]:[];
g.PropertiesService.getScriptProperties().setProperty('LBB_REMINDER_LINKS','true');
let link=g.reminderLink_(team).replace('lbb.tontimuallimin.com','portal.example.org');
const b=await chromium.launch({channel:'chrome'});
try{
for(let i of [0,1]){
 const page=await b.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
 page.on('pageerror',e=>console.log(e.message.slice(0,110)));
 let exchanges=0;
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url());
  if(u.hostname==='portal.example.org'){
    let f='dist'+(u.pathname==='/'?'/index.html':u.pathname);
    if(fs.existsSync(f))return r.fulfill({path:f});
  }
  if(u.hostname==='script.google.com'&&req.method()==='POST'){
    let data=req.postDataJSON();
    if(data.accessToken?.startsWith('lbb_form_'))exchanges++;
    if(data.action!=='read')throw Error('Unexpected write');
    const raw=g.doPost({postData:{contents:JSON.stringify(data)}}).getContent();
    return r.fulfill({body:raw,headers:{'access-control-allow-origin':'*','content-type':'application/json'}});
  }
  return r.abort();
 });
 await page.goto(link,{waitUntil:'domcontentloaded'});
 const label=i?'Masuk dengan Google':'Surat Tugas / Rekomendasi Kepala Sekolah';
 try{await page.getByText(label,{exact:false}).first().waitFor({timeout:8000});}
 catch(e){console.log((await page.locator('body').innerText()).slice(0,360),exchanges);throw Error('Missing '+label)}
 if(page.url().includes('lbb_form_')||exchanges!==1)throw Error('link processing');
 console.log('OK',label);
 await page.close()
}
}finally{await b.close()}
