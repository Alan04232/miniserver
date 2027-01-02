import test from 'node:test';
import assert from 'node:assert/strict';
import {restore,workspace} from './privacy.mjs';
test('isolate Supabase feed by owner, clear old Firebase data and preserve tasks',async()=>{
 let data={tasks:[1],messages:[2],feed:[3],feedOwner:'demo:abc',project:'demo',fbKey:'token',email:'a@b'};
 const secure={openrouter:'secret','supabase.session':JSON.stringify({uid:'abc',cacheId:'supabase:abc',refresh:'private'})};
 let sealed=null;
 const local={getItem:()=>JSON.stringify(data),removeItem:()=>{data=null}};
 const store={read:()=>sealed,write:s=>{sealed=s}};
 const vault={getItemAsync:k=>secure[k],setItemAsync:(k,v)=>{secure[k]=v}};
 const result=await restore(local,vault,store);
 assert.equal(result.key,'secret');assert.equal(result.session.refresh,'private');
 assert.equal(data,null);assert.deepEqual(JSON.parse(sealed),{tasks:[1],messages:[2],feed:[],cacheId:result.session.cacheId});
 sealed=JSON.stringify({...JSON.parse(sealed),feed:[3]});
 assert.deepEqual((await restore(local,vault,store)).clean.feed,[3]);
 delete secure['supabase.session'];delete secure.openrouter;
 const next=await restore(local,vault,store);assert.equal(next.key,'');assert.equal(next.session,null);assert.deepEqual(next.clean.feed,[]);
});
test('never persist connection form fields',()=>{
 assert.equal(JSON.stringify(workspace({apiKey:'SECRET',password:'SECRET',email:'SECRET',session:'SECRET',project:'SECRET',key:'SECRET'})).includes('SECRET'),false);
});
test('migration keeps original on failure and verifies the encrypted copy before cleanup',async()=>{
 let removed=false;
 const local={getItem:()=>'{"tasks":[1],"messages":[2]}',removeItem:()=>{removed=true}};
 const vault={getItemAsync:()=>null};
 for(const store of [
   {read:()=>{throw Error('locked')}},
   {read:()=>null,write:()=>{throw Error('full')}},
   {read:()=>null,write:()=>{}},
   {read:()=>'not valid JSON'}
 ]){
   await assert.rejects(restore(local,vault,store));assert.equal(removed,false);
 }
 const store={read:()=>'{"tasks":[9],"messages":[8]}'};
 const {clean}=await restore(local,vault,store);
 assert.deepEqual(clean.tasks,[9]);assert.deepEqual(clean.messages,[8]);assert.equal(removed,true);
});
