import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMeaningfulScore, isAwardReadyScore, assertAwardResultsReady, eligibleDanton, comparePeleton } from './competitionRanking.js';

test('metadata-only and all-zero placeholders must never qualify', () => {
  const cases = [{}, {status:'draft',scoredAt:'2026-12-31'}, {status:'finalized',isLocked:true,scoredAt:'2026-12-31'}, {status:'finalized',nilaiMurniPeleton:0,nilaiMurniDanton:0}, {status:'finalized',juries:{pos1:{peletonTotal:0,dantonTotal:0,rubricScores:{a:null}}}}, {nilaiMurniPeleton:'abc',nilaiMurniDanton:null}];
  for (const score of cases) {
    assert.equal(hasMeaningfulScore(score), false);
    assert.equal(isAwardReadyScore(score), false);
  }
});
test('real legacy/current scores and penalized-to-zero scores remain eligible', () => {
  const score = {status:'finalized',nilaiMurniPeleton:'100',nilaiAkhirPeleton:0, nilaiMurniDanton:80};
  assert.equal(hasMeaningfulScore(score, 'peleton'), true);
  assert.equal(isAwardReadyScore(score), true);
  assert.equal(isAwardReadyScore({isLocked:true,pbb:{total:100},danton:{total:80}}), true);
  assert.equal(isAwardReadyScore({status:'finalized',pbbTotal:100,dantonTotal:80}), true);
});
test('partial or draft scores cannot create a final award', () => {
  const draft = {status:'draft',nilaiMurniPeleton:100,nilaiMurniDanton:50};
  assert.equal(hasMeaningfulScore(draft), true);
  assert.equal(isAwardReadyScore(draft), false);
  const partial = {status:'finalized',nilaiMurniPeleton:100};
  assert.equal(hasMeaningfulScore(partial,'danton'), false);
  assert.equal(isAwardReadyScore(partial), false);
  assert.equal(isAwardReadyScore({...partial,penalties:{dantonSubstituted:true}}),true);
});
test('all-zero explicit finalized PBB rubric is distinguishable from default totals', () => {
  const rubricScores = Object.fromEntries(Array.from({length:26},(_,i)=>['m'+i,0]));
  const score = {status:'finalized',nilaiMurniDanton:100,juries:Object.fromEntries([1,2,3].map(i=>['pos'+i,{rubricScores}]))};
  assert.equal(hasMeaningfulScore(score,'peleton'), true);
  assert.equal(isAwardReadyScore(score), true);
});
test('zero teams, placeholder teams or partial field block award export; complete genuine teams pass', () => {
  const teams = [{id:'A'},{id:'B'}];
  const finalScore = {status:'finalized',nilaiMurniPeleton:100,nilaiMurniDanton:80};
  assert.throws(()=>assertAwardResultsReady([],{}), /belum dapat/);
  assert.throws(()=>assertAwardResultsReady(teams,{A:finalScore,B:{status:'finalized',scoredAt:'x'}}), /belum dapat/);
  assert.throws(()=>assertAwardResultsReady(teams,{A:finalScore}), /belum dapat/);
  assert.doesNotThrow(()=>assertAwardResultsReady(teams,{A:finalScore,B:finalScore}));
});
