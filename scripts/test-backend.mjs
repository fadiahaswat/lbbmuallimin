import assert from 'node:assert/strict';
import { createMockBackend } from './mock-apps-script.mjs';

// Dengan waktu tetap, tes jendela rilis tidak bergantung pada tanggal eksekusi.
let now = Date.parse('2027-01-24T02:00:00Z');
class TestDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}
const client = 'test-client';
const properties = new Map([['LBB_GOOGLE_CLIENT_ID', client]]);
const { vmSandbox: gs, mockSpreadsheet: db } = createMockBackend({
  Date: TestDate,
  PropertiesService: { getScriptProperties: () => ({ getProperty: key => properties.get(key) ?? null, setProperty: (k,v) => properties.set(k,v), getProperties: () => Object.fromEntries(properties), deleteProperty: key => properties.delete(key) }) },
  UrlFetchApp: {
    fetch(url) {
      const token = new URL(url).searchParams.get('access_token');
      const info = {
        email: token.split('|')[0] + '@example.org', verified_email: token !== 'unverified',
        audience: token === 'other-app' ? 'unknown' : client,
        issued_to: token === 'wrong-issuer' ? 'unknown' : client,
        expires_in: token === 'expired' ? 0 : 3600,
      };
      return { getResponseCode: () => token === 'invalid' ? 401 : 200, getContentText: () => JSON.stringify(info) };
    },
  },
});
function seed(table, row) {
  gs.upsertRecord(gs.getOrCreateSheet(db, table), row);
}
function get(parameter) { return JSON.parse(gs.doGet({ parameter }).getContent()); }
function rawPost(accessToken, payload) {
  return JSON.parse(gs.doPost({ postData: { contents: JSON.stringify({ accessToken, ...payload }) } }).getContent());
}
const staffRoles = ['admin','superadmin','penginput','verifikator','finalisator','juri','dp','checkin','staging'];
const sessions = new Map();
function post(accessToken, payload) {
  if (staffRoles.includes(accessToken)) {
    accessToken += '|' + Math.floor(now / 1800000);
    if (!sessions.has(accessToken)) {
      const started = rawPost(accessToken, {action:'read', query:{action:'getAll'}, startSession:true});
      assert.equal(started.success, true, started.error);
      sessions.set(accessToken, started.identity.appSession);
    }
    accessToken = sessions.get(accessToken);
  }
  return rawPost(accessToken, payload);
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
denied(read('disabled', all));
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
  jenjang: 'SD', email: 'owner@example.org', waNumber: 'private', files: Object.fromEntries(['officialKtp','schoolLogo','dantonCard','paymentProof','integrityPact'].map(k => [k,{url:'data:image/png;base64,iVBORw0KGgoAAA=='}])),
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
const eventTestNow=now;
now=Date.parse('2027-01-10T23:59:59.999+07:00');
for (let i=0; i<2; i++) ok(write('owner','teams',{...team,roster}));
const storedTeam=()=>gs.readSheetData(db.getSheetByName('teams')).find(t=>t.id===id);
const original=storedTeam();
now++;
denied(write('owner','teams',{...original,roster:{...roster,pasukan:[{name:'Late change'}]}}));
denied(write('owner','teams',{...original,files:{...original.files,dantonCard:{url:'data:image/png;base64,AQIDBA=='}}}));
now=Date.parse('2027-01-12T23:59:59.999+07:00');
ok(write('owner','teams',{...original,vehicleSurveys:{trialAttendance:{status:'confirmed'}}}));
now++;
const after=storedTeam();
denied(write('owner','teams',{...after,vehicleSurveys:{trialAttendance:{status:'declined'}}}));
ok(write('owner','teams',{...after,waNumber:'new-contact',vehicleSurveys:{...after.vehicleSurveys,technicalMeeting:{counts:{car:1}}}}));
ok(write('admin','teams',{...storedTeam(),vehicleSurveys:{trialAttendance:{status:'declined'}}}));
now=eventTestNow;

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

// Max TTL enforced by server, old Google token cannot reissue app ticket.
const startAt = now;
const login = token => rawPost(token, {action:'read',query:{action:'getAll'},startSession:true});
const poll = token => rawPost(token, {action:'read',query:{action:'getAll'}});
const day = 86400000;
seed("teams",{...team,status:"verified"});
const started = {};
assert.equal(ok(login(null)).identity.appSession,undefined);
assert.equal(ok(login('second|pending')).identity.appSession,undefined);
assert.equal(ok(rawPost('second|registration',{action:'read',query:{action:'checkEmail'}})).isRegistered,true);
for (const role of staffRoles.filter(r=>r!=='superadmin')) {
  const result=ok(login(role+'|ttl'));
  assert.equal(result.identity.sessionExpiresAt,startAt+day);
}

for (const [role, days] of [['superadmin',30],['admin',1],['owner',7]]) {
  const google = role + '|fixed';
  const result = ok(login(google));
  assert.equal(result.identity.sessionExpiresAt, startAt + day * days);
  assert.match(result.identity.appSession,/^lbb_session_v2_/);
  started[role] = result.identity.appSession;
  assert.equal(login(google).code,'SESSION_EXPIRED');
  assert.equal(poll(google).code,'SESSION_EXPIRED');
  assert.equal(ok(poll(started[role])).identity.sessionExpiresAt,startAt + day*days);
}
now += day;
assert.equal(poll(started.admin).code,'SESSION_EXPIRED');
assert.equal(ok(poll(started.superadmin)).identity.role,'superadmin');
assert.equal(ok(poll(started.owner)).identity.role,'peserta');
now += day * 6;
assert.equal(poll(started.owner).code,'SESSION_EXPIRED');
assert.equal(ok(poll(started.superadmin)).identity.role,'superadmin');
now += day * 23;
assert.equal(poll(started.superadmin).code,'SESSION_EXPIRED');
const revoked = ok(login('superadmin|logout')).identity.appSession;
ok(rawPost(revoked,{action:'endSession'}));
assert.equal(poll(revoked).code,'SESSION_EXPIRED');
const demoted = ok(login('superadmin|demote')).identity.appSession;
seed('staff_access',{id:'superadmin',role:'admin',email:'superadmin@example.org'});
assert.equal(poll(demoted).code,'SESSION_EXPIRED');
seed('staff_access',{id:'superadmin',role:'superadmin',email:'superadmin@example.org'});
const disabled = ok(login('superadmin|disabled')).identity.appSession;
seed('staff_access',{id:'superadmin',role:'superadmin',email:'superadmin@example.org',disabled:true});
assert.equal(poll(disabled).code,'SESSION_EXPIRED');
assert.doesNotMatch(JSON.stringify(Object.fromEntries(properties)), /\|fixed|\|logout|\|demote|lbb_session_v2_/);
const deniedParticipant = ok(login('owner|reject')).identity.appSession;
seed('teams',{...team,status:'rejected'});
assert.equal(poll(deniedParticipant).code,'SESSION_EXPIRED');
console.log('Sesi max 30/1/7 hari, publik/pending tanpa tiket, logout, pergantian role, disabled/rejected, tanpa token Google tersimpan OK');
// Jam berubah agar tidak bergantung pada lookup sebelumnya; per-code dan
// anggaran global memakai kunci yang sama untuk GET dan POST.
now += 60000;
const code = 'LBB27-SD-TEST-1122';
for (let i=0;i<15;i++) ok(i%2 ? get({action:'registrationStatus',regCode:code}) : rawPost(null,{action:'read',query:{action:'registrationStatus',regCode:code}}));
assert.equal(get({action:'registrationStatus',regCode:code}).code, 'RATE_LIMITED');
for(let i=0;i<105;i++) ok(get({action:'registrationStatus',regCode:'LBB27-SD-ABCD-'+String(i).padStart(4,'0')}));
assert.equal(rawPost(null,{action:'read',query:{action:'registrationStatus',regCode:'LBB27-SD-NEWW-1234'}}).code, 'RATE_LIMITED');
now += 60000;
ok(get({action:'registrationStatus',regCode:code}));
console.log('Rate limit per kode dan global, GET/POST bersama, reset menit OK');

// Rubric drift test: fail if backend's versioned rules differ from frontend.
const {MATERIALS,parseMaterialsList,DANTON_CRITERIA,DANTON_SCALE,RUBRIC_SCALE_TEMPLATES} = await import('../src/config.js');
for (const jenjang of ['SD','SMP']) {
  const expected = Object.fromEntries(parseMaterialsList(MATERIALS[jenjang]).flatMap(r=>r.movements).map(m=>[m.key,m.templateKey]));
  assert.deepEqual(JSON.parse(JSON.stringify(gs.JURY_RUBRIC_V1.movements[jenjang])),expected);
}
for (const key of ['SEDERHANA','MENENGAH','KOMPLEKS']) assert.deepEqual(Array.from(gs.JURY_RUBRIC_V1.scale[key]),RUBRIC_SCALE_TEMPLATES[key].map(r=>r.val));
assert.deepEqual(Array.from(gs.JURY_RUBRIC_V1.dantonValues),DANTON_SCALE.map(r=>r.val));
assert.deepEqual(JSON.parse(JSON.stringify(gs.JURY_RUBRIC_V1.danton)),Object.fromEntries(DANTON_CRITERIA.map(r=>[r.id,r.weight])));
properties.set('LBB_ENFORCE_JURY_ASSIGNMENT','true');
const juryTeam = 'TEAM-SD-5-CCCC';
seed('teams',{id:juryTeam,jenjang:'SD',schoolName:'School Test Only'});
const pos1={rubricScores:{'0_0':50},dantonRubricScores:{materi:50}};
const pos2={rubricScores:{'0_0':80},dantonRubricScores:{materi:90}};
const attempted={id:juryTeam,teamId:juryTeam,status:'draft',juries:{pos1,pos2},finalScore:99999,penalties:{basecampKotor:true}};
denied(write('juri','scores',attempted)); // no assignment
seed('staff_access',{id:'juri',role:'juri',email:'juri@example.org',juryPosition:'pos1',juryJenjang:'SMP'});
denied(write('juri','scores',attempted)); // wrong jenjang
seed('staff_access',{id:'juri',role:'juri',email:'juri@example.org',juryPosition:'pos1',juryJenjang:'SD'});
denied(write('juri','scores',{...attempted,juries:{pos1:{...pos1,rubricScores:{'0_0':999}}}}));
denied(write('juri','scores',{...attempted,juries:{pos1:{...pos1,rubricScores:{'bogus':50}}}}));
denied(write('juri','scores',{...attempted,juries:{pos1:{...pos1,dantonRubricScores:{materi:51}}}}));
ok(write('juri','scores',attempted));
let actual=gs.readSheetData(db.getSheetByName('scores')).find(row=>row.id===juryTeam);
assert.equal(actual.juries.pos1.peletonTotal,50);
assert.equal(actual.juries.pos1.dantonTotal,17.5);
assert.equal(actual.juries.pos2,undefined);
assert.equal(actual.finalScore,67.5);
assert.equal(actual.penalties?.basecampKotor,undefined);
seed('staff_access',{id:'juri',role:'juri',email:'juri@example.org',juryPosition:'pos2',juryJenjang:'SD'});
ok(write('juri','scores',{...attempted,juries:{pos1:{rubricScores:{'0_0':80},dantonRubricScores:{}},pos2}}));
actual=gs.readSheetData(db.getSheetByName('scores')).find(row=>row.id===juryTeam);
assert.equal(actual.juries.pos1.peletonTotal,50);
assert.equal(actual.juries.pos2.peletonTotal,80);
assert.equal(actual.finalScore,179);
console.log('Rubrik per-pos terverifikasi, jenjang dan assignment wajib, nilai pos lain/murni/penalti terlindungi OK');

// Approved operational draw pool, exact boundary without any real data.
assert.equal(gs.validateDrawPool_({jenjang:'SD',lotNumber:9,chestNumber:'137'},null),true);
assert.equal(gs.validateDrawPool_({jenjang:'SD',lotNumber:10,chestNumber:'139'},null),false);
assert.equal(gs.validateDrawPool_({jenjang:'SMP',lotNumber:18,chestNumber:'286'},null),true);
assert.equal(gs.validateDrawPool_({jenjang:'SMP',lotNumber:19,chestNumber:'288'},null),false);
assert.equal(gs.validateDrawPool_({jenjang:'SD',lotNumber:2,chestNumber:'111'},null),false);
assert.equal(gs.validateDayHCheckIn_({checkedIn:true},null,Date.parse('2027-01-24T08:59:59.999+07:00')),true);
assert.equal(gs.validateDayHCheckIn_({checkedIn:true},null,Date.parse('2027-01-24T09:00:00+07:00')),false);
assert.equal(gs.validateDayHCheckIn_({checkedIn:true},{checkedIn:true},Date.parse('2027-01-24T09:00:00+07:00')),true);
assert.equal(gs.validateDayHCheckIn_({stage:'checkout'},null,Date.parse('2027-01-24T09:00:00+07:00')),true);
console.log('Operational pool and 09.00 check-in cutoff PASS');
