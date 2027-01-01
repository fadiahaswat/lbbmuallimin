import assert from 'node:assert/strict';
import { createMockBackend } from './mock-apps-script.mjs';
const reads=[];
const {vmSandbox:gs,mockSpreadsheet:db}=createMockBackend({DriveApp:{
  getFileById(id) {
    reads.push(id);
    const mime = id==='invalid_mime_id'?'text/html':'image/png';
    return {getParents:()=>{let done=false;return {hasNext:()=>!done,next:()=>{done=true;return {getId:()=>id==='outside_file_id'?'outside':'private'}}}},
      getName:()=> 'synthetic.png',getMimeType:()=>mime,isTrashed:()=>false,getSize:()=>3,getBlob:()=>({getContentType:()=>mime,getBytes:()=>[1,2,3]})};
  }
}});
const props=gs.PropertiesService.getScriptProperties();
props.setProperty('LBB_PRIVATE_ATTACHMENT_FOLDER_IDS','private');
props.setProperty('LBB_PRIVATE_ATTACHMENT_REFS','true');
const url=id=>'https://drive.google.com/file/d/'+id+'/view';
const team={id:'TEAM-SD-1-AAAA',email:'owner@example.test',files:{dantonCard:{url:url('private_card_id')},paymentProof:{url:url('outside_file_id')},recommendationLetter:{url:url('invalid_mime_id')},integrityPact:{url:url('signature_file_id'),signatureUrl:url('signature_file_id')},schoolLogo:{url:url('school_logo_id')}},roster:{danton:{photo:url('private_photo_id')}}};
const other={id:'TEAM-SD-1-BBBB',email:'other@example.test',files:{dantonCard:{url:url('other_private_id')}}};
const actor=role=>({role,email:role==='peserta'?team.email:role+'@example.test'});
const read=(who,field,teamId=team.id,teams=[team,other])=>JSON.parse(gs.readTeamAttachment_({teamId,field},who,teams).getContent());
assert.equal(read({role:'publik'},'files.dantonCard.url').success,false);
assert.equal(read(actor('peserta'),'files.dantonCard.url',other.id).success,false);
assert.equal(read(actor('juri'),'files.dantonCard.url').success,false);
assert.equal(read(actor('admin'),'files.schoolLogo.url').success,false);
assert.equal(read(actor('admin'),'files.private_card_id.url').success,false);
assert.equal(reads.length,0);
assert.equal(read(actor('peserta'),'files.dantonCard.url').data.base64,'AQID');
assert.equal(read(actor('admin'),'files.integrityPact.signatureUrl').success,true);
assert.equal(read(actor('checkin'),'roster.danton.photo').success,true);
assert.equal(read(actor('admin'),'files.paymentProof.url').success,false);
assert.equal(read(actor('admin'),'files.recommendationLetter.url').success,false);
assert.equal(read(actor('admin'),'files.dantonCard.url',team.id,[team,{...other,files:team.files}]).success,false);
assert.equal(read(actor('admin'),'roster.danton.photo',team.id,[{...team,roster:{danton:{photo:{url:team.roster.danton.photo}}}},other]).success,true);
const projected=gs.projectPrivateAttachments_(team);
assert.match(projected.files.dantonCard.url,/^lbb-attachment:\/\//);
assert.equal(projected.files.schoolLogo.url,team.files.schoolLogo.url);
assert.doesNotMatch(JSON.stringify(projected),/private_card_id|private_photo_id|signature_file_id/);
assert.equal(gs.validateTeamAttachmentWrite_(projected,team).files.dantonCard.url,team.files.dantonCard.url);
assert.throws(()=>gs.validateTeamAttachmentWrite_({...team,files:{dantonCard:{url:other.files.dantonCard.url}}},team));
assert.throws(()=>gs.validateTeamAttachmentWrite_({...team,files:{schoolLogo:{url:team.files.dantonCard.url}}},team));
assert.throws(()=>gs.validateTeamAttachmentWrite_(other,null));
assert.throws(()=>gs.validateTeamAttachmentWrite_({...team,files:{dantonCard:{url:'lbb-attachment://'+other.id+'/files.dantonCard.url'}}},team));
const letter = {...team, files:{recommendationLetter:{url:url('valid_letter_id')}}};
for (const role of ['admin','superadmin','checkin','dp','juri','penginput','verifikator','finalisator']) {
  assert.equal(read(actor(role),'files.recommendationLetter.url',letter.id,[letter]).success,
    ['admin','superadmin'].includes(role));
}
props.deleteProperty('LBB_PRIVATE_ATTACHMENT_FOLDER_IDS');
assert.equal(read(actor('admin'),'files.dantonCard.url').success,false);
console.log('Private attachment gateway: owner/admin/roster roles, path, duplicate refs, folder, MIME, no arbitrary IDs, projection and write binding OK');
