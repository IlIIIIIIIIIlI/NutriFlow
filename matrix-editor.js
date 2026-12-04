import {baseUnit,preferredMeasure} from './measures.js';
import {labelInfoFor} from './food-labels.js';
import {matrixPresets,matrixRows,matrixNutrients,equivalentAmount,portionGrams,validMatrix} from './templates.js';
import {icon} from './meal-ui.js';

const esc=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:2});
const fold=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const referencePortion=food=>labelInfoFor(food).serving?.amount??preferredMeasure(food)?.amount??null;
const preferredNutrient=name=>/carbo|fruta|cereal|legume/.test(fold(name))?'c':/gordura/.test(fold(name))?'f':'p';

function subdialog(title,body){
 const panel=document.createElement('dialog');
 panel.className='matrix-subdialog';
 panel.setAttribute('aria-label',title);
 panel.innerHTML=body;
 document.body.append(panel);
 panel.addEventListener('close',()=>panel.remove(),{once:true});
 panel.querySelector('[data-dismiss]').onclick=()=>panel.close();
 panel.showModal();
 return panel;
}

export function openMatrixEditor(dialog,{template,foods,image,onSave,onBack}){
 const original=matrixRows(template);
 const legacy=!template.categories&&(original.length>5||original.some(row=>row.ids.length>5));
 let rows=Array.from({length:legacy?original.length:5},(_,index)=>{
  const row=original[index];
  return {name:row?.name??'',reference:row?.reference,ids:Array.from({length:Math.max(5,row?.ids.length??0)},(_,col)=>row?.ids[col]??null)};
 });
 let name=template.name;
 const getFood=id=>foods.find(food=>food.id===id);

 function render(){
  const columns=Math.max(...rows.map(row=>row.ids.length));
  dialog.innerHTML=`<form id="matrix-editor-form">
   <h2>${template.items.length?'Editar matriz':'Criar matriz'}</h2>
   <label>Nome da matriz<input name="name" required maxlength="100" value="${esc(name)}" placeholder="Ex.: Almoço"></label>
   ${template.items.length?'':`<div class="actions"><button type="button" data-preset="breakfast">Café da manhã</button><button type="button" data-preset="main">Almoço / janta</button></div>`}
   <p class="muted">Toque numa célula para escolher um alimento. Use a referência da linha para calcular porções equivalentes.</p>
   <div class="scroll matrix-scroll matrix-editor-scroll" tabindex="0" role="region" aria-label="Editor da matriz">
   <table class="matrix-grid"><thead><tr><th scope="col">Categoria</th>${Array.from({length:columns},(_,i)=>`<th scope="col">Opção ${i+1}</th>`).join('')}</tr></thead>
   <tbody>${rows.map((row,index)=>`<tr><th scope="row"><input aria-label="Categoria da linha ${index+1}" data-category="${index}" maxlength="60" value="${esc(row.name)}" placeholder="Categoria" ${legacy?'readonly':''}>
    <button class="small matrix-reference" type="button" data-reference="${index}" ${row.ids.some(Boolean)?'':'disabled'}>${row.reference?'Editar referência':'Referência'}</button>
    ${row.reference?`<small>${esc(getFood(row.reference.foodId).name)}<br>${fmt(row.reference.amount)} ${baseUnit(getFood(row.reference.foodId))} · ${matrixNutrients[row.reference.nutrient]}</small>`:''}</th>
    ${Array.from({length:columns},(_,col)=>{
     if(col>=row.ids.length)return '<td></td>';
     const food=getFood(row.ids[col]);
     const amount=food&&row.reference?equivalentAmount(row.reference,food,foods):null;
     return `<td><button type="button" class="matrix-editor-cell" data-row="${index}" data-col="${col}" aria-label="${food?'Trocar '+esc(food.name):'Adicionar alimento na linha '+(index+1)+', opção '+(col+1)}">
      ${food?`<img src="${image(food)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(food.name)}</span>`:icon('plus')}
      ${food&&row.reference?`<small>${amount===null?'Sem equivalente':fmt(amount)+' '+baseUnit(food)}</small>`:''}
     </button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted" id="matrix-editor-message" role="status"></p>
    <div class="actions"><button class="primary">Salvar matriz</button><button type="button" data-back>Cancelar</button></div>
   </form>`;
  const form=dialog.querySelector('form');
  form.elements.name.oninput=()=>name=form.elements.name.value;
  for(const input of form.querySelectorAll('[data-category]'))input.oninput=()=>rows[Number(input.dataset.category)].name=input.value;
  form.querySelector('[data-back]').onclick=onBack;
  form.onclick=event=>{
   const button=event.target.closest('button');
   if(!button)return;
   const {row,col,reference,preset}=button.dataset;
   if(row!==undefined)chooseFood(Number(row),Number(col));
   if(reference!==undefined)editReference(Number(reference));
   if(preset){
    rows.forEach((row,index)=>{row.name=matrixPresets[preset][index]??row.name;});
    render();
   }
  };
  form.onsubmit=event=>{
   event.preventDefault();
   const next={id:template.id,name:name.trim(),items:[],references:[]};
   if(!legacy)next.categories=[];
   for(const row of rows){
    const group=row.name.trim(), ids=row.ids.filter(Boolean);
    if(group&&!legacy)next.categories.push(group);
    for(const id of ids)next.items.push({id,group});
    if(row.reference)next.references.push({...row.reference,group});
   }
   const message=form.querySelector('#matrix-editor-message');
   if(!next.name||!validMatrix(next,new Set(foods.map(food=>food.id)))){
    message.textContent='Nomeie as linhas preenchidas e use categorias e alimentos sem repetir.';
    return;
   }
   message.textContent=onSave(next)??'';
  };
 }

 function chooseFood(rowIndex,col){
  const row=rows[rowIndex];
  const panel=subdialog('Escolher alimento',`<h2>Escolher alimento</h2><label>Buscar no catálogo<input type="search" placeholder="Ex.: frango" autofocus></label>
   <div class="matrix-food-list"></div><div class="actions">
   ${row.ids[col]?'<button type="button" data-clear>Esvaziar célula</button>':''}<button type="button" data-dismiss>Voltar</button></div>`);
  const input=panel.querySelector('input');
  const list=panel.querySelector('.matrix-food-list');
  const taken=new Set(rows.flatMap(item=>item.ids));
  taken.delete(row.ids[col]);
  const update=()=>{
   const term=fold(input.value.trim());
   const matches=foods.filter(food=>fold(food.name).includes(term));
   list.innerHTML=matches.length?matches.slice(0,30).map(food=>`<button type="button" data-choice="${esc(food.id)}" ${taken.has(food.id)?'disabled':''}><img src="${image(food)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(food.name)}</span></button>`).join(''):'<p>Nenhum alimento encontrado. Use Alimentos para ampliar o catálogo.</p>';
  };
  function set(id){
   const wasReference=row.reference?.foodId===row.ids[col];
   row.ids[col]=id;
   if(wasReference&&row.reference.foodId!==id)delete row.reference;
   panel.close();
   render();
   dialog.querySelector(`[data-row="${rowIndex}"][data-col="${col}"]`)?.focus();
  }
  panel.querySelector('[data-clear]')?.addEventListener('click',()=>set(null));
  list.onclick=event=>{
   const button=event.target.closest('[data-choice]');
   if(button&&!button.disabled)set(button.dataset.choice);
  };
  input.oninput=update;
  update();
 }

 function editReference(index){
  const row=rows[index],existing=row.reference;
  const options=row.ids.filter(Boolean).map(getFood);
  const panel=subdialog('Referência da linha',`<form>
   <h2>Referência da linha</h2><p class="muted">${esc(row.name||'Linha '+(index+1))}</p>
   <label>Alimento de referência<select name="food">${options.map(food=>`<option value="${esc(food.id)}" ${food.id===existing?.foodId?'selected':''}>${esc(food.name)}</option>`).join('')}</select></label>
   <label>Nutriente a igualar<select name="nutrient">${Object.entries(matrixNutrients).map(([key,label])=>`<option value="${key}" ${key===(existing?.nutrient??preferredNutrient(row.name))?'selected':''}>${label}</option>`).join('')}</select></label>
   <label>Medida<select name="measure"></select></label>
   <label>Quantidade de referência<input name="amount" type="number" min="0.001" step="any" required></label>
   <p class="muted" role="status"></p>
   <div class="actions"><button class="primary">Salvar referência</button>${existing?'<button type="button" data-clear>Remover referência</button>':''}
   <button type="button" data-dismiss>Voltar</button></div></form>`);
  const form=panel.querySelector('form');
  const {food,nutrient,measure,amount}=form.elements;
  let selectedPortion=null,activeFactor=1;
  function initialize(rule){
   const source=getFood(food.value),base=baseUnit(source);
   selectedPortion=rule?.portionSize??referencePortion(source);
   measure.innerHTML=(selectedPortion?`<option value="portion">Porção (${fmt(selectedPortion)} ${base})</option>`:'')+`<option value="base">${base==='g'?'Gramas':'Mililitros'} (${base})</option>`;
   measure.value=rule?(rule.portionSize?'portion':'base'):(selectedPortion?'portion':'base');
   activeFactor=measure.value==='portion'?selectedPortion:1;
   amount.value=rule?Number((rule.amount/activeFactor).toFixed(6)):(selectedPortion?1:100);
   display();
  }
  function display(){
   const source=getFood(food.value),g=portionGrams(Number(amount.value),activeFactor);
   const value=source[nutrient.value];
   form.querySelector('[role=status]').textContent=value>0&&g>0
    ?`${fmt(g)} ${baseUnit(source)} fornecem ${fmt(g*value/100)} ${nutrient.value==='kcal'?'kcal':'g'} de ${matrixNutrients[nutrient.value].toLowerCase()}.`
    :'Escolha uma quantidade e um nutriente com valor positivo na ficha.';
  }
  food.onchange=()=>initialize();
  measure.onchange=()=>{
   const nextFactor=measure.value==='portion'?selectedPortion:1;
   if(amount.value)amount.value=Number((Number(amount.value)*activeFactor/nextFactor).toFixed(6));
   activeFactor=nextFactor;
   display();
  };
  nutrient.onchange=amount.oninput=display;
  panel.querySelector('[data-clear]')?.addEventListener('click',()=>{delete row.reference;panel.close();render();});
  form.onsubmit=event=>{
   event.preventDefault();
   const g=portionGrams(Number(amount.value),activeFactor);
   if(!(g>0&&g<=2000&&getFood(food.value)[nutrient.value]>0)){
    form.querySelector('[role=status]').textContent='Use até 2.000 na unidade base e um nutriente com valor positivo na ficha.';
    return;
   }
   row.reference={foodId:food.value,nutrient:nutrient.value,amount:g,...(measure.value==='portion'?{portionSize:selectedPortion}:{})};
   panel.close();
   render();
   dialog.querySelector(`[data-reference="${index}"]`)?.focus();
  };
  initialize(existing);
 }
 render();
 if(!dialog.open)dialog.showModal();
}
