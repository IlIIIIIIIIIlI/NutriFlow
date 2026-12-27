import {total,target} from './core.js';
import {mealShares,MAX_MEALS} from './meals.js';
import {baseUnit,preferredMeasure} from './measures.js';
import {matrixForMeal,matrixNutrients,matrixRows,optionAmount,MAX_AMOUNT,MAX_OPTIONS} from './templates.js';
import {missingPresets} from './presets.js';
import {icon} from './icons.js';
import {amountText,emptyState,esc,fmt,foodImage,iconButton,locate,macroLine,mealImage,measureText,pageHead,plural,sumTable,syncSums} from './ui.js';

const findFood=(state,id)=>state.foods.find(food=>food.id===id);
const mealTotal=(state,index)=>total(state.current.meals[index],state.foods);
const energy=values=>`${values.missing?.includes('kcal')?'≥ ':''}${fmt(values.kcal,0)} kcal`;

// Refeição em edição e dia inteiro, lado a lado.
function sumColumns(state,index){
 const {current,foods}=state;
 return [
  {key:'meal',label:current.mealConfig[index].name,values:mealTotal(state,index),goals:target(current.goals,[index],current.mealConfig)},
  {key:'day',label:'Dia',values:total(current.meals.flat(),foods),goals:current.goals}
 ];
}
// Resumo do dia para telas estreitas, onde a tabela mostra só a refeição.
const dayLine=({values,goals})=>`<strong>Dia</strong><span>${fmt(values.kcal,0)}/${fmt(goals.kcal,0)} kcal</span>${[['P','p'],['C','c'],['G','f']].map(([label,key])=>`<span><b>${label}</b> ${fmt(values[key],0)}</span>`).join('')}`;

export function planStatus(state){
 const saved=state.plans.find(plan=>plan.id===state.current.id);
 if(!saved)return {text:'Rascunho',saved:false};
 return JSON.stringify(saved)===JSON.stringify(state.current)
  ?{text:'Salvo em Planos',saved:true}
  :{text:'Alterações não salvas',saved:false};
}
const statusTag=state=>{const status=planStatus(state);return `<span class="tag" data-plan-status data-saved="${status.saved}">${status.text}</span>`;};

function mealTabs(state,index){
 const {mealConfig,meals}=state.current;
 return `<nav class="meal-tabs" aria-label="Refeições do cardápio">${mealConfig.map((meal,i)=>
  `<button type="button" class="meal-tab" data-action="meal" data-index="${i}" ${i===index?'aria-current="true"':''}>
    ${icon(meal.kind)}<span class="meal-tab-name">${esc(meal.name)}</span><small data-tab-sum="${i}">${meals[i].length?energy(mealTotal(state,i)):'vazia'}</small></button>`).join('')}
  <button type="button" class="meal-tab meal-tab-add" data-action="addmeal" ${meals.length>=MAX_MEALS?'disabled':''}>${icon('plus')}<span class="meal-tab-name">Refeição</span></button></nav>`;
}

/* Matriz: cada linha é uma categoria; tocar numa opção liga ou desliga o alimento na refeição. */
function cellState(state,template,id,rows){
 const food=findFood(state,id),row=rows.find(row=>row.id===id),planned=optionAmount(template,id,state.foods);
 const g=row?row.g:planned;
 return {food,selected:Boolean(row),disabled:g===null,amount:g===null?'Sem equivalente':amountText(food,g),measure:g===null?'':measureText(food,g)};
}

function cell(state,template,id,rows){
 const {food,selected,disabled,amount,measure}=cellState(state,template,id,rows);
 return `<button type="button" class="cell" data-action="toggle" data-id="${esc(id)}" aria-pressed="${selected}" ${disabled?'disabled':''}>
   <span class="cell-check" aria-hidden="true">${icon('check')}</span>
   <img src="${foodImage(food)}" alt="" loading="lazy" referrerpolicy="no-referrer">
   <span class="cell-name">${esc(food.name)}</span>
   <span class="cell-amount">${amount}</span><small class="cell-measure">${esc(measure)}</small></button>`;
}

function rowRule(state,{reference}){
 if(!reference)return 'porções livres';
 const source=findFood(state,reference.foodId),value=reference.amount*source[reference.nutrient]/100;
 return reference.nutrient==='kcal'?`${fmt(value,0)} kcal por opção`:`${fmt(value,0)} g de ${matrixNutrients[reference.nutrient].toLowerCase()} por opção`;
}

function matrixGrid(state,template,rows){
 return `<div class="matrix">${matrixRows(template).map((row,index)=>
  `<section class="bus" aria-labelledby="bus-${index}">
    <header class="bus-label"><h3 id="bus-${index}">${esc(row.name)}</h3><small>${rowRule(state,row)}</small></header>
    <div class="bus-cells">${row.ids.map(id=>cell(state,template,id,rows)).join('')}
     ${template.categories&&row.ids.length<MAX_OPTIONS?`<button type="button" class="cell cell-add" data-action="addoption" data-group="${esc(row.name)}" aria-label="Nova opção em ${esc(row.name)}">${icon('plus')}<span>Opção</span></button>`:''}
    </div></section>`).join('')}</div>`;
}

function noMatrix(state){
 const missing=missingPresets(state).length;
 return emptyState('matrix','Nenhuma matriz nesta refeição',
  `${state.templates.length?'Escolha uma na lista acima ou crie':'Crie'} uma com as suas opções de cada categoria.${missing?' Também dá para trazer de volta os modelos iniciais.':''}`,
  `<div class="actions"><button type="button" class="primary" data-action="newmatrix">Nova matriz</button>${missing?'<button type="button" data-action="restorepresets">Restaurar modelos</button>':''}</div>`);
}

function matrixPanel(state,index){
 const {mealConfig,meals}=state.current,meal=mealConfig[index],template=matrixForMeal(meal,state.templates);
 const share=fmt(mealShares(mealConfig)[index]*100,0);
 return `<section class="panel matrix-panel" id="meal-editor" aria-label="Matriz de ${esc(meal.name)}">
  <header class="meal-cover"><img src="${mealImage(meal.kind)}" alt="">
   <div><h2>${esc(meal.name)}</h2><p>${meal.time?esc(meal.time)+' · ':''}${share}% da meta do dia</p></div>
   <div class="actions">${iconButton('edit','Editar refeição '+meal.name,`data-action="mealsettings" data-index="${index}"`)}
   ${iconButton('trash','Remover refeição '+meal.name,`data-action="removemeal" data-index="${index}" ${meals.length===1?'disabled':''}`)}</div>
  </header>
  <div class="matrix-bar"><label for="meal-matrix">Matriz</label>
   <select id="meal-matrix" ${state.templates.length?'':'disabled'}>${template?'':'<option value="">Nenhuma</option>'}${state.templates.map(item=>
    `<option value="${esc(item.id)}" ${item.id===template?.id?'selected':''}>${esc(item.name)}</option>`).join('')}</select>
   ${template?`<button type="button" data-action="editmatrix" data-id="${esc(template.id)}">${icon('edit')}<span>Editar</span></button>`:''}
   <button type="button" data-action="newmatrix">${icon('plus')}<span>Nova</span></button>
  </div>
  ${template?(meals.some(rows=>rows.length)?'':'<p class="hint">Toque nas opções: a porção entra na refeição e a soma acompanha.</p>')+matrixGrid(state,template,meals[index])
   :noMatrix(state)}
 </section>`;
}

/* Porções dos alimentos escolhidos, vindos da matriz ou da busca. */
const sliderMax=row=>Math.max(row.max,Math.ceil(row.g));
function portionItem(state,row,entering){
 const food=findFood(state,row.id),base=baseUnit(food),measure=preferredMeasure(food),name=esc(food.name),id=esc(row.id);
 return `<li class="portion ${entering?'entering':''}" data-food="${id}">
  <img class="thumb" src="${foodImage(food)}" alt="" loading="lazy" referrerpolicy="no-referrer">
  <div class="portion-name"><strong>${name}</strong><small>${esc(food.basis)}</small><small data-macros>${macroLine(total([row],state.foods))}</small></div>
  <div class="portion-tools">
   ${iconButton(row.fixed?'lock':'unlock',row.fixed?`${food.name}: quantidade fixa. Soltar`:`Fixar a quantidade de ${food.name} ao ajustar à meta`,`data-action="fix" data-id="${id}" aria-pressed="${row.fixed}"`)}
   ${iconButton('trash','Tirar '+food.name+' da refeição',`data-action="removefood" data-id="${id}"`)}
  </div>
  <div class="portion-fields">
   <div class="portion-amount">
   ${iconButton('minus','Diminuir '+food.name,`data-action="step" data-id="${id}" data-direction="-1"`)}
   <label class="amount"><span class="sr">Quantidade de ${name} em ${base}</span><input type="number" inputmode="decimal" min="0" max="${MAX_AMOUNT}" step="any" value="${row.g}" data-grams="${id}"><span aria-hidden="true">${base}</span></label>
   ${iconButton('plus','Aumentar '+food.name,`data-action="step" data-id="${id}" data-direction="1"`)}
  </div>
  ${measure?`<label class="amount portion-units"><span class="sr">Quantidade de ${name} em ${esc(measure.label)}</span><input type="number" inputmode="decimal" min="0" max="${MAX_AMOUNT/measure.amount}" step="any" value="${Number((row.g/measure.amount).toFixed(2))}" data-units="${id}"><span aria-hidden="true" title="${esc(measure.label)}">× ${esc(measure.label.split(' ')[0])}</span></label>`:''}
   <input class="portion-range" type="range" min="0" max="${sliderMax(row)}" step="${row.max<=60?.5:1}" value="${row.g}" data-slider="${id}" aria-label="Porção de ${name}">
   <details class="portion-limit"><summary>máx. <span data-limit>${fmt(row.max)}</span> ${base}</summary>
    <label>Máximo de ${name} ao ajustar à meta<span class="amount"><input type="number" inputmode="decimal" min="0.1" max="${MAX_AMOUNT}" step="any" value="${row.max}" data-max="${id}">${base}</span></label></details>
  </div>
 </li>`;
}

function portions(state,index,entering){
 const {mealConfig,meals}=state.current,rows=meals[index],next=index+1<meals.length?index+1:null;
 return `<header class="panel-head"><h2>Porções</h2>
  <div class="actions"><button type="button" data-action="searchfood">${icon('search')}<span>Buscar alimento</span></button>
   <button type="button" class="primary" data-action="adjustmeal" ${rows.some(row=>!row.fixed)?'':'disabled'}>${icon('adjust')}<span>Ajustar à meta</span></button></div></header>
 ${rows.length?`<ul class="portion-list">${rows.map(row=>portionItem(state,row,row.id===entering)).join('')}</ul>`
  :emptyState(mealConfig[index].kind,'Refeição vazia','Escolha opções na matriz ou busque um alimento fora dela.')}
 <footer class="panel-foot">${rows.length?`<button type="button" data-action="clearmeal">${icon('clear')}<span>Limpar refeição</span></button>`:'<span></span>'}
  ${next===null?`<button type="button" data-action="showday">${icon('day')}<span>Ver meu dia</span></button>`
   :`<button type="button" data-action="meal" data-index="${next}" data-advance><span>Ir para ${esc(mealConfig[next].name)}</span>${icon('next')}</button>`}</footer>`;
}

export function builderView(state,ui){
 const columns=sumColumns(state,ui.meal);
 return pageHead('Cardápio',`<strong>${esc(state.current.name)}</strong> ${statusTag(state)}`,
   `<button type="button" data-action="newplan">${icon('new')}<span>Novo</span></button><button type="button" data-action="goals">${icon('goals')}<span>Metas</span></button><button type="button" class="primary" data-action="saveplan">${icon('save')}<span>Salvar<span class="wide"> plano</span></span></button>`)+
  mealTabs(state,ui.meal)+
  (ui.removedMeal?.planId===state.current.id?`<div class="notice notice-row"><span>${esc(ui.removedMeal.item.config.name)} saiu do cardápio.</span><button type="button" data-action="undomeal">${icon('undo')}<span>Desfazer</span></button></div>`:'')+
  `<div class="bench">
    <aside class="sum" id="sum" aria-label="Somatória de macronutrientes">
     <h2>Somatória</h2>
     ${sumTable(columns)}<p class="sum-day" id="sum-day">${dayLine(columns[1])}</p></aside>
    ${matrixPanel(state,ui.meal)}
    <section class="panel portions" id="portions" aria-label="Porções da refeição">${portions(state,ui.meal)}</section>
   </div>`;
}

/* Depois de mudar a refeição, atualiza só o que depende das quantidades.
   editing: só este alimento mudou, e a lista não é recriada; typing: seu campo em foco fica como a pessoa digitou.
   entering: alimento recém-incluído, que entra com animação. */
export function syncBuilder(root,state,ui,{editing,typing=false,entering}={}){
 const {meals}=state.current,rows=meals[ui.meal],columns=sumColumns(state,ui.meal);
 syncSums(root,columns);
 root.querySelector('#sum-day').innerHTML=dayLine(columns[1]);
 const status=planStatus(state),tag=root.querySelector('[data-plan-status]');
 tag.textContent=status.text;
 tag.dataset.saved=status.saved;
 for(const node of root.querySelectorAll('[data-tab-sum]')){
  const index=Number(node.dataset.tabSum);
  node.textContent=meals[index].length?energy(mealTotal(state,index)):'vazia';
 }
 const template=matrixForMeal(state.current.mealConfig[ui.meal],state.templates);
 for(const node of root.querySelectorAll('.cell[data-id]')){
  const next=cellState(state,template,node.dataset.id,rows);
  node.setAttribute('aria-pressed',next.selected);
  node.disabled=next.disabled;
  node.querySelector('.cell-amount').textContent=next.amount;
  node.querySelector('.cell-measure').textContent=next.measure;
 }
 const list=root.querySelector('#portions');
 if(editing===undefined){
  const focused=list.contains(document.activeElement)&&locate(document.activeElement);
  list.innerHTML=portions(state,ui.meal,entering);
  if(focused)(list.querySelector(focused)??list.querySelector('[data-action=searchfood]')).focus({preventScroll:true});
  return;
 }
 const row=rows.find(row=>row.id===editing),item=[...list.querySelectorAll('.portion')].find(node=>node.dataset.food===editing);
 if(!row||!item)return;
 const measure=preferredMeasure(findFood(state,editing)),range=item.querySelector('[data-slider]');
 const fields=[[item.querySelector('[data-grams]'),row.g],[range,row.g],[item.querySelector('[data-max]'),row.max]];
 if(measure)fields.push([item.querySelector('[data-units]'),Number((row.g/measure.amount).toFixed(2))]);
 range.max=sliderMax(row);
 for(const [field,value] of fields)if(!typing||field!==document.activeElement)field.value=value;
 item.querySelector('[data-limit]').textContent=fmt(row.max);
 item.querySelector('[data-macros]').textContent=macroLine(total([row],state.foods));
}

export const mealSummary=(state,index)=>{
 const values=mealTotal(state,index),goal=target(state.current.goals,[index],state.current.mealConfig);
 return `${state.current.mealConfig[index].name}: ${plural(state.current.meals[index].length,'alimento','alimentos')}, ${energy(values)} de ${fmt(goal.kcal,0)}`;
};
