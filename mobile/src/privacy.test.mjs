import test from 'node:test';
import assert from 'node:assert/strict';
import {restore,workspace} from './privacy.mjs';
test('migrate v0.3.0 without ordinary-storage credentials and preserve tasks',async()=>{
 let data={tasks:[1],messages:[2],feed:[3],feedOwner:'demo:abc',project:'demo',fbKey:'token',email:'a@b'};
 const secure={openrouter:'secret','firebase.session':JSON.stringify({uid:'abc',project:'demo',apiKey:'token',refresh:'private'})};
 const local={getItem:()=>JSON.stringify(data),setItem:(_,s)=>{data=JSON.parse(s)}};
 const vault={getItemAsync:k=>secure[k],setItemAsync:(k,v)=>{secure[k]=v}};
 const result=await restore(local,vault);
 assert.equal(result.key,'secret');assert.equal(result.session.apiKey,'token');
 assert.deepEqual(data,{tasks:[1],messages:[2],feed:[3],cacheId:result.session.cacheId});
 assert.deepEqual((await restore(local,vault)).clean.feed,[3]);
 delete secure['firebase.session'];delete secure.openrouter;
 const next=await restore(local,vault);assert.equal(next.key,'');assert.equal(next.session,null);assert.deepEqual(data.feed,[]);
});
test('never persist connection form fields',()=>{
 assert.equal(JSON.stringify(workspace({apiKey:'SECRET',password:'SECRET',email:'SECRET',session:'SECRET',project:'SECRET',key:'SECRET'})).includes('SECRET'),false);
});
