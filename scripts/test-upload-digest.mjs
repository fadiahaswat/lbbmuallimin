import assert from 'node:assert/strict';
import { createMockBackend } from './mock-apps-script.mjs';
const mail=[], triggers=[];
let quota=10, fail=false, duringSend=null;
const {vmSandbox:g}=createMockBackend({
  MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:m=>{
    if(fail) throw Error('mail failed');
    mail.push(m); duringSend?.();
  }},
  ScriptApp:{getProjectTriggers:()=>triggers,newTrigger:name=>({timeBased:()=>({everyMinutes:n=>({
    create:()=>{ assert.equal(n,10);triggers.push({getHandlerFunction:()=>name}); }
  })})})}
});
const props=g.PropertiesService.getScriptProperties();
props.getKeys=()=>Object.keys(props.getProperties());
g.PropertiesService.getScriptProperties=()=>props;
g.LockService.getUserLock=()=>({tryLock:()=>true,releaseLock(){}});
const staff=['alpha','beta','other'].map(name=>({email:name+'@gmail.com',role:'admin'}));
g.rows_=()=>staff;
const team={id:'schoolA',schoolName:'SD Contoh A',roster:{danton:{photo:'old-url'}}};
const data='data:image/png;base64,AAAA';
const update={files:{recommendationLetter:{url:data}},roster:{pasukan:Array.from({length:21},()=>({photo:data,name:'private-name'})),danton:{photo:data}}};
const delta=g.participantUploads_(team,update);
assert.equal(delta.length,23);
assert.equal(g.participantUploads_(team,team).length,0);
for(const override of [{schoolName:'SD TESTING'},{regCode:'LBB27-SD-8S1P-UQRD'},{isDummy:true},{status:'rejected'}])
  assert.equal(g.participantUploads_({...team,...override},update).length,0);
g.queueParticipantUploads_(team,delta);
assert.equal(props.getKeys().length,0);
assert.throws(()=>g.enableUploadDigest());
props.setProperty('LBB_UPLOAD_ADMINS','alpha@gmail.com,beta@gmail.com');
g.enableUploadDigest();g.enableUploadDigest();
assert.equal(triggers.length,1);
g.sendUploadDigest();assert.equal(mail.length,0);
g.queueParticipantUploads_(team,delta);g.queueParticipantUploads_(team,delta);
assert.doesNotMatch(JSON.stringify(props.getProperties()),/private-name|base64|old-url/);
staff[1].disabled=true;g.sendUploadDigest();staff[1].disabled=false;
quota=1;g.sendUploadDigest();quota=10;
fail=true;assert.throws(()=>g.sendUploadDigest());fail=false;
assert.equal(mail.length,0);
duringSend=()=>g.queueParticipantUploads_(team,[{slot:'logo',label:'Logo sekolah',replace:true}]);
g.sendUploadDigest();duringSend=null;
assert.equal(mail[0].to,'alpha@gmail.com,beta@gmail.com');
assert.match(mail[0].body,/Foto anggota inti ditambahkan: 21/);
assert.match(mail[0].body,/Foto Danton diganti: 1/);
assert.match(mail[0].body,/Surat rekomendasi ditambahkan: 1/);
assert.doesNotMatch(mail[0].body,/private-name|base64|old-url|drive.google/);
g.sendUploadDigest();g.sendUploadDigest();
assert.equal(mail.length,2);
assert.match(mail[1].body,/Logo sekolah diganti/);
assert.doesNotMatch(mail[1].body,/Foto Danton/);
console.log('Upload digest: simulation passed, no external mail.');
