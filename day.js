import {total} from './core.js';
import {activeMeal,mealShares,prepIndices} from './meals.js';
import {icon} from './icons.js';
import {amountText,emptyState,esc,fmt,foodImage,macroLine,mealImage,pageHead,plural,segmented,sumTable} from './ui.js';

// Soma as quantidades do mesmo alimento em várias refeições.
export function aggregate(plan,indices){
 const amounts=new Map();
 for(const index of indices)for(const row of plan.meals[index])amounts.set(row.id,(amounts.get(row.id)??0)+row.g);
 return [...amounts].map(([id,g])=>({id,g}));
}

export function foodLines(rows,foods){
 if(!rows.length)return '<p class="muted food-lines-empty">Sem alimentos.</p>';
 return `<ul class="food-lines">${rows.map(row=>{
  const food=foods.find(food=>food.id===row.id);
  return `<li><img class="thumb" src="${foodImage(food)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><strong>${esc(food.name)}</strong><small>${esc(food.basis)}</small></span><b>${amountText(food,row.g)}</b></li>`;
 }).join('')}</ul>`;
}

export function mealCover(meal,share,extra=''){
 return `<header class="meal-cover"><img src="${mealImage(meal.kind)}" alt="" loading="lazy"><div><h3>${icon(meal.kind)}<span>${esc(meal.name)}</span></h3>
  <p>${meal.time?esc(meal.time)+' · ':''}${fmt(share*100,0)}% da meta</p></div>${extra}</header>`;
}

function timeline(state){
 const {mealConfig,meals}=state.current,shares=mealShares(mealConfig),active=activeMeal(mealConfig);
 return `<ol class="timeline">${mealConfig.map((meal,index)=>`<li class="stop" ${index===active?'data-active':''}>
  <article class="panel meal-card">${mealCover(meal,shares[index],`<span class="tag tag-now">Agora</span><button type="button" data-action="openmeal" data-index="${index}" aria-label="${meals[index].length?'Editar':'Montar'} ${esc(meal.name)}">${icon('edit')}<span>${meals[index].length?'Editar':'Montar'}</span></button>`)}
   ${foodLines(meals[index],state.foods)}${meals[index].length?`<p class="macro-line">${macroLine(total(meals[index],state.foods))}</p>`:''}</article></li>`).join('')}</ol>`;
}

function ingredients(state,ui){
 const {current,foods}=state,prep=prepIndices(current),scope=ui.listScope==='prep'&&prep.length?'prep':'day';
 const rows=aggregate(current,scope==='prep'?prep:current.meals.map((_,index)=>index));
 return `<section class="panel"><header class="panel-head"><h2>Ingredientes</h2>${prep.length?segmented('Refeições da lista','listscope',[['day','Dia inteiro'],['prep','Almoço + janta']],scope):''}</header>
  ${foodLines(rows,foods)}
  <p class="muted">Pesos na base indicada em cada alimento (cru, seco ou como vendido). Para dividir uma receita pronta, use a proporção de cada refeição; não há conversão para peso cozido.</p></section>`;
}

export function dayView(state,ui){
 const {current,foods}=state,rows=current.meals.flat(),values=total(rows,foods);
 const filled=current.meals.filter(meal=>meal.length).length;
 return pageHead('Meu dia',`<strong>${esc(current.name)}</strong> · ${filled} de ${plural(current.meals.length,'refeição montada','refeições montadas')}`,
   `<button type="button" data-action="goals">${icon('goals')}<span>Metas</span></button><button type="button" class="primary" data-action="adjustday" ${rows.some(row=>!row.fixed)?'':'disabled'}>${icon('adjust')}<span>Ajustar<span class="wide"> dia</span> à meta</span></button>`)+
  `<div class="bench bench-day"><aside class="sum sum-single" aria-label="Somatória do dia"><h2>Somatória do dia</h2>${sumTable([{key:'day',label:'Dia',values,goals:current.goals}])}
    <p class="muted sum-foot">Totais planejados, não registro de consumo.</p></aside>
   <div class="stack">${rows.length?segmented('Mostrar','daytab',[['meals','Refeições'],['list','Ingredientes']],ui.dayTab):''}
   ${rows.length?(ui.dayTab==='list'?ingredients(state,ui):timeline(state))
    :`<section class="panel">${emptyState('menu','Seu dia ainda está vazio','Monte a primeira refeição escolhendo opções em uma matriz.',`<button type="button" class="primary" data-action="openmeal" data-index="0">Montar cardápio</button>`)}</section>`}</div></div>`;
}
