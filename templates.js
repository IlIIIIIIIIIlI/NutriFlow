export const templateGroups=['Proteína','Carboidrato / cereal','Fruta','Leguminosa','Legume','Verdura','Vegetal','Gordura','Outro'];
export function applyTemplate(rows,items,foods,replace=false){
 const result=replace?[]:structuredClone(rows);
 for(const item of items){const food=foods.find(f=>f.id===item.id);if(!food)throw Error('Alimento da matriz não encontrado.');if(!result.some(r=>r.id===item.id))result.push({id:item.id,g:0,max:food.max,fixed:false});}
 return result;
}
export function portionGrams(value,unitGrams=1){return Math.round(value*unitGrams*1000)/1000;}

export const matrixPresets={
 breakfast:['Proteínas','Cereais e carboidratos','Frutas','Gorduras'],
 main:['Proteínas','Carboidratos','Leguminosas','Legumes','Verduras']
};
export function matrixRows(template){
 const groups=new Map((template.categories??[]).map(name=>[name,[]]));
 for(const item of template.items){
  if(!groups.has(item.group))groups.set(item.group,[]);
  groups.get(item.group).push(item.id);
 }
 return [...groups].map(([name,ids])=>({name,ids}));
}
export function validMatrix(template,foodIds){
 if(!Array.isArray(template.items)||!template.items.length||template.items.length>300)return false;
 const categories=template.categories;
 if(categories!==undefined&&(!Array.isArray(categories)||!categories.length||categories.length>5||
   new Set(categories.map(name=>typeof name==='string'?name.trim().toLowerCase():name)).size!==categories.length||
   categories.some(name=>typeof name!=='string'||!name.trim()||name.length>60)))return false;
 const allowed=categories??templateGroups,items=new Set(),sizes=new Map();
 for(const item of template.items){
  if(!item||!foodIds.has(item.id)||items.has(item.id)||!allowed.includes(item.group))return false;
  items.add(item.id);
  const count=(sizes.get(item.group)||0)+1;
  if(categories&&count>5)return false;
  sizes.set(item.group,count);
 }
 return true;
}
