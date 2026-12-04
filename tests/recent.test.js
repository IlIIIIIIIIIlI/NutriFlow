import test from 'node:test';import assert from 'node:assert/strict';import {mergeRecent,readRecent,rememberRecent} from '../recent-foods.js';
const product=i=>({code:String(10000000+i),name:'Teste',brand:'',kcal:100,p:10,c:10,f:2,reasons:[],image:''});
test('recentes limitam 300 distintos, movem reconsultados e preservam nutrientes',()=>{const old=Array.from({length:300},(_,i)=>product(i));const result=mergeRecent(old,[product(299),product(301)]);assert.equal(result.length,300);assert.equal(result[0].code,product(299).code);assert.equal(result[1].code,product(301).code);assert.equal(new Set(result.map(p=>p.code)).size,300);assert.equal(result[0].p,10);});
test('recentes persistem e toleram dados corrompidos',()=>{let value='invalid';const storage={getItem:()=>value,setItem:(k,v)=>value=v};assert.deepEqual(readRecent(storage),[]);rememberRecent(storage,[product(1)]);assert.equal(readRecent(storage).length,1);assert.deepEqual(mergeRecent([], [{...product(1),p:NaN}]),[]);});

test('uma nova busca preserva a ficha já carregada nos recentes',()=>{
 const full=product(1), pending={...full,p:null,pending:true};
 assert.equal(mergeRecent([full],[pending])[0].p,full.p);
 assert.equal(mergeRecent([],[pending])[0].pending,true);
});
