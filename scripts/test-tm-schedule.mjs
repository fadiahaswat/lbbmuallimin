import assert from 'node:assert/strict';
import { EVENT, DOWNLOADS } from '../src/config.js';
import { RUNDOWN_DATA } from '../src/data/juknisDocsData.js';
import { TM_PARTICIPANT, isDigitalUploadClosed, isTrialConfirmationClosed, isDayHCheckInClosed } from '../src/data/tmSchedule.mjs';
import { nextAgenda, countdownParts } from '../src/components/portal/participant/readiness.mjs';
import fs from 'node:fs';
assert.equal(EVENT.TECHNICAL_MEETING_FULL_DATE,'Senin, 11 Januari 2027');
assert.match(EVENT.TECHNICAL_MEETING_TIME,/Bakda Zuhur.*menyusul/i);
assert.equal(EVENT.FIELD_TRIAL_FULL_DATE,'Sabtu, 16 Januari 2027');
assert.match(EVENT.FIELD_TRIAL_TIME_RANGE,/06\.30.*12\.00/);
assert.equal(EVENT.COMPETITION_DATE,'Ahad, 24 Januari 2027');
assert.equal(RUNDOWN_DATA.tm.date,EVENT.TECHNICAL_MEETING_FULL_DATE);
assert.ok(RUNDOWN_DATA.tm.items.every(i=>i.time==='Menyusul'));
assert.ok(DOWNLOADS.filter(d=>d.id.startsWith('juknis')).every(d=>d.url==='/juknis-lbb-muallimin-2027-revisi-operasional-20261229.pdf'));
assert.ok(fs.readFileSync('public/juknis-lbb-muallimin-2027.pdf').equals(fs.readFileSync('public/juknis-lbb-muallimin-2027-revisi-operasional-20261229.pdf')));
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

assert.equal(isDayHCheckInClosed(Date.parse('2027-01-24T08:59:59.999+07:00')),false);
assert.equal(isDayHCheckInClosed(Date.parse('2027-01-24T09:00:00+07:00')),true);
