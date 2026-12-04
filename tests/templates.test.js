import test from 'node:test';import assert from 'node:assert/strict';
import {applyTemplate,portionGrams,matrixRows,equivalentAmount} from '../templates.js';import {foods} from '../foods.js';import {defaultMeals} from '../meals.js';import {validate,total,defaults,suggestDay} from '../core.js';
const state=()=>({version:2,foods:structuredClone(foods),current:{id:'plan',name:'Plano',goals:{...defaults},...defaultMeals()},plans:[],templates:[]});
test('matriz acrescenta sem duplicar nem alterar quantidades fixas; substituir é explícito',()=>{const f=foods[0],g=foods[1],rows=[{id:f.id,g:80,max:100,fixed:true}];const result=applyTemplate(rows,[{id:f.id},{id:g.id}],foods);assert.equal(result.length,2);assert.deepEqual(result[0],rows[0]);assert.equal(rows.length,1);assert.equal(result[1].g,0);assert.equal(applyTemplate(rows,[{id:g.id}],foods,true)[0].id,g.id);});
test('matrizes e peso por unidade sobrevivem ao backup; referências inválidas rejeitadas',()=>{const s=state();s.foods[0].unitGrams=50;s.templates=[{id:'test',name:'Café',items:[{id:s.foods[0].id,group:'Proteína'}]}];assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s);s.templates[0].items[0].id='inexistente';assert.throws(()=>validate(s));});
test('unidades e gramas geram os mesmos macros',()=>{const g=portionGrams(2,50);assert.equal(g,100);assert.deepEqual(total([{id:foods[0].id,g}],foods),total([{id:foods[0].id,g:100}],foods));assert.equal(portionGrams(0.5,50),25);});

test('categorias personalizadas mantêm a ordem e as linhas vazias na matriz e no backup',()=>{
 const data=state();
 const template={id:'menu',name:'Almoço',categories:['Carnes','Legumes','Acompanhamentos'],items:[
  {id:'chicken',group:'Carnes'},{id:'rice',group:'Acompanhamentos'}
 ]};
 data.templates=[template];
 assert.deepEqual(matrixRows(validate(JSON.parse(JSON.stringify(data))).templates[0]),[
  {name:'Carnes',ids:['chicken']},{name:'Legumes',ids:[]},{name:'Acompanhamentos',ids:['rice']}
 ]);
 data.templates[0].categories.push(' carnes ');
 assert.throws(()=>validate(data));
});
test('matriz nova rejeita mais de cinco opções em uma categoria',()=>{
 const data=state();
 data.templates=[{id:'menu',name:'Teste',categories:['Opções'],items:foods.slice(0,6).map(f=>({id:f.id,group:'Opções'}))}];
 assert.throws(()=>validate(data));
});
test('sugestão usa metas agregadas e preserva fixos, refeições vazias e limites',()=>{
 const fixed={id:'egg',g:100,max:60,fixed:true};
 const adjustable={id:'rice',g:0,max:200,fixed:false};
 const goals=total([fixed,{...adjustable,g:160}],foods);
 const meals=[[fixed],[],[adjustable]];
 const result=suggestDay(meals,foods,goals);
 assert.deepEqual(result.meals[0],[fixed]);
 assert.deepEqual(result.meals[1],[]);
 assert.equal(result.meals[2][0].g,160);
 assert.equal(result.within,true);
 assert.equal(meals[2][0].g,0);
 const capped=suggestDay([[fixed],[{...adjustable,max:50}]],foods,goals);
 assert.equal(capped.meals[1][0].g,50);
 assert.equal(capped.within,false);
});

test('uma categoria pode acrescentar mais de um de seus alimentos à mesma refeição',()=>{
 const options=[{id:'rice',group:'Carboidratos'},{id:'oats',group:'Carboidratos'}];
 assert.deepEqual(applyTemplate([],options,foods).map(row=>row.id),['rice','oats']);
});

test('equivalências usam o nutriente escolhido e entram nas quantidades da refeição',()=>{
 const data=state(),ref={group:'Proteínas',foodId:'chicken',nutrient:'p',amount:120,portionSize:120};
 const egg=data.foods.find(f=>f.id==='egg'),chicken=data.foods.find(f=>f.id==='chicken');
 const amount=equivalentAmount(ref,egg,data.foods);
 assert.equal(amount,198.462);
 assert.ok(Math.abs(amount*egg.p/100-120*chicken.p/100)<.001);
 assert.equal(equivalentAmount(ref,{...egg,p:0},data.foods),null);
 assert.equal(equivalentAmount(ref,{...egg,p:null},data.foods),null);
 const t={id:'template',name:'Refeição',categories:['Proteínas'],items:[
  {id:'chicken',group:'Proteínas'},{id:'egg',group:'Proteínas'}
 ],references:[ref]};
 data.templates=[t];
 assert.deepEqual(matrixRows(validate(JSON.parse(JSON.stringify(data))).templates[0])[0].reference,ref);
 assert.equal(applyTemplate([],[{id:'egg',amount}],data.foods)[0].g,amount);
 const fixed={id:'egg',g:45,max:100,fixed:true};
 assert.deepEqual(applyTemplate([fixed],[{id:'egg',amount}],data.foods,true),[fixed]);
 t.references[0].foodId='rice';
 assert.throws(()=>validate(data));
});
