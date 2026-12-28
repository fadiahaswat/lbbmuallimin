import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createMockBackend} from './mock-apps-script.mjs';

const hash=x=>crypto.createHash('sha256').update(Buffer.from(x)).digest('hex');
const team={id:'TEAM-SMP-1-ABCD',regCode:'LBB27-SMP-TEST-1234',schoolName:'Sekolah Simulasi Aman',jenjang:'SMP',email:'own@example.invalid',feeAmount:400108,status:'registered',paymentStatus:'paid'};
const approved={teamId:team.id,schoolName:team.schoolName,jenjang:team.jenjang,amount:400108,sourceFeeAmount:400108};
const filename='Kuitansi-'+team.regCode+'.pdf';
const pdf=Buffer.from('%PDF-1.4\nSynthetic test PDF. '+ 'x'.repeat(100));
const manifest=Buffer.from(JSON.stringify({version:1,receipts:{[team.regCode]:approved}}));
const archive=Buffer.from('synthetic zip body only');
const archiveManifest={version:1,receipts:{[team.regCode]:{...approved,fileName:filename,sha256:hash(pdf)}}};
const properties=new Map(Object.entries({LBB_SIGNED_RECEIPTS_ENABLED:'true',LBB_SIGNED_RECEIPTS_FOLDER_ID:'privateFolder-123456',LBB_SIGNED_RECEIPTS_MANIFEST_ID:'manifest-file-123456',LBB_SIGNED_RECEIPTS_MANIFEST_SHA256:hash(manifest),LBB_SIGNED_RECEIPTS_ZIP_ID:'archive-file-123456',LBB_SIGNED_RECEIPTS_ZIP_SHA256:hash(archive)}));
function blob(name,bytes){return{getName:()=>name,getBytes:()=>Array.from(bytes),getDataAsString:()=>Buffer.from(bytes).toString('utf8')}}
function setup(option={}) {
  const p=new Map(properties);
  if(option.disabled)p.set('LBB_SIGNED_RECEIPTS_ENABLED','false');
  if(option.manifestHashMismatch)p.set('LBB_SIGNED_RECEIPTS_MANIFEST_SHA256','0'.repeat(64));
  const reads=[];
  const app=createMockBackend({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>p.get(k)||null})},
    DriveApp:{Access:{PRIVATE:'private'},getFileById(id){
      reads.push(id);
      const bytes=id==='manifest-file-123456'?manifest:archive;
      return {getParents:()=>{let done=false;return{hasNext:()=>!done,next:()=>{done=true;return{getId:()=>option.wrongFolder?'wrong':'privateFolder-123456'}}}},isTrashed:()=>false,getMimeType:()=>id==='manifest-file-123456'?'application/json':'application/zip',getSharingAccess:()=>option.publicFile?'public':'private',getSize:()=>bytes.length,getOwner:()=>({getEmail:()=> 'owner@example.invalid'}),getEditors:()=>option.sharedEditor?[{getEmail:()=> 'other@example.invalid'}]:[],getViewers:()=>[],getBlob:()=>blob(id,bytes)};
    }},
    Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(alg,value)=>crypto.createHash(alg).update(typeof value==='string'?value:Buffer.from(value)).digest(),base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url'),base64Encode:bytes=>Buffer.from(bytes).toString('base64'),unzip:()=>[blob('manifest.json',Buffer.from(JSON.stringify(option.badArchive?{version:1,receipts:{}}:archiveManifest))),blob(filename,option.badPDF?Buffer.from('bad'):pdf)]}
  });
  const gs=app.vmSandbox;
  function read(t=team,actor={role:'peserta',email:team.email,sessionExpiresAt:Date.now()+60000},id=team.id){
    return JSON.parse(gs.readSignedRegistrationReceipt_({teamId:id},actor,[t]).getContent())
  }
  return{read,reads,gs}
}
let x=setup(); const result=x.read();assert.equal(result.success,true,result.error);assert.equal(result.data.fileName,filename);assert.equal(Buffer.from(result.data.base64,'base64').toString(),pdf.toString());assert.deepEqual(x.reads,['manifest-file-123456','archive-file-123456']);assert.equal(JSON.stringify(result).includes('archive-file-123456'),false);
for(const actor of [{role:'publik'},{role:'peserta',email:'other@example.invalid',sessionExpiresAt:Date.now()+60000},{role:'admin',email:team.email,sessionExpiresAt:Date.now()+60000},{role:'peserta',email:team.email,sessionExpiresAt:Date.now()-1},{role:'peserta',email:team.email}]){x=setup();assert.equal(x.read(team,actor).success,false);assert.equal(x.reads.length,0)}
for(const patch of [{status:'pending'},{status:'rejected'},{paymentStatus:'unverified'},{schoolName:'TESTING'},{email:'another@example.invalid'}]){x=setup();assert.equal(x.read({...team,...patch}).success,false);assert.equal(x.reads.length,0)}
for(const patch of [{schoolName:'Changed school'},{feeAmount:350108},{jenjang:'SD'}]){x=setup();assert.equal(x.read({...team,...patch}).success,false);assert.deepEqual(x.reads,['manifest-file-123456'])}
for(const option of [{disabled:true},{publicFile:true},{wrongFolder:true},{sharedEditor:true},{manifestHashMismatch:true},{badArchive:true},{badPDF:true}]){x=setup(option);assert.equal(x.read().success,false)}
x=setup();for(let n=0;n<4;n++)assert.equal(x.read().success,true);assert.equal(x.read().code,'RATE_LIMITED');
console.log('PASS: signed receipt identity+session+paid status; canonical identity and amount binding; private folder/sharing/checksum; archive integrity; rate limiting.');
