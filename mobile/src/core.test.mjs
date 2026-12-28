import {test} from 'node:test';import assert from 'node:assert/strict';import {parseLocalDate,validLink,isFreeModel,upcoming,mergeFeed,parseTaskDraft} from './core.mjs';
test('strict local date validation',()=>{assert.equal(parseLocalDate('2027-02-30 10:00'),null);assert.equal(parseLocalDate('2027-01-01 25:00'),null);assert.equal(parseLocalDate('2027-01-01 09:15').getMinutes(),15);});
test('free model allowlist',()=>{assert.ok(isFreeModel('openrouter/free'));assert.ok(isFreeModel('vendor/model:free'));assert.equal(isFreeModel('vendor/paid'),false);});
test('link validation',()=>{assert.ok(validLink('https://example.com'));assert.equal(validLink('javascript:alert(1)'),false);});
test('upcoming tasks',()=>{assert.deepEqual(upcoming([{id:1,due:'2027-01-02',done:false},{id:2,due:'2027-01-01',done:true}],0).map(t=>t.id),[1]);});
test('deduplication and invalid entries',()=>{const a={title:'Original',url:'https://example.com/a',published:'2027-01-01'};assert.equal(mergeFeed([a],[{...a,title:'Update'},{title:'bad',url:'javascript:x'}])[0].title,'Update');assert.equal(mergeFeed([a],[a]).length,1);});

test('AI task draft requires valid date and title',()=>{assert.deepEqual(parseTaskDraft('{"title":"Study","due":"2027-01-01 08:00"}'),{title:'Study',due:'2027-01-01 08:00'});assert.deepEqual(parseTaskDraft('{"title":"Study","due":null}'),{title:'Study',due:''});assert.throws(()=>parseTaskDraft('{"title":"Study","due":"2027-02-30 10:00"}'));assert.throws(()=>parseTaskDraft('Not JSON'));});
