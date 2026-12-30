import assert from 'node:assert/strict';
import { createMockBackend } from './mock-apps-script.mjs';
import { safeCsvCell } from '../src/utils/safeCsv.js';

let now = Date.parse('2026-12-30T05:00:00Z');
class TestDate extends Date { constructor(...a){ super(...(a.length?a:[now])); } static now(){return now;} }
let introspections=0, uploads=0, privateFolder=true;
const {vmSandbox:gs,mockSpreadsheet:db}=createMockBackend({
  Date:TestDate,
  UrlFetchApp:{fetch(){introspections++;return{getResponseCode:()=>401,getContentText:()=>''};}},
  DriveApp:{Access:{PRIVATE:'PRIVATE'},getFolderById(){return{getSharingAccess:()=>privateFolder?'PRIVATE':'ANYONE',
     createFile(){uploads++;return{getUrl:()=> 'https://drive.google.com/file/d/test123456/view'};}};}},
});
gs.PropertiesService.getScriptProperties().setProperty('LBB_GOOGLE_CLIENT_ID','synthetic-client');
gs.PropertiesService.getScriptProperties().setProperty('LBB_PRIVATE_UPLOAD_FOLDER_ID','synthetic-folder');
const post=(raw)=>JSON.parse(gs.doPost({postData:{contents:raw}}).getContent());
const normal = {action:'read',query:{action:'getAll'},accessToken:'synthetic-login'};
for (const raw of ['null','[]','"string"','{"action":"delete","id":{}}','{"action":"read","query":[],"accessToken":"synthetic-login"}','{"action":"read","query":{"__proto__":{"role":"superadmin"}},"accessToken":"synthetic-login"}','{"action":"read","query":{"constructor":{"prototype":{}}},"accessToken":"synthetic-login"}']) assert.equal(post(raw).success,false);
assert.equal(introspections,0,'formed invalid requests must not reach Google');
const nested={}; let cur=nested;for(let i=0;i<26;i++){cur.x={};cur=cur.x;}
assert.equal(post(JSON.stringify({...normal,query:nested})).success,false);
assert.equal(post(JSON.stringify({...normal,accessToken:'x'.repeat(2049)})).success,false);
assert.equal(post(JSON.stringify({...normal,accessToken:'lbb_session_v2_invalid'})).code,'SESSION_EXPIRED');
for(let i=0;i<40;i++) assert.equal(post(JSON.stringify(normal)).success,false);
assert.equal(post(JSON.stringify(normal)).code,'RATE_LIMITED');
assert.equal(introspections,40);
now+=61000;
assert.equal(post(JSON.stringify(normal)).code,'SESSION_EXPIRED');
assert.equal(introspections,41);

for(const text of ['=IMPORTXML("x")',' \t=1+1','+628123','-7','@SOMETHING']) assert.equal(gs.safeSpreadsheetCell_(text),"'"+text);
assert.equal(gs.safeSpreadsheetCell_(23),23);
assert.equal(gs.safeSpreadsheetCell_('SD Muhammadiyah'), 'SD Muhammadiyah');
const sheet=gs.getOrCreateSheet(db,'teams');
gs.upsertRecord(sheet,{id:'TEAM-TEST',schoolName:'=1+1'});
const row=sheet.grid[1]; assert.ok(row.includes("'=1+1"));
assert.equal(safeCsvCell('  =1+1'),"\"'  =1+1\"");
assert.equal(safeCsvCell('SD "Maju"'),'"SD ""Maju"""');

const png='data:image/png;base64,iVBORw0KGgoAAA==';
const pdf='data:application/pdf;base64,'+Buffer.from('%PDF-1.7\n').toString('base64');
const fake='data:image/png;base64,'+Buffer.from('<html>').toString('base64');
assert.throws(()=>gs.uploadBase64ToDrive(fake,'bad.png',null));
assert.throws(()=>gs.uploadBase64ToDrive('data:application/pdf;base64,PHNjcmlwdD4=','bad.pdf',null));
assert.equal(uploads,0);
assert.match(gs.uploadBase64ToDrive(png,'good.png',null),/^https:/);
assert.match(gs.uploadBase64ToDrive(pdf,'good.pdf',null),/^https:/);
privateFolder=false;
assert.throws(()=>gs.uploadBase64ToDrive(png,'bad.png',null));
assert.equal(uploads,2);
console.log('PASS: envelope/schema depth, prototype keys, login throttling, malformed ticket, formula injection/CSV, MIME signature and private-folder restrictions.');
