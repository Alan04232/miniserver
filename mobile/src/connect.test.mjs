import test from 'node:test';
import assert from 'node:assert/strict';
import {connectNews} from './connect.mjs';
const fields={project:'test-news',apiKey:'api',email:'a@example.org',password:'pass'};
const auth=async()=>({localId:'user',idToken:'token',refreshToken:'refresh'});
test('check owner feed and keep transient credentials out of saved session',async()=>{
 const {connection,articles}=await connectNews(fields,auth,async(...args)=>{
   assert.deepEqual(args,['test-news','token','user']);return [];
 });
 assert.deepEqual(Object.keys(connection).sort(),['apiKey','cacheId','project','refresh','uid']);
 assert.deepEqual(articles,[]);
});
test('reject invalid project before authentication and fail closed on denied access',async()=>{
 await assert.rejects(connectNews({...fields,project:'bad/id'},assert.fail,assert.fail),/project ID/);
 await assert.rejects(connectNews(fields,auth,async()=>{throw {status:403}}),/inaccessible/);
});

import {newsDefaults} from './connect.mjs';
test('optional build defaults accept only a complete Firebase client configuration',()=>{
 const key='AIza'+'a'.repeat(35);
 assert.equal(newsDefaults(),null);
 assert.throws(()=>newsDefaults('test-news'));
 assert.throws(()=>newsDefaults('',key));
 assert.throws(()=>newsDefaults('test-news','{"private_key":"example"}'));
 assert.deepEqual(newsDefaults('test-news',key),{project:'test-news',apiKey:key});
});
