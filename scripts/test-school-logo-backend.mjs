import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createMockBackend } from './mock-apps-script.mjs';
const files = {};
let folders = 'verified-folder';
const props = new Map();
const reads = [];
const { vmSandbox: gs, mockSpreadsheet: db } = createMockBackend({
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'LBB_LOGO_READ_FOLDER_IDS' ? folders : k === 'LBB_GOOGLE_CLIENT_ID' ? 'test-client' : props.get(k) ?? null, setProperty: (k,v) => props.set(k,v), getProperties: () => Object.fromEntries(props), deleteProperty: k => props.delete(k) }) },
  DriveApp: { getFileById(id) { reads.push(id); if (!files[id]) throw Error('not found'); return files[id]; } },
  Utilities: { getUuid:()=>crypto.randomUUID(), base64Encode: bytes => Buffer.from(bytes).toString('base64'), DigestAlgorithm:{SHA_256:'sha256'}, Charset:{UTF_8:'utf8'}, computeDigest:(alg,value)=>crypto.createHash(alg).update(value).digest(), base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url') },
  UrlFetchApp: { fetch(url) {
    const token = new URL(url).searchParams.get('access_token');
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ email: token+'@example.invalid', audience: 'test-client', verified_email: true, expires_in: 30 }) };
  }},
});
const seed=(table,row)=>gs.upsertRecord(gs.getOrCreateSheet(db,table),row);
for (const role of ['admin','superadmin','juri']) seed('staff_access',{ id:role,role,email:role+'@example.invalid'});
const add = (id, logoId, options={}) => {
  seed('teams',{id, status:options.status || 'registered', file_logo_sekolah:'https://drive.google.com/file/d/'+logoId+'/view'});
  const folder=options.folder||'verified-folder';
  const blob={getContentType:()=>options.blobType||'image/png',getBytes:()=>options.bytes||[1,2,3]};
  files[logoId]={
    getParents:()=>{let read=false;return {hasNext:()=>!read,next:()=>{read=true;return {getId:()=>folder};}};},
    getMimeType:()=>options.mime||'image/png',
    isTrashed:()=>Boolean(options.trashed),
    getThumbnail:()=>options.noThumbnail?null:blob,
    getSize:()=>options.size||4,
    getBlob:()=>blob
  };
};
add('ok','valid_logo_id');
add('legacy','legacy_logo_id',{noThumbnail:true});
add('other','outside_logo_id',{folder:'unknown-folder'});
add('pdf','private_pdf_id',{mime:'application/pdf'});
add('huge','big_logo_id',{bytes:Array(300*1024).fill(0)});
add('rejected','rejected_logo_id',{status:'rejected'});
const query={action:'schoolLogoPreviews',teamIds:['ok','legacy','other','pdf','huge','rejected']};
const get=()=>JSON.parse(gs.doGet({parameter:query}).getContent());
const rawPost=(token,query,startSession=false)=>JSON.parse(gs.doPost({postData:{contents:JSON.stringify({action:'read',query,accessToken:token,startSession})}}).getContent());
const sessions = new Map();
for(const token of ['admin','superadmin','juri']) { const r=rawPost(token,{action:'getAll'},true); assert.equal(r.success,true); sessions.set(token,r.identity.appSession); }
const post=token=>rawPost(sessions.get(token)||token,query);
for(const result of [get(),post('juri'),post('participant')]) assert.equal(result.success,false);
assert.equal(reads.length,0,'Unauthorized requests must not read Drive');
const result=post('admin');
assert.equal(result.success,true);
assert.deepEqual(result.data,{ok:'data:image/png;base64,AQID',legacy:'data:image/png;base64,AQID'});
assert.equal(reads.includes('rejected_logo_id'),false);
assert.deepEqual(post('superadmin').data,result.data);
query.teamIds=['ok','legacy','other','pdf','huge','rejected','unknown'];
assert.equal(post('admin').success,false,'Maximum six ids');
query.teamIds=['not-a-real-team'];
assert.deepEqual(post('admin').data,{});
query.teamIds=['ok'];
folders='';
assert.equal(post('admin').success,false,'No implicit folder allowlist');
console.log('school-logo proxy: role, team ID, approved folder, MIME, size, legacy blob, rejected teams and missing config OK');
