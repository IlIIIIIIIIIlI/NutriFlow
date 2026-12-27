import {foods as seedFoods} from './foods.js';
import {validMatrix} from './templates.js';
import {MAX_FOODS,MAX_TEMPLATES} from './core.js';

// Aumente ao publicar novas matrizes iniciais; quem já excluiu as antigas não as recebe de volta.
export const PRESET_VERSION=1;

// Linha igualada: [categoria, nutriente, gramas do primeiro alimento, alimentos].
// Linha livre: [categoria, {alimento: gramas}].
// Escolher a primeira opção de cada linha chega perto da meta padrão da refeição.
const definitions=[
 ['breakfast','Café da manhã',[
  ['Proteínas','p',100,['egg','chicken','tuna','tofu','plantprotein']],
  ['Cereais e carboidratos','c',50,['bread','wholebread','oats','cornmeal','sweetpotato']],
  ['Frutas','c',100,['banana','papaya','apple','orange','pineapple']],
  ['Gorduras','f',60,['avocado','peanuts','cashew','brazilnut','oil']]
 ]],
 ['lunch','Almoço',[
  ['Proteínas','p',120,['chicken','beef','hake','pork','egg']],
  ['Carboidratos','c',80,['rice','brownrice','pasta','sweetpotato','cassava']],
  ['Leguminosas','c',40,['beans','blackbeans','lentils','chickpeas']],
  ['Legumes e verduras',{carrot:80,broccoli:80,tomato:100,lettuce:40,kale:50}],
  ['Gorduras','f',13,['oil','avocado','cashew','brazilnut']]
 ]],
 ['afternoon','Café da tarde',[
  ['Proteínas','p',60,['chicken','egg','tuna','tofu','plantprotein']],
  ['Cereais e carboidratos','c',50,['wholebread','bread','oats','cornmeal','sweetpotato']],
  ['Frutas','c',130,['apple','banana','papaya','strawberry','orange']],
  ['Gorduras','f',15,['peanuts','cashew','brazilnut','avocado']]
 ]],
 ['preworkout','Pré treino',[
  ['Frutas','c',90,['banana','apple','papaya','orange','pineapple']],
  ['Carboidratos','c',20,['oats','bread','wholebread','sweetpotato','cornmeal']],
  ['Proteínas','p',15,['plantprotein','egg','chicken','tofu']],
  ['Gorduras','f',8,['peanuts','cashew','brazilnut','avocado']]
 ]],
 ['dinner','Janta',[
  ['Proteínas','p',120,['hake','salmon','chicken','beef','egg']],
  ['Carboidratos','c',350,['potato','sweetpotato','cassava','brownrice','pasta']],
  ['Legumes',{broccoli:80,zucchini:100,carrot:80,beet:60,tomato:100}],
  ['Verduras',{lettuce:40,arugula:30,kale:50,spinach:50}],
  ['Gorduras','f',10,['oil','avocado','cashew','brazilnut']]
 ]],
 ['supper','Ceia',[
  ['Frutas','c',120,['papaya','strawberry','apple','banana','pineapple']],
  ['Proteínas','p',50,['egg','tofu','plantprotein','tuna']],
  ['Gorduras','f',4,['brazilnut','cashew','peanuts','avocado']]
 ]]
];

export const presets=definitions.map(([kind,name,rows])=>{
 const template={id:'preset-'+kind,name,kind,categories:rows.map(([group])=>group),items:[],references:[]};
 for(const [group,rule,amount,ids] of rows){
  if(typeof rule==='string'){
   template.references.push({group,foodId:ids[0],nutrient:rule,amount});
   template.items.push(...ids.map(id=>({id,group})));
  }else template.items.push(...Object.entries(rule).map(([id,amount])=>({id,group,amount})));
 }
 return template;
});

export const missingPresets=state=>presets.filter(preset=>!state.templates.some(template=>template.id===preset.id));

export function addPresets(state){
 let added=0;
 for(const preset of missingPresets(state)){
  if(state.templates.length>=MAX_TEMPLATES)break;
  for(const {id} of preset.items){
   if(state.foods.length>=MAX_FOODS||state.foods.some(food=>food.id===id))continue;
   const food=seedFoods.find(food=>food.id===id);
   if(food)state.foods.push(structuredClone(food));
  }
  const known=new Set(state.foods.map(food=>food.id));
  const template=structuredClone(preset);
  template.items=template.items.filter(item=>known.has(item.id));
  template.references=template.references.filter(rule=>known.has(rule.foodId));
  if(!validMatrix(template,known))continue;
  state.templates.push(template);
  added++;
 }
 return added;
}

// Entrega as matrizes iniciais uma única vez, também para quem já usava o aplicativo.
export function seedPresets(state){
 state.templates??=[];
 if((state.presets??0)>=PRESET_VERSION)return false;
 addPresets(state);
 state.presets=PRESET_VERSION;
 return true;
}
