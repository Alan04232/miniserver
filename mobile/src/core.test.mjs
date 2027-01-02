import {test} from 'node:test';import assert from 'node:assert/strict';import {parseLocalDate,validLink,isFreeModel,upcoming,mergeFeed,parseTaskDraft,approvedImage,linkHost} from './core.mjs';
test('strict local date validation',()=>{assert.equal(parseLocalDate('2027-02-30 10:00'),null);assert.equal(parseLocalDate('2027-01-01 25:00'),null);assert.equal(parseLocalDate('2027-01-01 09:15').getMinutes(),15);});
test('free model allowlist',()=>{assert.ok(isFreeModel('openrouter/free'));assert.ok(isFreeModel('vendor/model:free'));assert.equal(isFreeModel('vendor/paid'),false);});
test('link validation',()=>{assert.ok(validLink('https://example.com'));assert.equal(validLink('javascript:alert(1)'),false);});
test('upcoming tasks',()=>{assert.deepEqual(upcoming([{id:1,due:'2027-01-02',done:false},{id:2,due:'2027-01-01',done:true}],0).map(t=>t.id),[1]);});
test('deduplication and invalid entries',()=>{const a={title:'Original',url:'https://example.com/a',published:'2027-01-01'};assert.equal(mergeFeed([a],[{...a,title:'Update'},{title:'bad',url:'javascript:x'}])[0].title,'Update');assert.equal(mergeFeed([a],[a]).length,1);});

test('AI task draft requires valid date and title',()=>{assert.deepEqual(parseTaskDraft('{"title":"Study","due":"2027-01-01 08:00"}'),{title:'Study',due:'2027-01-01 08:00'});assert.deepEqual(parseTaskDraft('{"title":"Study","due":null}'),{title:'Study',due:''});assert.throws(()=>parseTaskDraft('{"title":"Study","due":"2027-02-30 10:00"}'));assert.throws(()=>parseTaskDraft('Not JSON'));});

test('HTTPS links reject local addresses, credentials and lookalike image hosts',()=>{for(const url of ['http://example.com','https://localhost/a','https://127.0.0.1/a','https://[::1]/a','https://user@example.com/a','https://example.com:8443/a','https://example.com\\@evil.com/a','https://device.local/a'])assert.equal(validLink(url),false,url);assert.equal(linkHost('https://www.nasa.gov/a'),'www.nasa.gov');assert.ok(approvedImage('https://www.nasa.gov/image.png'));assert.equal(approvedImage('https://nasa.gov.evil.com/a.png'),false);assert.equal(approvedImage('https://example.com/tracker.png'),false);});

import {sources,readFeeds,story} from './rss.mjs';
test('public feeds validate links, keep safe images and tolerate partial outages',async()=>{
 const row={title:'News &amp; science',link:'https://www.nasa.gov/article',description:'<p>One &#38; two</p><img src="https://www.nasa.gov/photo.jpg">'};
 assert.equal(story({...row,link:'https://nasa.gov.evil.org/'},sources[0]),null);
 const data=await readFeeds(async url=>{if(url!==sources[0][2])throw Error();return [row,row];},()=>{});
 assert.equal(data.count,1);assert.equal(data.results.length,1);
 assert.equal(data.results[0].summary,'One & two');assert.ok(data.results[0].image);
 assert.deepEqual((await readFeeds(async()=>{throw Error();},()=>{})).results,[]);
});
import {focusTask} from './core.mjs';
test('home shows overdue, then scheduled, then unscheduled pending tasks',()=>{
 const tasks=[{title:'Notes'},{title:'Later',due:'2028-01-01'},{title:'Past',due:'2026-01-01'}];
 const pick=()=>focusTask(tasks,Date.parse('2027-01-01'));
 assert.equal(pick().label,'OVERDUE');tasks.pop();assert.equal(pick().label,'UP NEXT');
 tasks.pop();assert.equal(pick().task.title,'Notes');tasks[0].done=true;assert.equal(pick().task,undefined);
});
import {authenticate,syncNews} from './supabase.mjs';
test('Supabase login keeps only a scoped refresh credential and rotates it',async()=>{
 const request=async(url,opts)=>({user:{id:'owner'},access_token:'short',refresh_token:JSON.parse(opts.body).refresh_token?'new':'old'});
 const auth=await authenticate(request,{email:'e',password:'never-stored'});
 assert.deepEqual(auth.session,{uid:'owner',refresh:'old',cacheId:'supabase:owner'});
 assert.equal((await authenticate(request,{},auth.session)).session.refresh,'new');
 await assert.rejects(authenticate(request,{}, {...auth.session,uid:'other'}));
});
test('Supabase sync includes news only, keeps latest 50 and never sends app secrets',async()=>{
 const articles=Array.from({length:60},(_,i)=>({title:'Story',url:'https://www.nasa.gov/'+i,password:'SECRET',tasks:['SECRET'],messages:['SECRET']}));
 const result=await syncNews(async(url,o)=>{
  assert.equal(o.headers.Authorization,'Bearer token');
  assert(!o.body.includes('SECRET'));return JSON.parse(o.body).items||[];
 },'token',articles);
 assert.equal(result.length,50);
});
