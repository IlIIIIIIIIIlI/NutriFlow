import test from 'node:test';
import assert from 'node:assert/strict';
import {foods} from '../foods.js';
import {defaults,goalStatus,solve,total,validate} from '../core.js';
import {defaultMeals} from '../meals.js';
import {addOption,categoryGroup,defaultPortion,matrixForMeal,matrixRows,optionAmount,roundPortion,stepPortion,suggestNutrient,toggleOption,validMatrix,MAX_AMOUNT} from '../templates.js';

const food=id=>foods.find(food=>food.id===id);
const ids=new Set(foods.map(food=>food.id));
const lunch={id:'almoco',name:'Almoço',kind:'lunch',categories:['Proteínas','Verduras'],items:[
 {id:'chicken',group:'Proteínas'},{id:'egg',group:'Proteínas'},{id:'oil',group:'Proteínas'},
 {id:'lettuce',group:'Verduras',amount:40},{id:'kale',group:'Verduras'}
],references:[{group:'Proteínas',foodId:'chicken',nutrient:'p',amount:120}]};

test('opção igualada entrega o mesmo nutriente; linha livre usa a porção própria ou a padrão',()=>{
 assert.equal(optionAmount(lunch,'chicken',foods),120);
 const egg=optionAmount(lunch,'egg',foods);
 assert.equal(egg,Math.round(120*food('chicken').p/food('egg').p));
 assert.ok(Math.abs(egg*food('egg').p-120*food('chicken').p)/100<.5);
 assert.equal(optionAmount(lunch,'oil',foods),null);
 assert.equal(optionAmount(lunch,'lettuce',foods),40);
 assert.equal(optionAmount(lunch,'kale',foods),100);
 assert.equal(optionAmount(lunch,'rice',foods),null);
});
test('tocar inclui com a porção da matriz e tocar de novo retira, sem mexer nos demais',()=>{
 const start=[{id:'rice',g:70,max:180,fixed:true}];
 const added=toggleOption(start,lunch,'egg',foods);
 assert.deepEqual(added.map(row=>[row.id,row.g,row.fixed]),[['rice',70,true],['egg',optionAmount(lunch,'egg',foods),false]]);
 assert.deepEqual(toggleOption(added,lunch,'egg',foods),start);
 assert.throws(()=>toggleOption(start,lunch,'oil',foods));
 assert.equal(start.length,1);
});
test('porções têm precisão de balança e porção padrão vem da medida do alimento',()=>{
 assert.deepEqual([133.7,9.96,4.26,.04].map(roundPortion),[134,10,4.3,0]);
 assert.equal(defaultPortion(food('egg')),50);
 assert.equal(defaultPortion(food('rice')),100);
});
test('matriz da refeição: a escolhida, depois a de mesmo nome, depois a do tipo',()=>{
 const own={id:'minha',name:'ALMOCO ',items:[]},other={id:'outra',name:'Outra',items:[]};
 const config={id:'x',name:'Almoço',kind:'lunch'};
 assert.equal(matrixForMeal({...config,matrix:'outra'},[lunch,own,other]).id,'outra');
 assert.equal(matrixForMeal({...config,matrix:'excluida'},[lunch,own,other]).id,'minha');
 assert.equal(matrixForMeal(config,[other,lunch]).id,'almoco');
 assert.equal(matrixForMeal(config,[other]),null);
});
test('nome da categoria orienta o grupo listado e o nutriente a igualar',()=>{
 const cases={'Proteínas':['p','p'],'Proteína vegetal':['p','p'],'Cereais e carboidratos':['c','c'],'Pão':['c','c'],Leguminosas:['c','c'],'Legumes e verduras':['veg',''],Verduras:['veg',''],Frutas:['fruit','c'],Gorduras:['f','f']};
 for(const [name,[group,nutrient]] of Object.entries(cases)){
  assert.equal(categoryGroup(name),group,name);
  assert.equal(suggestNutrient(name,food('rice')),nutrient,name);
 }
 assert.equal(categoryGroup('Novos sabores'),undefined);
 assert.deepEqual(['rice','chicken','banana','oil','kale'].map(id=>suggestNutrient('Lanche',food(id))),['c','p','c','f','']);
});
test('opção incluída pela refeição acompanha a linha; a primeira define a referência',()=>{
 const next=addOption(lunch,'Proteínas',food('tofu'));
 assert.equal(lunch.items.length,5);
 assert.ok(validMatrix(next,ids));
 assert.ok(optionAmount(next,'tofu',foods)>300);
 const empty={id:'nova',name:'Nova',categories:['Proteínas','Verduras'],items:[]};
 const first=addOption(empty,'Proteínas',food('egg'));
 assert.deepEqual(first.references,[{group:'Proteínas',foodId:'egg',nutrient:'p',amount:50}]);
 assert.deepEqual(matrixRows(addOption(first,'Verduras',food('kale'))).map(row=>[row.name,row.ids.length,Boolean(row.reference)]),[['Proteínas',1,true],['Verduras',1,false]]);
});
test('botões de porção seguem a medida caseira ou múltiplos redondos, dentro dos limites',()=>{
 const step=(id,g,direction)=>stepPortion({id,g,max:food(id).max,fixed:false},food(id),direction);
 assert.deepEqual([step('egg',100,1),step('egg',100,-1),step('egg',120,1),step('egg',120,-1)],[150,50,150,100]);
 assert.deepEqual([step('chicken',120,1),step('chicken',123,1),step('chicken',123,-1)],[130,130,120]);
 assert.deepEqual([step('peanuts',11,1),step('oil',0,-1)],[12,0]);
 assert.equal(step('chicken',MAX_AMOUNT,1),MAX_AMOUNT);
});
test('ajuste conserva ao menos a fração pedida de cada alimento livre e nunca mexe no fixo',()=>{
 const rows=[{id:'rice',g:100,max:180,fixed:false},{id:'chicken',g:150,max:300,fixed:false},{id:'oil',g:10,max:35,fixed:true}];
 const goal={kcal:300,p:60,c:0,f:12};
 assert.equal(solve(rows,foods,goal,true).rows[0].g,0);
 const kept=solve(rows,foods,goal,true,.25);
 assert.ok(kept.rows[0].g>=25);
 assert.equal(kept.rows[2].g,10);
 assert.equal(solve([{...rows[0],max:20}],foods,goal,true,.25).rows[0].g,20);
});
test('situação da meta usa a mesma margem de 5% do ajuste',()=>{
 assert.deepEqual([95,105,94,106].map(value=>goalStatus(value,100)),['ok','ok','low','high']);
 assert.deepEqual([.5,.6].map(value=>goalStatus(value,0)),['ok','high']);
});
test('backup preserva tipo e matriz escolhida, e recusa valores desconhecidos',()=>{
 const state={version:2,presets:1,foods:structuredClone(foods),current:{id:'p',name:'Plano',goals:{...defaults},...defaultMeals()},plans:[],templates:[structuredClone(lunch)]};
 state.current.mealConfig[1].matrix='almoco';
 assert.deepEqual(validate(JSON.parse(JSON.stringify(state))),state);
 for(const damage of [s=>s.templates[0].kind='brunch',s=>s.current.mealConfig[1].matrix='<b>',s=>s.presets=-1,s=>s.foods[0].group='doce',s=>s.templates[0].items[3].amount=0]){
  const copy=structuredClone(state);
  damage(copy);
  assert.throws(()=>validate(copy));
 }
 assert.ok(total([{id:'kale',g:100}],foods).kcal>0);
});
