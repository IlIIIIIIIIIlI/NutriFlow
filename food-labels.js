import {baseUnit,sourcePortion} from './measures.js';

export const highNutrients={
 sugars:'Alto em açúcares',
 fat:'Alto em gorduras totais',
 'saturated-fat':'Alto em gorduras saturadas',
 salt:'Alto em sal'
};
export const novaGroups={
 1:'In natura ou minimamente processado',
 2:'Ingrediente culinário processado',
 3:'Alimento processado',
 4:'Alimento ultraprocessado'
};

export function cleanLabelInfo(info,base){
 const result={};
 const serving=info?.serving;
 if(serving?.base===base&&Number.isFinite(serving.amount)&&serving.amount>0&&serving.amount<=10000){
  result.serving={amount:serving.amount,base,text:typeof serving.text==='string'?serving.text.slice(0,120):''};
 }
 if(typeof info?.score==='string'&&/^[a-e]$/.test(info.score))result.score=info.score;
 if(Number.isInteger(info?.nova)&&Object.hasOwn(novaGroups,info.nova))result.nova=info.nova;
 const high=Array.isArray(info?.high)?Object.keys(highNutrients).filter(key=>info.high.includes(key)):[];
 if(Array.isArray(info?.high))result.high=high;
 return result;
}

export function productLabels(product,base){
 const high=Object.keys(highNutrients).filter(key=>product.nutrient_levels?.[key]==='high'||
  (product.nutrient_levels?.[key]===undefined&&Array.isArray(product.nutrient_levels_tags)&&
   product.nutrient_levels_tags.includes('en:'+key+'-in-high-quantity')));
 return cleanLabelInfo({
  serving:sourcePortion(product,base),
  score:String(product.nutriscore_grade??'').trim().toLowerCase(),
  nova:Number(product.nova_group),
  high:high.length||Object.keys(highNutrients).every(key=>['low','moderate','high'].includes(product.nutrient_levels?.[key]))?high:undefined
 },base);
}

export function labelInfoFor(food){
 return cleanLabelInfo(food.labelInfo,baseUnit(food));
}
