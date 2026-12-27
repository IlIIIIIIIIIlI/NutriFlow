import {labelInfoFor} from './food-labels.js';
import {preferredMeasure} from './measures.js';

export const MAX_CATEGORIES=5;
export const MAX_OPTIONS=5;
export const MAX_AMOUNT=2000;
export const templateGroups=['Proteína','Carboidrato / cereal','Fruta','Leguminosa','Legume','Verdura','Vegetal','Gordura','Outro'];
export const matrixNutrients={p:'Proteínas',c:'Carboidratos',f:'Gorduras',kcal:'Energia'};

const fold=text=>String(text).trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const validAmount=amount=>Number.isFinite(amount)&&amount>0&&amount<=MAX_AMOUNT;

export function applyTemplate(rows,items,foods,replace=false){
 const result=replace?[]:structuredClone(rows);
 for(const item of items){
  const food=foods.find(food=>food.id===item.id);
  if(!food)throw Error('Alimento da matriz não encontrado.');
  const existing=result.find(row=>row.id===item.id);
  const previous=existing??rows.find(row=>row.id===item.id);
  const amount=item.amount;
  if(amount!==undefined&&!validAmount(amount))throw Error('Quantidade equivalente inválida.');
  const g=previous?.fixed?previous.g:amount??previous?.g??0;
  if(existing)existing.g=g;
  else result.push(previous?{...previous,g}:{id:item.id,g,max:food.max,fixed:false});
 }
 return result;
}
export function portionGrams(value,unitGrams=1){return Math.round(value*unitGrams*1000)/1000;}
// Precisão de balança de cozinha: 1 g; abaixo de 10 g, 0,1 g.
export const roundPortion=g=>g>=10?Math.round(g):Math.round(g*10)/10;

export function matrixRows(template){
 const groups=new Map((template.categories??[]).map(name=>[name,[]]));
 for(const item of template.items){
  if(!groups.has(item.group))groups.set(item.group,[]);
  groups.get(item.group).push(item.id);
 }
 return [...groups].map(([name,ids])=>{
  const reference=template.references?.find(rule=>rule.group===name);
  return reference?{name,ids,reference}:{name,ids};
 });
}

export function validMatrix(template,foodIds){
 if(!Array.isArray(template.items)||!template.items.length||template.items.length>300)return false;
 const categories=template.categories;
 if(categories!==undefined&&(!Array.isArray(categories)||!categories.length||categories.length>MAX_CATEGORIES||
   new Set(categories.map(name=>typeof name==='string'?name.trim().toLowerCase():name)).size!==categories.length||
   categories.some(name=>typeof name!=='string'||!name.trim()||name.length>60)))return false;
 const allowed=categories??templateGroups,items=new Set(),sizes=new Map();
 for(const item of template.items){
  if(!item||!foodIds.has(item.id)||items.has(item.id)||!allowed.includes(item.group))return false;
  if(item.amount!==undefined&&!validAmount(item.amount))return false;
  items.add(item.id);
  const count=(sizes.get(item.group)||0)+1;
  if(categories&&count>MAX_OPTIONS)return false;
  sizes.set(item.group,count);
 }
 if(template.references!==undefined){
  if(!Array.isArray(template.references)||template.references.length>allowed.length)return false;
  const groups=new Set();
  for(const rule of template.references){
   if(!rule||groups.has(rule.group)||!template.items.some(item=>item.id===rule.foodId&&item.group===rule.group)||
    !Object.hasOwn(matrixNutrients,rule.nutrient)||!validAmount(rule.amount))return false;
   if(rule.portionSize!==undefined&&(!Number.isFinite(rule.portionSize)||rule.portionSize<=0||rule.portionSize>10000))return false;
   groups.add(rule.group);
  }
 }
 return true;
}

export function equivalentAmount(reference,food,foods){
 const source=foods.find(item=>item.id===reference.foodId);
 const sourceValue=source?.[reference.nutrient];
 const targetValue=food?.[reference.nutrient];
 if(!(sourceValue>0&&targetValue>0))return null;
 const amount=portionGrams(reference.amount,sourceValue/targetValue);
 return validAmount(amount)?amount:null;
}

// Porção usada quando a matriz não diz quanto: a do rótulo, a medida caseira ou 100 g/mL.
export function defaultPortion(food){
 return [labelInfoFor(food).serving?.amount,preferredMeasure(food)?.amount].find(validAmount)??100;
}

// Quanto a opção leva para a refeição. null: a linha é igualada e este alimento não tem o nutriente.
export function rowAmount(reference,food,foods,own){
 if(!reference)return own??defaultPortion(food);
 if(reference.foodId===food.id)return reference.amount;
 const amount=equivalentAmount(reference,food,foods);
 return amount===null?null:Math.max(.1,roundPortion(amount));
}
export function optionAmount(template,id,foods){
 const item=template.items.find(item=>item.id===id),food=foods.find(food=>food.id===id);
 if(!item||!food)return null;
 return rowAmount(template.references?.find(rule=>rule.group===item.group),food,foods,item.amount);
}

// Grupo de alimentos que costuma preencher uma categoria, reconhecido pelo nome dela.
const categoryWords=[
 ['p',/prote|carne|peixe|\bovos?\b/],
 ['veg',/verdura|legumes?\b|vegeta|salada|folha/],
 ['fruit',/fruta/],
 ['c',/leguminosa|feij|carbo|cerea|massa|\bp(ao|aes)\b|raiz|raizes|tuberculo/],
 ['f',/gordura|oleagin|castanha|azeite/]
];
export const categoryGroup=name=>categoryWords.find(([,words])=>words.test(fold(name)))?.[0];

// Nutriente que costuma fazer sentido igualar na categoria ou, se o nome não ajudar, no grupo do alimento.
export const suggestNutrient=(name,food)=>({p:'p',c:'c',fruit:'c',f:'f'})[categoryGroup(name)??food.group]??'';

// Inclui uma opção na linha. A primeira de uma linha vazia define a porção que as próximas vão igualar.
export function addOption(template,group,food){
 const next=structuredClone(template),nutrient=suggestNutrient(group,food);
 if(!next.items.some(item=>item.group===group)&&food[nutrient]>0)
  next.references=[...(next.references??[]).filter(rule=>rule.group!==group),{group,foodId:food.id,nutrient,amount:defaultPortion(food)}];
 next.items.push({id:food.id,group});
 return next;
}

// Passo dos botões − e +: a medida caseira, quando existe, ou múltiplos redondos.
export function stepPortion(row,food,direction){
 const step=preferredMeasure(food)?.amount??(row.max<=60?1:row.max<=150?5:10),position=row.g/step;
 const next=direction>0?Math.floor(position+1e-6)+1:Math.ceil(position-1e-6)-1;
 return Math.max(0,Math.min(MAX_AMOUNT,portionGrams(next,step)));
}

export function toggleOption(rows,template,id,foods){
 if(rows.some(row=>row.id===id))return rows.filter(row=>row.id!==id);
 const amount=optionAmount(template,id,foods);
 if(amount===null)throw Error('Esta opção não tem equivalência na linha.');
 return applyTemplate(rows,[{id,amount}],foods);
}

// Matriz exibida em cada refeição: a escolhida, a que o usuário nomeou como a refeição ou a do mesmo tipo.
export function matrixForMeal(config,templates){
 return templates.find(template=>template.id===config.matrix)
  ??templates.find(template=>!template.kind&&fold(template.name)===fold(config.name))
  ??templates.find(template=>template.kind===config.kind)
  ??null;
}
