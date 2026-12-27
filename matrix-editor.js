import {ask,openPanel} from './dialogs.js';
import {icon} from './icons.js';
import {baseUnit} from './measures.js';
import {mealTypes} from './meals.js';
import {openFoodSearch} from './off-ui.js';
import {presets} from './presets.js';
import {categoryGroup,defaultPortion,matrixNutrients,matrixRows,optionAmount,rowAmount,suggestNutrient,validMatrix,MAX_AMOUNT,MAX_CATEGORIES,MAX_OPTIONS} from './templates.js';
import {esc,fmt,foodImage,iconButton,measureText,plural} from './ui.js';

const starter=kind=>(presets.find(preset=>preset.kind===kind)??presets[0]).categories;
const blankRow=name=>({name,nutrient:'',base:null,options:[],chosen:false});

/* Cada linha guarda as porções prontas. Numa linha igualada, "base" é o alimento cuja porção vale;
   as demais são recalculadas para entregar o mesmo nutriente. Editar uma porção faz dela a base. */
function toRows(template,foods){
 return matrixRows(template).map(row=>({
  name:row.name,nutrient:row.reference?.nutrient??'',base:row.reference?.foodId??null,chosen:true,
  options:row.ids.map(id=>({id,amount:optionAmount(template,id,foods)}))
 }));
}

export function openMatrixEditor({template,foods,onSave,onImport}){
 const isNew=!template.items.length;
 const rows=isNew?starter(template.kind).map(blankRow):toRows(template,foods);
 // Matrizes antigas, sem categorias próprias, podem passar dos limites atuais; nomes e linhas delas ficam como estão.
 const legacy=!isNew&&!template.categories&&(rows.length>MAX_CATEGORIES||rows.some(row=>row.options.length>MAX_OPTIONS));
 const getFood=id=>foods.find(food=>food.id===id);
 let name=template.name,kind=template.kind??'',dirty=false;

 const reference=row=>{const base=row.nutrient&&row.options.find(option=>option.id===row.base);return base?{foodId:base.id,nutrient:row.nutrient,amount:base.amount}:null;};
 const provides=(option,nutrient)=>getFood(option.id)[nutrient]>0;
 function recompute(row){
  const rule=reference(row);
  if(rule)for(const option of row.options)option.amount=rowAmount(rule,getFood(option.id),foods);
 }
 function equalize(row,nutrient){
  const base=nutrient?row.options.find(option=>option.id===row.base&&provides(option,nutrient))??row.options.find(option=>provides(option,nutrient)):null;
  row.nutrient=base?nutrient:'';
  row.base=base?.id??null;
  if(base)base.amount??=defaultPortion(getFood(base.id));
  else for(const option of row.options)option.amount??=defaultPortion(getFood(option.id));
  recompute(row);
  return Boolean(base)||!nutrient;
 }
 function place(row,id,index=row.options.length){
  const food=getFood(id),previous=row.options[index];
  row.options.splice(index,previous?1:0,{id,amount:defaultPortion(food)});
  if(!row.chosen&&row.options.length===1)return equalize(row,suggestNutrient(row.name,food));
  if(!row.nutrient)return;
  // Ao trocar a base, outra opção assume a porção equivalente e a linha continua valendo o mesmo.
  if(previous?.id===row.base)row.base=row.options.find(option=>option.id!==id&&option.amount!==null&&provides(option,row.nutrient))?.id??null;
  equalize(row,row.nutrient);
 }

 const dialog=openPanel({title:isNew?'Nova matriz':'Editar matriz',size:'wide',body:'<form class="matrix-editor" novalidate></form>',
  beforeClose:()=>!dirty||ask({title:'Descartar alterações?',text:'O que você mudou nesta matriz será perdido.',confirm:'Descartar',danger:true})});
 const form=dialog.querySelector('form');

 function optionCell(row,rowIndex,option,index){
  const food=getFood(option.id),label=esc(food.name),missing=option.amount===null,key=`${rowIndex}-${esc(option.id)}`;
  return `<div class="editor-cell" data-row="${rowIndex}" data-index="${index}">
   <button type="button" class="editor-food" data-do="swap" data-key="swap-${key}" aria-label="Trocar ${label}"><img src="${foodImage(food)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${label}</span></button>
   <label class="amount"><span class="sr">Porção de ${label} em ${baseUnit(food)}</span><input type="number" inputmode="decimal" min="0.1" max="${MAX_AMOUNT}" step="any" value="${missing?'':option.amount}" ${missing?'disabled':''} data-amount data-key="amount-${key}"><span aria-hidden="true">${baseUnit(food)}</span></label>
   <small data-measure>${missing?'Sem equivalente':esc(measureText(food,option.amount))}</small>
   ${iconButton('close','Tirar '+food.name+' da matriz',`data-do="remove"`)}</div>`;
 }
 function rowNote(row){
  const rule=reference(row);
  if(!rule)return row.options.length?'Cada opção tem a sua porção.':'';
  const value=rule.amount*getFood(rule.foodId)[rule.nutrient]/100;
  return rule.nutrient==='kcal'?`${fmt(value,0)} kcal por opção.`:`${fmt(value)} g de ${matrixNutrients[rule.nutrient].toLowerCase()} por opção.`;
 }
 function rowPanel(row,index){
  return `<fieldset class="editor-row"><legend class="sr">Categoria ${index+1}</legend>
   <div class="editor-side"><label>Categoria<input data-name="${index}" data-key="name-${index}" maxlength="60" list="category-names" value="${esc(row.name)}" placeholder="Ex.: Proteínas" ${legacy?'readonly':''}></label>
    <label>Igualar porções por<select data-nutrient="${index}" data-key="nutrient-${index}" ${row.options.length?'':'disabled'}><option value="">Não igualar</option>${Object.entries(matrixNutrients).map(([value,label])=>`<option value="${value}" ${value===row.nutrient?'selected':''}>${label}</option>`).join('')}</select></label>
    <p class="muted" data-note>${rowNote(row)}</p>
    ${legacy?'':iconButton('trash','Remover categoria '+(row.name||index+1),`data-do="drop" data-row="${index}"`)}</div>
   <div class="editor-cells">${row.options.map((option,position)=>optionCell(row,index,option,position)).join('')}
    ${!legacy&&row.options.length<MAX_OPTIONS?`<button type="button" class="cell-add" data-do="add" data-row="${index}" data-key="add-${index}">${icon('plus')}<span>Adicionar opções</span></button>`:''}</div></fieldset>`;
 }
 function render(focusKey=document.activeElement?.dataset?.key){
  form.innerHTML=`<div class="editor-meta"><label>Nome da matriz<input name="name" data-key="matrix-name" maxlength="100" value="${esc(name)}" placeholder="Ex.: Almoço da semana"></label>
    <label>Sugerir para<select name="kind" data-key="matrix-kind"><option value="">Qualquer refeição</option>${mealTypes.map(type=>`<option value="${type.kind}" ${type.kind===kind?'selected':''}>${type.name}</option>`).join('')}</select></label></div>
   <p class="muted">Ao igualar uma linha, mude a porção de qualquer opção e as outras acompanham para entregar o mesmo nutriente.</p>
   ${rows.map(rowPanel).join('')}
   ${!legacy&&rows.length<MAX_CATEGORIES?`<button type="button" data-do="category" data-key="category">${icon('plus')}<span>Adicionar categoria</span></button>`:''}
   <datalist id="category-names">${[...new Set(presets.flatMap(preset=>preset.categories))].map(category=>`<option value="${esc(category)}">`).join('')}</datalist>
   <footer class="dialog-foot"><p class="form-error" role="alert"></p><button type="button" data-close>Cancelar</button><button class="primary">${icon('save')}<span>Salvar matriz</span></button></footer>`;
  if(focusKey)form.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({preventScroll:true});
 }
 const change=focusKey=>{dirty=true;render(focusKey);};
 const fail=(message,selector)=>{form.querySelector('.form-error').textContent=message;const field=selector&&form.querySelector(selector);field?.setAttribute('aria-invalid','true');field?.focus();};

 // swapIndex: troca uma opção; sem ele, inclui várias em sequência até completar a linha.
 function choose(rowIndex,swapIndex){
  const row=rows[rowIndex],taken=()=>new Set(rows.flatMap(item=>item.options.map(option=>option.id)));
  const room=()=>MAX_OPTIONS-row.options.length;
  const picker=openFoodSearch({
   title:swapIndex===undefined?`Opções de ${esc(row.name||'categoria '+(rowIndex+1))}`:`Trocar ${esc(getFood(row.options[swapIndex].id).name)}`,
   context:'matrix',group:categoryGroup(row.name),foods:()=>foods,hasFood:id=>taken().has(id),
   onAdd(food){
    const saved=getFood(food.id)??onImport(food);
    if(!saved||taken().has(saved.id))return false;
    place(row,saved.id,swapIndex);
    change(null);
    if(swapIndex!==undefined||room()<=0)picker.close();
    return true;
   }
  });
  picker.addEventListener('close',()=>form.querySelector(`[data-key="${row.options.length<MAX_OPTIONS?'add-'+rowIndex:'nutrient-'+rowIndex}"]`)?.focus({preventScroll:true}));
 }

 form.onclick=event=>{
  const button=event.target.closest('[data-do]');
  if(!button)return;
  const holder=button.closest('[data-row]'),rowIndex=Number(holder?.dataset.row),index=Number(holder?.dataset.index),row=rows[rowIndex];
  ({
   add:()=>choose(rowIndex),
   swap:()=>choose(rowIndex,index),
   remove(){
    const [removed]=row.options.splice(index,1);
    if(!row.options.length)row.chosen=false;
    if(removed.id===row.base)equalize(row,row.nutrient);
    change('add-'+rowIndex);
   },
   drop(){rows.splice(rowIndex,1);if(!rows.length)rows.push(blankRow(''));change('category');},
   category(){rows.push(blankRow(''));change('name-'+(rows.length-1));}
  })[button.dataset.do]();
 };
 form.oninput=event=>{
  const field=event.target;
  dirty=true;
  field.removeAttribute('aria-invalid');
  if(field.name==='name')name=field.value;
  if(field.dataset.name!==undefined)rows[Number(field.dataset.name)].name=field.value;
  if(field.dataset.amount===undefined)return;
  const holder=field.closest('[data-row]'),row=rows[Number(holder.dataset.row)],option=row.options[Number(holder.dataset.index)],value=Number(field.value);
  if(!(value>0&&value<=MAX_AMOUNT))return;
  option.amount=value;
  if(row.nutrient&&provides(option,row.nutrient)){row.base=option.id;recompute(row);}
  const panel=field.closest('.editor-row');
  panel.querySelector('[data-note]').textContent=rowNote(row);
  panel.querySelectorAll('.editor-cell').forEach((cell,index)=>{
   const {id,amount}=row.options[index],input=cell.querySelector('[data-amount]');
   if(input!==field)input.value=amount??'';
   input.disabled=amount===null;
   cell.querySelector('[data-measure]').textContent=amount===null?'Sem equivalente':measureText(getFood(id),amount);
  });
 };
 form.onchange=event=>{
  const field=event.target;
  if(field.name==='kind'){
   kind=field.value;
   // Enquanto a matriz está em branco, as linhas acompanham o tipo de refeição.
   if(isNew&&rows.every(row=>!row.options.length)){rows.splice(0,rows.length,...starter(kind).map(blankRow));render();}
  }
  if(field.dataset.nutrient!==undefined){
   const row=rows[Number(field.dataset.nutrient)],nutrient=field.value;
   row.chosen=true;
   const done=equalize(row,nutrient);
   change();
   if(!done)fail(`Nenhuma opção desta linha informa ${matrixNutrients[nutrient].toLowerCase()}.`);
  }
 };
 form.onsubmit=event=>{
  event.preventDefault();
  if(!name.trim())return fail('Dê um nome à matriz.','[name=name]');
  const invalid=[...form.querySelectorAll('[data-amount]:enabled')].find(field=>!(Number(field.value)>0&&Number(field.value)<=MAX_AMOUNT));
  if(invalid)return fail(`Use porções entre 0,1 e ${fmt(MAX_AMOUNT)}.`,`[data-key="${CSS.escape(invalid.dataset.key)}"]`);
  const next={id:template.id,name:name.trim(),...(kind?{kind}:{}),...(legacy?{}:{categories:[]}),items:[],references:[]},seen=new Set();
  for(const [index,row] of rows.entries()){
   const group=row.name.trim(),rule=reference(row);
   if(!group&&!row.options.length)continue;
   if(!group)return fail(`Dê um nome à categoria com ${plural(row.options.length,'opção','opções')}.`,`[data-name="${index}"]`);
   if(seen.has(group.toLowerCase()))return fail('Há duas categorias com o mesmo nome.',`[data-name="${index}"]`);
   seen.add(group.toLowerCase());
   next.categories?.push(group);
   for(const {id,amount} of row.options)next.items.push({id,group,...(rule?{}:{amount})});
   if(rule)next.references.push({group,...rule});
  }
  if(!next.items.length)return fail('Inclua pelo menos um alimento.');
  if(!validMatrix(next,new Set(foods.map(food=>food.id))))return fail('Confira as categorias e porções antes de salvar.');
  const problem=onSave(next);
  if(problem)return fail(problem);
  dialog.close();
 };
 render(isNew?'matrix-name':undefined);
 return dialog;
}
