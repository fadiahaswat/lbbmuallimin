import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredReadiness, nextAgenda, countdownParts } from './readiness.mjs';

test('unused reserve slots do not reduce required readiness', () => {
  for (let reserves = 0; reserves <= 3; reserves++) {
    assert.equal(requiredReadiness(true, 21, 4, reserves), 100);
  }
  assert.equal(requiredReadiness(true, 20, 4), 96);
  assert.equal(requiredReadiness(false, 0, 0), 0);
});
test('deadline advances automatically to the next scheduled time', () => {
  const targets = [
    { id: 'deadline', targetMs: Date.parse('2027-01-11T00:00:00+07:00') },
    { id: 'tm', targetMs: Date.parse('2027-01-11T00:00:00+07:00'), untilMs:Date.parse('2027-01-12T00:00:00+07:00'), dateOnly:true },
    { id: 'trial', targetMs: Date.parse('2027-01-16T06:30:00+07:00') },
    { id: 'competition', targetMs: Date.parse('2027-01-24T06:00:00+07:00') },
  ];
  assert.equal(nextAgenda(targets, targets[0].targetMs - 1).id, 'deadline');
  assert.equal(countdownParts(targets[0], targets[0].targetMs - 1).seconds, 1);
  assert.equal(nextAgenda(targets, targets[0].targetMs).id, 'tm');
  assert.equal(nextAgenda(targets, targets[1].targetMs).id, 'tm');
  assert.deepEqual(countdownParts(targets[1], Date.parse('2027-01-10T23:59:00+07:00')), {days:1,hours:null,minutes:null,seconds:null});
  assert.equal(nextAgenda(targets, Date.parse('2027-01-11T23:59:59+07:00')).id,'tm');
  assert.equal(nextAgenda(targets, targets[1].untilMs).id, 'trial');
  assert.equal(nextAgenda(targets, targets[2].targetMs).id, 'competition');
  assert.equal(nextAgenda(targets, targets[3].targetMs), null);
  assert.equal(countdownParts(null), null);
});
