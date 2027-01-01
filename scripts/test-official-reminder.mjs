import assert from 'node:assert/strict';
import {createMockBackend} from './mock-apps-script.mjs';
import {readFormEntry} from '../src/context/formEntry.mjs';
let now=Date.now();
class Clock extends Date {static now(){return now}}
const cache=new Map();
const {vmSandbox:g}=createMockBackend({Date:Clock,CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}});
const team={email:'mock@example.org',id:'tm123',schoolName:'SD A',status:'registered'};
let staff=[],teams=[team];
g.rows_=(_,name)=>name==='teams'?teams:name==='staff_access'?staff:[];
const issue=()=>g.reminderLink_(team);
assert.throws(issue);
g.PropertiesService.getScriptProperties().setProperty('LBB_REMINDER_LINKS','true');
let cleaned=false;
const win={location:{hash:new URL(issue()).hash,pathname:'/',search:''},history:{replaceState:(_,__,url)=>cleaned=url==='/'}};
const token=readFormEntry(win).secret;
assert(cleaned);
function post(accessToken){return JSON.parse(g.doPost({postData:{contents:JSON.stringify({accessToken,action:'read',startSession:true,query:{action:'getAll'}})}}).getContent())}
const result=post(token);
assert.equal(result.identity?.role,'peserta',result.error);
assert.equal(result.identity.email,team.email);
assert.equal(post(token).success,false);
const ticket=result.identity.appSession;
assert(g.identifyAppSession_(ticket,false));
const link=()=>new URL(issue()).hash.split('/')[1];
let k=link();now+=901000;assert(!post(k).success);
k=link();staff=[{email:team.email,role:'admin'}];assert(!post(k).success);assert.throws(issue);staff=[];
teams.push({...team,id:'other'});assert.throws(issue);assert(!g.identifyAppSession_(ticket,false));teams.pop();
now+=901000;assert(!g.identifyAppSession_(ticket,false));
console.log('OK direct form link, session expiry, replay, role and team binding');

teams[0]={...team,status:'rejected'};assert.throws(issue);
teams[0]={...team,schoolName:'SD TESTING'};assert.throws(issue);
teams[0]=team;
const revoked=link();
g.PropertiesService.getScriptProperties().setProperty('LBB_REMINDER_LINKS','false');
assert(!post(revoked).success);
assert.equal(readFormEntry({location:{hash:'#home'}}),null);
