import assert from 'node:assert/strict';
import { EVENT, DOWNLOADS } from '../src/config.js';
import { RUNDOWN_DATA } from '../src/data/juknisDocsData.js';
import { TM_PARTICIPANT, isDigitalUploadClosed, isTrialConfirmationClosed } from '../src/data/tmSchedule.mjs';
import { nextAgenda, countdownParts } from '../src/components/portal/participant/readiness.mjs';
import fs from 'node:fs';
assert.equal(EVENT.TECHNICAL_MEETING_FULL_DATE,'Senin, 11 Januari 2027');
assert.match(EVENT.TECHNICAL_MEETING_TIME,/12\.30.*13\.00/i);
assert.equal(EVENT.FIELD_TRIAL_FULL_DATE,'Sabtu, 16 Januari 2027');
assert.match(EVENT.FIELD_TRIAL_TIME_RANGE,/06\.30.*12\.00/);
assert.equal(EVENT.COMPETITION_DATE,'Ahad, 24 Januari 2027');
assert.equal(RUNDOWN_DATA.tm.date,EVENT.TECHNICAL_MEETING_FULL_DATE);
assert.ok(RUNDOWN_DATA.tm.items.every(i=>/^\d{2}\.\d{2}\s*[–-]\s*\d{2}\.\d{2}$/.test(i.time)));
assert.ok(DOWNLOADS.filter(d=>d.id.startsWith('juknis')).every(d=>d.url==='/juknis-lbb-muallimin-2027-revisi-20261229.pdf'));
assert.ok(fs.readFileSync('public/juknis-lbb-muallimin-2027.pdf').equals(fs.readFileSync('public/juknis-lbb-muallimin-2027-revisi-20261229.pdf')));
const target={id:'tm',targetMs:Date.parse(TM_PARTICIPANT.dateStartIso),untilMs:Date.parse(TM_PARTICIPANT.dateEndIso),dateOnly:true};
assert.equal(nextAgenda([target],Date.parse('2027-01-11T18:00:00+07:00')).id,'tm');
assert.equal(nextAgenda([target],Date.parse('2027-01-12T00:00:00+07:00')),null);
assert.deepEqual(countdownParts(target,Date.parse('2027-01-10T23:59:59+07:00')),{days:1,hours:null,minutes:null,seconds:null});
assert.equal(TM_PARTICIPANT.digitalDeadlineIso,'2027-01-10T23:59:59+07:00');
console.log('TM 11 Jan date-only countdown, Jan10/12 deadlines, UCL Jan16 06.30–12.00, day-H Jan24 and current PDF aliases PASS');

for (const [closed,last,first] of [
 [isDigitalUploadClosed,'2027-01-10T23:59:59.999+07:00','2027-01-11T00:00:00+07:00'],
 [isTrialConfirmationClosed,'2027-01-12T23:59:59.999+07:00','2027-01-13T00:00:00+07:00']
]) { assert.equal(closed(Date.parse(last)),false); assert.equal(closed(Date.parse(first)),true); }

import { availableDrawLots, getChestNumberByLot, isCeremonyLot, resolveTeamLot } from '../src/data/drawPlan.js';
import { UJI_COBA_SCHEDULE, HARI_H_SCHEDULE } from '../src/data/scheduleMatrices.js';
import { createMockBackend } from './mock-apps-script.mjs';
const { vmSandbox } = createMockBackend();
for (const [jenjang,bibs,ceremony] of [
  ['SD',[111,113,115,117,119,131,133,135,137],[5,6,7,8,9]],
  ['SMP',[222,224,226,228,240,242,244,246,248,260,262,264,266,268,280,282,284,286],[6,7,8,9,10]],
]) {
  const teams = bibs.map((chestNumber,i)=>({jenjang,id: String(i+1),lotNumber:i+1,chestNumber}));
  for (const schedule of [UJI_COBA_SCHEDULE,HARI_H_SCHEDULE]) {
    assert.deepEqual(schedule[jenjang].map(s=>s.no),bibs.map(b=>jenjang+'-'+b));
  }
  assert.deepEqual(teams.filter(t=>isCeremonyLot(jenjang,t.lotNumber)).map(t=>t.lotNumber),ceremony);
  assert.equal(resolveTeamLot({jenjang,chestNumber:jenjang+'-'+bibs.at(-1)}),bibs.length);
  assert.equal(getChestNumberByLot(jenjang,bibs.length+1),'');
  assert.equal(availableDrawLots([],jenjang,bibs.length+1),null);
  assert.deepEqual(availableDrawLots([teams[1]],jenjang,2),[1,3]);
  assert.equal(vmSandbox.validDrawBatch_([],teams),true);
  assert.equal(vmSandbox.validDrawBatch_(teams,[{...teams[0],lotNumber:bibs.length+1}]),false);
  assert.equal(vmSandbox.validDrawBatch_(teams,[{...teams[0],chestNumber:999}]),false);
  assert.equal(vmSandbox.validDrawBatch_(teams,[{...teams[1],id:'1'}]),false);
  assert.equal(vmSandbox.validDrawBatch_(teams,[{...teams[1],id:'1'},{...teams[0],id:'2'}]),true);
}
assert.equal(HARI_H_SCHEDULE.SD.at(-1).startTampil,'10.00 WIB');
assert.equal(HARI_H_SCHEDULE.SMP.at(-1).startTampil,'13.15 WIB');
console.log('Draw matrices, ceremony, capacity, reserved slots and Apps Script swaps PASS');

import { displayRegistrationCapacity } from '../src/context/competitionHelpers.js';
const entries = ['SD','SMP'].flatMap(jenjang => Array.from({length: jenjang === 'SD' ? 9 : 18}, (_,i)=>({jenjang,id:jenjang+i,schoolName:jenjang+' '+i,status:'registered'})));
entries.push({jenjang:'SD',schoolName:'TESTING',status:'registered'}, {jenjang:'SMP',schoolName:'SMP rejected',status:'rejected'});
const historical = {registrationOpen:false,quotaSD:18,quotaSMP:18};
assert.deepEqual(displayRegistrationCapacity(historical,entries),{closed:true,SD:9,SMP:18,countSD:9,countSMP:18});
assert.deepEqual(displayRegistrationCapacity({...historical,registrationOpen:true},entries),{closed:false,SD:18,SMP:18,countSD:9,countSMP:18});
assert.equal(historical.quotaSD,18);
assert.equal(displayRegistrationCapacity(historical,[]).countSD,0);
console.log('Operational capacity 9+18, testing/rejected exclusions, historical ceiling unchanged PASS');
