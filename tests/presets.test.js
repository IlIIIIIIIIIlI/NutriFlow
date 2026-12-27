import test from 'node:test';
import assert from 'node:assert/strict';
import {foods as seedFoods} from '../foods.js';
import {defaults,keys,solve,target,total,upgradeState,validate,MAX_TEMPLATES} from '../core.js';
import {defaultMeals,mealTypes} from '../meals.js';
import {matrixForMeal,matrixRows,toggleOption,validMatrix,MAX_CATEGORIES,MAX_OPTIONS} from '../templates.js';
import {addPresets,missingPresets,presets,seedPresets,PRESET_VERSION} from '../presets.js';

const newState=()=>({version:2,foods:structuredClone(seedFoods),current:{id:'atual',name:'Meu plano',goals:{...defaults},...defaultMeals()},plans:[],templates:[]});
const pick=(template,column)=>matrixRows(template).reduce((rows,row)=>toggleOption(rows,template,row.ids[Math.min(column,row.ids.length-1)],seedFoods),[]);

test('há uma matriz inicial válida para cada refeição padrão',()=>{
 const ids=new Set(seedFoods.map(food=>food.id));
 assert.deepEqual(presets.map(preset=>[preset.kind,preset.name]),mealTypes.map(type=>[type.kind,type.name]));
 for(const preset of presets){
  assert.ok(validMatrix(preset,ids),preset.name);
  const rows=matrixRows(preset);
  assert.ok(rows.length>=3&&rows.length<=MAX_CATEGORIES,preset.name);
  for(const row of rows)assert.ok(row.ids.length>=3&&row.ids.length<=MAX_OPTIONS,`${preset.name}: ${row.name}`);
 }
});
test('todo alimento do catálogo inicial tem ficha completa e aparece em alguma matriz',()=>{
 const used=new Set(presets.flatMap(preset=>preset.items.map(item=>item.id)));
 for(const food of seedFoods){
  assert.ok(keys.every(key=>Number.isFinite(food[key])),food.name);
  assert.ok(used.has(food.id),food.name);
 }
});
test('a primeira opção de cada linha soma um dia perto das metas padrão',()=>{
 const values=total(presets.flatMap(preset=>pick(preset,0)),seedFoods);
 for(const key of keys)assert.ok(Math.abs(values[key]/defaults[key]-1)<.1,`${key}: ${values[key]} de ${defaults[key]}`);
});
test('o ajuste aproxima cada refeição pronta da meta sem zerar nenhuma escolha',()=>{
 for(const [index,preset] of presets.entries()){
  const goal=target(defaults,[index]),worst=values=>Math.max(...keys.map(key=>Math.abs(values[key]/goal[key]-1)));
  for(let column=0;column<MAX_OPTIONS;column++){
   const rows=pick(preset,column),result=solve(rows,seedFoods,goal,true,.25),name=`${preset.name}, coluna ${column+1}`;
   assert.ok(worst(result.values)<=Math.max(.05,worst(total(rows,seedFoods))),name);
   result.rows.forEach((row,i)=>assert.ok(row.g>0&&row.g>=rows[i].g*.25-1,`${name}: ${row.id}`));
   if(['lunch','dinner'].includes(preset.kind))assert.ok(result.within,name);
  }
 }
});
test('matrizes iniciais entram uma única vez e respeitam o que foi excluído',()=>{
 const state=newState();
 assert.equal(seedPresets(state),true);
 assert.equal(state.templates.length,presets.length);
 assert.equal(state.presets,PRESET_VERSION);
 validate(state);
 state.templates.splice(1,1);
 assert.equal(seedPresets(state),false);
 assert.equal(state.templates.length,presets.length-1);
 assert.equal(missingPresets(state).length,1);
 assert.equal(addPresets(state),1);
 assert.equal(addPresets(state),0);
 assert.equal(new Set(state.templates.map(template=>template.id)).size,presets.length);
});
test('editar um modelo não altera o original usado para restaurar',()=>{
 const state=newState();
 seedPresets(state);
 state.templates[0].items.length=0;
 state.templates.shift();
 addPresets(state);
 assert.ok(state.templates.at(-1).items.length>0);
});
test('quem já usava o app recebe as matrizes sem perder alimentos, planos e matrizes próprias',()=>{
 const old={version:1,foods:structuredClone(seedFoods.slice(0,13)),current:{id:'atual',name:'Rascunho',goals:{...defaults},meals:[[{id:'rice',g:80,max:180,fixed:true}],[],[],[]]},plans:[]};
 old.foods[0].kcal=350;
 old.templates=[{id:'minha',name:'Almoço',items:[{id:'rice',group:'Carboidrato / cereal'}]}];
 const state=upgradeState(old);
 seedPresets(state);
 validate(state);
 assert.equal(state.foods.find(food=>food.id==='rice').kcal,350);
 assert.equal(state.foods.length,seedFoods.length);
 assert.deepEqual(state.current.meals[0],old.current.meals[0]);
 assert.equal(state.templates[0].id,'minha');
 // A matriz com o nome da refeição, criada pela pessoa, vale mais que o modelo.
 assert.equal(matrixForMeal(state.current.mealConfig[1],state.templates).id,'minha');
 assert.equal(matrixForMeal(state.current.mealConfig[0],state.templates).id,'preset-breakfast');
});
test('biblioteca ou catálogo cheio não ultrapassa os limites',()=>{
 const full=newState();
 full.templates=Array.from({length:MAX_TEMPLATES-2},(_,i)=>({id:'m'+i,name:'Matriz '+i,items:[{id:'rice',group:'Outro'}]}));
 seedPresets(full);
 assert.equal(full.templates.length,MAX_TEMPLATES);
 validate(full);
 const crowded=newState();
 crowded.foods=[...seedFoods.slice(0,5),...Array.from({length:295},(_,i)=>({...seedFoods[0],id:'f'+i}))].map(food=>structuredClone(food));
 seedPresets(crowded);
 assert.equal(crowded.foods.length,300);
 validate(crowded);
});
