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
// Presensi UCL: perubahan atomik per peleton, bukan hak mengubah jadwal.
seed('teams', {id:'uc1', schoolName:'SD Satu', jenjang:'SD', status:'registered'});
seed('teams', {id:'uc2', schoolName:'SD Dua', jenjang:'SD', status:'verified'});
const versionUcl = '2027-01-11T08:00:00.000Z';
const planUcl = {SD:{slots:['uc1','uc2']}};
ok(write('superadmin','settings',{id:'competition_settings',trialPlan:planUcl,
  trialSchedulePublished:true,trialScheduleRatifiedAt:versionUcl}));
const visitUcl = (teamId,slot,status,version=versionUcl) =>
  write('checkin','settings',{trialVisit:{teamId,slot,status,version},trialPlan:{}});
denied(visitUcl('uc1',1,'checked_out'));
denied(visitUcl('uc1',1,'checked_in','old'));
denied(visitUcl('uc1',2,'checked_in'));
ok(visitUcl('uc1',1,'checked_in'));
denied(visitUcl('uc1',1,'checked_in'));
ok(visitUcl('uc2',2,'checked_in'));
ok(visitUcl('uc1',1,'checked_out'));
const desk = ok(read('checkin',all)).data.settings[0];
assert.equal(desk.trialAttendance.uc1.status,'checked_out');
assert.equal(desk.trialAttendance.uc2.status,'checked_in');
assert.equal(desk.trialPlan.SD.slots[0],'uc1');
assert.equal(ok(get(all)).data.settings[0].trialAttendance,undefined);
console.log('UCL check-in/check-out OK');
