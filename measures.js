const aliases={
 unidade:'unidade',unidades:'unidade',unit:'unidade',units:'unidade',
 ovo:'ovo',ovos:'ovo',egg:'ovo',eggs:'ovo',
 fatia:'fatia',fatias:'fatia',slice:'fatia',slices:'fatia',
 quadrado:'quadradinho',quadrados:'quadradinho',quadradinho:'quadradinho',quadradinhos:'quadradinho',square:'quadradinho',squares:'quadradinho',
 file:'filé',files:'filé',fillet:'filé',fillets:'filé',
 porcao:'porção',porcoes:'porção',portion:'porção',portions:'porção',
 xicara:'xícara',xicaras:'xícara',cup:'xícara',cups:'xícara',
 copo:'copo',copos:'copo',colher:'colher',colheres:'colher',
 'colher de sopa':'colher de sopa','colheres de sopa':'colher de sopa',
 'colher de cha':'colher de chá','colheres de cha':'colher de chá'
};
const clean=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const mass=/^(g|gm|kg|mg|gramas?)$/;
const volume=/^(ml|cl|dl|l|litros?)$/;
const unitOf=unit=>mass.test(unit)?'g':volume.test(unit)?'mL':null;
const factors={kg:1000,mg:.001,l:1000,litro:1000,litros:1000,dl:100,cl:10};

function massOrVolume(text){
 const pattern=/(\d+(?:[.,]\d+)?)\s*(ml|cl|dl|kg|mg|gm|gramas?|litros?|l|g)\b/;
 const found=clean(text).match(pattern);
 if(!found)return null;
 return {base:unitOf(found[2]),amount:Number(found[1].replace(',','.'))*(factors[found[2]]??1)};
}

export function baseUnit(food){return food.amountBase==='mL'?'mL':'g';}

export function productBase(product){
 const nutrition=clean(product.nutrition_data_per).replace(/\s/g,'');
 const explicit=nutrition==='100ml'?'mL':null;
 const signals=[
  unitOf(clean(product.serving_quantity_unit)),massOrVolume(product.serving_size)?.base,
  unitOf(clean(product.product_quantity_unit)),massOrVolume(product.quantity)?.base
 ].filter(Boolean);
 const serving=signalsForServing(product);
 if(new Set([...(explicit?[explicit]:[]),...signals]).size>1)return null;
 if(!explicit&&!['100g','serving'].includes(nutrition))return null;
 if(nutrition==='serving'&&!serving)return null;
 return explicit??signals[0]??null;
}

function signalsForServing(product){
 return unitOf(clean(product.serving_quantity_unit))??massOrVolume(product.serving_size)?.base??null;
}

export function sourcePortion(product,base){
 if(!base)return null;
 const text=String(product.serving_size??'').trim().slice(0,120);
 const written=massOrVolume(text);
 const servingUnit=clean(product.serving_quantity_unit);
 const declared=Number(String(product.serving_quantity??'').replace(',','.'))*(factors[servingUnit]??1);
 const measured=Number.isFinite(declared)&&declared>0&&unitOf(servingUnit)===base?declared:null;
 if(written&&(written.base!==base||(measured!==null&&Math.abs(written.amount-measured)>.11)))return null;
 const amount=measured??written?.amount;
 return amount>0&&amount<=10000?{amount,base,text}:null;
}

export function sourceMeasure(product,base){
 const portion=sourcePortion(product,base);
 if(!portion)return null;
 const {amount}=portion;
 const serving=clean(portion.text.replace(/[½¼¾]/g,c=>({'½':' 1/2 ','¼':' 1/4 ','¾':' 3/4 '}[c])));
 // Recognize only explicit counts and named measures, excluding bare weights such as "70 g".
 const terms=Object.keys(aliases).sort((a,b)=>b.length-a.length).join('|');
 const countPattern=new RegExp('(?:^|[^\\d/.,])([0-9]+(?:\\s*/\\s*[0-9]+|[.,][0-9]+)?)\\s*('+terms+')\\b');
 const match=serving.match(countPattern);
 if(!match||!amount)return null;
 const parts=match[1].split('/').map(value=>Number(value.replace(',','.')));
 const count=parts.length===2?parts[0]/parts[1]:parts[0];
 const measure={label:aliases[match[2]],amount:amount/count,source:'off'};
 return validMeasure(measure)?measure:null;
}

export function validMeasure(measure){
 return Boolean(measure&&typeof measure.label==='string'&&measure.label.trim()&&measure.label.length<=60&&
  Number.isFinite(measure.amount)&&measure.amount>=.1&&measure.amount<=2000&&['off','tbca','manual'].includes(measure.source));
}

export function preferredMeasure(food){
 if(validMeasure(food.measure))return food.measure;
 if(food.measure===null)return null;
 if(baseUnit(food)==='g'&&food.unitGrams)return {label:'unidade',amount:food.unitGrams,source:'manual'};
 // TBCA BRC0012J, ovo de galinha inteiro cru, unidade média comestível.
 if(food.id==='egg'&&food.name==='Ovo inteiro'&&food.source==='TACO #489')
  return {label:'ovo médio sem casca',amount:50,source:'tbca'};
 return null;
}
