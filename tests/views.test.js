import test from 'node:test';
import assert from 'node:assert/strict';
import {foods} from '../foods.js';
import {defaults} from '../core.js';
import {defaultMeals} from '../meals.js';
import {matrixForMeal,matrixRows,toggleOption} from '../templates.js';
import {seedPresets} from '../presets.js';
import {builderView,mealSummary,planStatus} from '../builder.js';
import {aggregate,dayView} from '../day.js';
import {matricesView} from '../matrices.js';
import {catalogView,equivalenceTable,foodForm} from '../catalog.js';
import {planPreview,plansView} from '../plans.js';
import {gaugeState} from '../ui.js';

const ui=()=>({view:'builder',meal:0,query:'',group:'all',dayTab:'meals',listScope:'day',removedMeal:null});
function newState(){
 const state={version:2,foods:structuredClone(foods),current:{id:'atual',name:'Meu plano',goals:{...defaults},...defaultMeals()},plans:[],templates:[]};
 seedPresets(state);
 return state;
}
const count=(html,text)=>html.split(text).length-1;

test('o cardápio abre com a matriz da refeição, já no primeiro uso',()=>{
 const state=newState();
 for(const [index,meal] of state.current.mealConfig.entries()){
  const html=builderView(state,{...ui(),meal:index}),matrix=matrixForMeal(meal,state.templates);
  assert.equal(matrix.kind,meal.kind);
  assert.ok(html.includes('class="matrix"'));
  assert.equal(count(html,'class="bus"'),matrixRows(matrix).length);
  assert.equal(count(html,'data-action="toggle"'),matrix.items.length);
  assert.equal(count(html,'data-action="toggle"')-count(html,'aria-pressed="false"'),0);
 }
});
test('opção escolhida aparece marcada na matriz e nas porções, com a soma da refeição e do dia',()=>{
 const state=newState(),matrix=matrixForMeal(state.current.mealConfig[0],state.templates);
 state.current.meals[0]=toggleOption([],matrix,'egg',state.foods);
 const html=builderView(state,ui());
 assert.match(html,/data-id="egg" aria-pressed="true"/);
 assert.equal(count(html,'class="portion '),1);
 assert.match(html,/data-gauge="meal-kcal"[\s\S]*?<strong>143<\/strong>/);
 assert.match(html,/data-gauge="day-p"[\s\S]*?<strong>13<\/strong>/);
 assert.match(mealSummary(state,0),/^Café da manhã: 1 alimento, 143 kcal de 480$/);
});
test('sem matrizes, o cardápio oferece criar ou restaurar e continua utilizável',()=>{
 const state=newState();
 state.templates=[];
 const html=builderView(state,ui());
 assert.match(html,/data-action="newmatrix"/);
 assert.match(html,/data-action="restorepresets"/);
 assert.match(html,/data-action="searchfood"/);
 assert.match(matricesView(state),/Nenhuma matriz/);
});
test('refeição sem matriz do seu tipo só oferece restaurar modelos que faltam',()=>{
 const state=newState();
 state.templates[0].kind='lunch';
 const html=builderView(state,ui());
 assert.match(html,/Nenhuma matriz nesta refeição/);
 assert.match(html,/<option value="">Nenhuma<\/option>/);
 assert.ok(!html.includes('data-action="restorepresets"'));
 state.templates.splice(0,1);
 assert.match(builderView(state,ui()),/data-action="restorepresets"/);
});
test('situação do plano distingue rascunho, salvo e alterado',()=>{
 const state=newState();
 assert.equal(planStatus(state).text,'Rascunho');
 state.plans.push(structuredClone(state.current));
 assert.equal(planStatus(state).saved,true);
 state.current.goals.p=140;
 assert.deepEqual(planStatus(state),{text:'Alterações não salvas',saved:false});
});
test('medidores informam situação, preenchimento e subtotal de dados parciais',()=>{
 const goals={kcal:500,p:30,c:60,f:15},gauge=(key,values)=>gaugeState(key,values,goals);
 assert.deepEqual(gauge('kcal',{kcal:250}),{status:'low',value:'250',goal:'500',fill:.5,note:'faltam 250'});
 assert.deepEqual(gauge('p',{p:30.4}),{status:'ok',value:'30,4',goal:'30',fill:1,note:'na meta'});
 assert.deepEqual(gauge('f',{f:18}),{status:'high',value:'18',goal:'15',fill:1,note:'3 acima'});
 assert.equal(gauge('f',{f:14.3}).note,'na meta');
 assert.equal(gauge('f',{f:13.5}).note,'falta 1,5');
 assert.deepEqual(gauge('c',{c:20,missing:['c']}),{status:'partial',value:'≥ 20',goal:'60',fill:20/60,note:'subtotal'});
 assert.equal(gaugeState('p',{p:0},{p:0}).fill,0);
});
test('lista de ingredientes soma o mesmo alimento entre refeições',()=>{
 const meals=[[{id:'rice',g:80},{id:'egg',g:50}],[{id:'rice',g:70}],[]];
 assert.deepEqual(aggregate({meals},[0,1,2]),[{id:'rice',g:150},{id:'egg',g:50}]);
 assert.deepEqual(aggregate({meals},[1]),[{id:'rice',g:70}]);
});
test('equivalências acima do limite por alimento não são sugeridas',()=>{
 const html=equivalenceTable(foods.filter(food=>food.id==='banana'));
 assert.match(html,/126\u00a0g/);
 assert.ok(!html.includes('10.000'));
});
test('textos digitados são escapados em todas as telas',()=>{
 const state=newState(),attack='"><img src=x onerror=alert(1)>',index=0;
 state.foods.find(food=>food.id==='egg').name=attack;
 state.foods.find(food=>food.id==='egg').basis=attack;
 state.foods.find(food=>food.id==='egg').source=attack;
 state.foods.find(food=>food.id==='egg').measure={label:attack,amount:50,source:'manual'};
 state.current.name=attack;
 state.current.mealConfig[index].name=attack;
 state.templates[index].name=attack;
 state.templates[index].categories[0]=attack;
 for(const item of [...state.templates[index].items,...state.templates[index].references])if(item.group==='Proteínas')item.group=attack;
 state.current.meals[index]=toggleOption([],state.templates[index],'egg',state.foods);
 state.plans=[structuredClone(state.current)];
 const removed={planId:'atual',item:{config:{name:attack}}};
 const screens={
  cardapio:builderView(state,{...ui(),removedMeal:removed}),dia:dayView(state,ui()),ingredientes:dayView(state,{...ui(),dayTab:'list'}),
  matrizes:matricesView(state),alimentos:catalogView(state,ui()),planos:plansView(state),previa:planPreview(state.plans[0],state.foods),
  equivalencias:equivalenceTable(state.foods),formulario:foodForm(state.foods.find(food=>food.id==='egg'),false)
 };
 for(const [name,html] of Object.entries(screens)){
  assert.ok(html.includes('&lt;img'),name);
  assert.ok(!html.includes('<img src=x'),name);
 }
});
