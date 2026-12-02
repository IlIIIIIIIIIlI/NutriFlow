import test from 'node:test';
import assert from 'node:assert/strict';
import {activeMeal} from '../meals.js';
test('horário local destaca última refeição iniciada, com ordem livre',()=>{
 const config=[{time:'19:00'},{time:'07:00'},{time:'12:30'},{}];
 const at=(h,m)=>new Date(2026,11,1,h,m);
 assert.equal(activeMeal(config,at(6,0)),1);
 assert.equal(activeMeal(config,at(12,29)),1);
 assert.equal(activeMeal(config,at(12,30)),2);
 assert.equal(activeMeal(config,at(23,59)),0);
 assert.equal(activeMeal([{}, {time:'25:00'}],at(12,0)),-1);
});
