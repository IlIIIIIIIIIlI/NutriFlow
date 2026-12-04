export const templateGroups=['Proteína','Carboidrato / cereal','Fruta','Leguminosa','Legume','Verdura','Vegetal','Gordura','Outro'];
export function applyTemplate(rows,items,foods,replace=false){
 const result=replace?[]:structuredClone(rows);
 for(const item of items){
  const food=foods.find(food=>food.id===item.id);
  if(!food)throw Error('Alimento da matriz não encontrado.');
  const existing=result.find(row=>row.id===item.id);
  const previous=existing??rows.find(row=>row.id===item.id);
  const amount=item.amount;
  if(amount!==undefined&&(!Number.isFinite(amount)||amount<=0||amount>2000))throw Error('Quantidade equivalente inválida.');
  const g=previous?.fixed?previous.g:amount??previous?.g??0;
  if(existing)existing.g=g;
  else result.push(previous?{...previous,g}:{id:item.id,g,max:food.max,fixed:false});
 }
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
 return [...groups].map(([name,ids])=>{
  const reference=template.references?.find(rule=>rule.group===name);
  return reference?{name,ids,reference}:{name,ids};
 });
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
 if(template.references!==undefined){
  if(!Array.isArray(template.references)||template.references.length>allowed.length)return false;
  const groups=new Set();
  for(const rule of template.references){
   if(!rule||groups.has(rule.group)||!template.items.some(item=>item.id===rule.foodId&&item.group===rule.group)||
    !Object.hasOwn(matrixNutrients,rule.nutrient)||!Number.isFinite(rule.amount)||rule.amount<=0||rule.amount>2000)return false;
   if(rule.portionSize!==undefined&&(!Number.isFinite(rule.portionSize)||rule.portionSize<=0||rule.portionSize>10000))return false;
   groups.add(rule.group);
  }
 }
 return true;
}

export const matrixNutrients={p:'Proteínas',c:'Carboidratos',f:'Gorduras',kcal:'Energia'};

export function equivalentAmount(reference,food,foods){
 const source=foods.find(item=>item.id===reference.foodId);
 const sourceValue=source?.[reference.nutrient];
 const targetValue=food?.[reference.nutrient];
 if(!(sourceValue>0&&targetValue>0))return null;
 const amount=portionGrams(reference.amount,sourceValue/targetValue);
 return amount>0&&amount<=2000?amount:null;
}
