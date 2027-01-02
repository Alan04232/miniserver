import test from 'node:test';
import assert from 'node:assert/strict';
import {restore,workspace} from './privacy.mjs';
test('isolate Supabase feed by owner, clear old Firebase data and preserve tasks',async()=>{
 let data={tasks:[1],messages:[2],feed:[3],feedOwner:'demo:abc',project:'demo',fbKey:'token',email:'a@b'};
 const secure={openrouter:'secret','supabase.session':JSON.stringify({uid:'abc',cacheId:'supabase:abc',refresh:'private'})};
 const local={getItem:()=>JSON.stringify(data),setItem:(_,s)=>{data=JSON.parse(s)}};
 const vault={getItemAsync:k=>secure[k],setItemAsync:(k,v)=>{secure[k]=v}};
 const result=await restore(local,vault);
 assert.equal(result.key,'secret');assert.equal(result.session.refresh,'private');
 assert.deepEqual(data,{tasks:[1],messages:[2],feed:[],cacheId:result.session.cacheId});
 data.feed=[3];
 assert.deepEqual((await restore(local,vault)).clean.feed,[3]);
 delete secure['supabase.session'];delete secure.openrouter;
 const next=await restore(local,vault);assert.equal(next.key,'');assert.equal(next.session,null);assert.deepEqual(data.feed,[]);
});
test('never persist connection form fields',()=>{
 assert.equal(JSON.stringify(workspace({apiKey:'SECRET',password:'SECRET',email:'SECRET',session:'SECRET',project:'SECRET',key:'SECRET'})).includes('SECRET'),false);
});
