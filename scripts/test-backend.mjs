import assert from 'node:assert/strict';
import { createMockBackend } from './mock-apps-script.mjs';

// Dengan waktu tetap, tes jendela rilis tidak bergantung pada tanggal eksekusi.
let now = Date.parse('2027-01-24T02:00:00Z');
class TestDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const client = 'test-client';
const { vmSandbox: gs, mockSpreadsheet: db } = createMockBackend({
  Date: TestDate,
  PropertiesService: { getScriptProperties: () => ({ getProperty: key => key === 'LBB_GOOGLE_CLIENT_ID' ? client : null }) },
  UrlFetchApp: {
    fetch(url) {
      const token = new URL(url).searchParams.get('access_token');
      const info = {
        email: token + '@example.org', verified_email: token !== 'unverified',
        audience: token === 'other-app' ? 'unknown' : client,
        issued_to: token === 'wrong-issuer' ? 'unknown' : client,
        expires_in: token === 'expired' ? 0 : 300,
      };
      return { getResponseCode: () => token === 'invalid' ? 401 : 200, getContentText: () => JSON.stringify(info) };
    },
  },
});
function seed(table, row) {
  gs.upsertRecord(gs.getOrCreateSheet(db, table), row);
}
function get(parameter) { return JSON.parse(gs.doGet({ parameter }).getContent()); }
function post(accessToken, payload) {
  return JSON.parse(gs.doPost({ postData: { contents: JSON.stringify({ accessToken, ...payload }) } }).getContent());
}
const read = (token, query) => post(token, { action: 'read', query });
const write = (token, table, data) => post(token, { action: 'upsert', table, data });
function ok(result) { assert.equal(result.success, true, result.error); return result; }
function denied(result) { assert.equal(result.success, false); }

for (const role of ['admin','superadmin','penginput','verifikator','finalisator','juri','dp','checkin','staging']) {
  seed('staff_access', { id: role, role, email: role + '@example.org' });
}
seed('staff_access', { id: 'disabled', role: 'admin', disabled: true, email: 'disabled@example.org' });
const all = { action: 'getAll', includeSecretScores: true };
for (const token of ['invalid','expired','unverified','other-app','wrong-issuer']) {
  assert.equal(read(token, all).code, 'SESSION_EXPIRED');
}
assert.equal(ok(get(all)).identity.role, 'publik');
assert.equal(ok(read('owner', all)).identity.role, 'peserta');
assert.equal(ok(read('disabled', all)).identity.role, 'peserta');
assert.equal(ok(read('juri', all)).identity.role, 'juri');
denied(get({ table: 'staff_access' }));
denied(get({ table: 'scores' }));
denied(get({ action: 'checkEmail' }));
denied(post('owner', { action: 'delete', table: 'teams', id: 'test' }));
denied(post('owner', { action: 'bulkSync', table: 'teams', data: [] }));
denied(write('owner', 'users', { id: 'owner', role: 'superadmin' }));
denied(write('admin', 'staff_access', {}));
denied(write('juri', 'settings', {}));
console.log('Identitas Google, peran dan akses tabel OK');

const settings = { id: 'config', registrationOpen: true, quotaSD: 2, quotaSMP: 1, internalNote: 'private' };
const team = { id: 'TEAM-SD-1-AAAA', regCode: 'LBB27-SD-ABCD-0001', schoolName: 'SD Simulasi',
  jenjang: 'SD', email: 'owner@example.org', waNumber: 'private', files: Object.fromEntries(['officialKtp','schoolLogo','dantonCard','paymentProof','integrityPact'].map(k => [k,{url:'private'}])),
  status: 'verified', paymentStatus: 'paid' };
const other = { ...team, email: 'second@example.org', regCode: 'LBB27-SD-ABCD-0002', id: 'TEAM-SD-2-BBBB' };
ok(write('admin','settings', { ...settings, registrationOpen: false }));
denied(write('owner','teams',team));
ok(write('admin','settings',settings));
denied(write(null,'teams',team));
denied(write('second','teams',team));
denied(write('owner','teams',{...team,files:{}}));
ok(write('owner','teams',team));
const mine = ok(read('owner',all)).data.teams[0];
assert.equal(mine.status, 'pending');
assert.equal(mine.paymentStatus, 'unverified');
assert.equal(mine.email, team.email);
denied(write('owner','teams',{ ...other, email:team.email }));
denied(write('second','teams',{ ...other, regCode:team.regCode }));
denied(write('second','teams',{ ...other, id:team.id }));
assert.equal(ok(read('second',{ action:'checkEmail',email:team.email })).isRegistered,false);
assert.equal(ok(read('owner',{ action:'checkEmail' })).isRegistered,true);
ok(write('second','teams',other));
const full = write('third','teams',{ ...team, id:'TEAM-SD-3-CCCC', regCode:'LBB27-SD-ABCD-0003',email:'third@example.org' });
denied(full);
assert.match(full.error,/kuota/i);
assert.equal(ok(get(all)).data.teams.length,2);
const qr = regCode => get({ action: 'registrationStatus',regCode });
denied(qr('DEMO'));
assert.equal(ok(qr('LBB27-SD-ABCD-ABCD')).data,null);
const status = ok(qr(team.regCode)).data;
assert.equal(status.status,'pending');
assert.equal(status.schoolName,team.schoolName);
for (const row of [status,ok(get(all)).data.teams[0],ok(read('second',all)).data.teams[0]]) {
  for (const field of ['email','waNumber','files','file_ktp_official','roster']) assert.equal(Object.hasOwn(row,field),false);
}
assert.doesNotMatch(JSON.stringify(get(all)),/private|LBB27-SD/);
console.log('Pendaftaran, duplikasi, kuota, status QR dan data pribadi OK');

const id = team.id;
const score = { id, teamId:id, status:'draft', nilaiMurniPeleton:1000, nilaiMurniDanton:200,
  danton:{rubricScores:{materi:195,vokal:189}}, penalties:{ kotakDantonCount:2 }, finalScore:1180, notes:'private' };
const verified = { ...score, status:'verified', finalScore:9999 };
const finalized = { ...verified, status:'finalized' };
const ownScore = { action:'getTeamScore',teamId:id,email:team.email };
denied(write('owner','scores',score));
denied(write('juri','scores',finalized));
ok(write('admin','settings',{scoringOpen:false}));
denied(write('penginput','scores',score));
ok(write('admin','settings',{scoringOpen:true}));
ok(write('penginput','scores',score));
denied(write('finalisator','scores',finalized));
ok(write('dp','scores',{ ...score, finalScore:9999, penalties:{personelKurang:true,kotakDantonCount:0} }));
const draft = ok(read('juri',all)).data.scores[0];
assert.equal(draft.finalScore,1105);
assert.equal(draft.penalties.dantonPenalty,20);
assert.equal(ok(read('juri',{action:'getAll'})).data.scores,undefined);
assert.equal(ok(read('owner',all)).data.scores,undefined);
denied(get(ownScore));
denied(read('second',ownScore));
assert.equal(ok(read('owner',ownScore)).data,null);
ok(write('verifikator','scores',verified));
ok(write('finalisator','scores',finalized));
for (const role of ['juri','verifikator','penginput','dp','finalisator']) denied(write(role,'scores',score));
const locked = ok(read('juri',all)).data.scores[0];
assert.equal(locked.isLocked,true);
assert.equal(locked.finalScore,1105);
ok(write('staging','staging',{id,teamId:id,stage:'finished',finishedAt:new TestDate().toISOString()}));
now += 3599999;
assert.equal(ok(read('owner',ownScore)).data,null);
now++;
const released = ok(read('owner',ownScore));
assert.equal(released.data.finalScore,1105);
assert.equal(released.data.notes,undefined);
for (const table of ['teams','scores','staging']) denied(post('admin',{ action:'delete',table,id }));
const roster = {pasukan:Array.from({length:21}, (_,i) => ({ name:'Anggota ' + i }))};
for (let i=0; i<2; i++) ok(write('owner','teams',{...team,roster}));
assert.equal(gs.readSheetData(db.getSheetByName('team_roster')).length,21);
assert.equal(released.canShowRank,false);
ok(write('penginput','scores',{ ...score,id:other.id,teamId:other.id }));
ok(write('checkin','settings',{basecampPublished:true, quotaSD:800}));
ok(write('finalisator','settings',{ announcementPublished:true, quotaSD:999 }));
assert.equal(ok(get(all)).data.settings[0].quotaSD,2);
const announced = ok(get(all));
assert.equal(announced.data.scores.length,1);
assert.equal(announced.data.scores[0].finalScore,1105);
assert.equal(announced.data.scores[0].danton.rubricScores.materi,195);
assert.doesNotMatch(JSON.stringify(announced),/private/);
assert.equal(ok(read('owner',ownScore)).canShowRank,true);
assert.equal(ok(read('second',{...ownScore,teamId:other.id})).data,null);
console.log('Input, verifikasi, pengesahan, penguncian, rilis 1 jam dan pengumuman OK');
