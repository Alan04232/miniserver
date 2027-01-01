import test from 'node:test';
import assert from 'node:assert/strict';
import {threadOf,conversations,context,reminder} from './threads.mjs';
const first={role:'user',content:'older conversation'};
const second={role:'user',content:'study',thread:'2'};
test('preserve previous chat and order threads by activity',()=>{
 const items=[first,second,{role:'assistant',content:'answer'}];
 assert.deepEqual(conversations(items),[{id:'original',title:first.content},{id:'2',title:'study'}]);
 assert.deepEqual(items.filter(m=>threadOf(m)!=='original'),[second]);
});
test('isolate AI context and omit thread metadata',()=>{
 assert.deepEqual(context([first,second],'2'),[{role:'user',content:'study'}]);
 assert.equal(context(Array(50).fill(first),'original').length,12);
 assert.deepEqual(context([first,second],'new'),[]);
});
test('local reminder drafts roll over midnight and never guess missing dates',()=>{
 const now=new Date(2027,0,2,23,45).getTime();
 assert.deepEqual(reminder('/remind in 30 min Review notes',now),{title:'Review notes',due:'2027-01-03 00:15'});
 assert.equal(reminder('/remind in 2h Sleep',now).due,'2027-01-03 01:45');
 assert.deepEqual(reminder('Check board'),{title:'Check board',due:''});
});
