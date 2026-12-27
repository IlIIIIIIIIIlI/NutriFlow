import {keys,goalStatus} from './core.js';
import {foods as seedFoods} from './foods.js';
import {baseUnit,preferredMeasure} from './measures.js';
import {mealTypes} from './meals.js';
import {safeImage} from './off-data.js';
import {icon} from './icons.js';

const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
export const esc=text=>String(text).replace(/[&<>"']/g,c=>entities[c]);
export const fold=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const matches=(text,query)=>fold(query).split(/\s+/).every(term=>fold(text).includes(term));
export const fmt=(value,digits=1)=>value===null?'—':Number(value).toLocaleString('pt-BR',{maximumFractionDigits:digits});
export const plural=(count,one,many)=>`${count} ${count===1?one:many}`;

export const labels={kcal:'Energia',p:'Proteínas',c:'Carboidratos',f:'Gorduras'};
const shortLabels={kcal:'kcal',p:'Prot.',c:'Carb.',f:'Gord.'};
export const unit=key=>key==='kcal'?'kcal':'g';

const seedIds=new Set(seedFoods.map(food=>food.id));
export const foodImage=food=>safeImage(food.off?.image)||`./assets/${seedIds.has(food.id)?food.id:'food'}.svg`;
export const mealImage=kind=>`./assets/meals/${mealTypes.some(type=>type.kind===kind)?kind:'dinner'}.webp`;

export const amountText=(food,g)=>`${fmt(g)}\u00a0${baseUnit(food)}`;
export function measureText(food,g){
 const measure=preferredMeasure(food);
 return measure&&g>0?`${fmt(g/measure.amount)}× ${measure.label.split(' ')[0]}`:'';
}

// Espaços fixos dentro de cada valor: a linha só quebra entre um nutriente e outro.
const joinFacts=parts=>parts.map(part=>part.replaceAll(' ','\u00a0')).join(' · ');
export function macroLine(values){
 const part=(key,prefix,suffix)=>`${prefix}${values.missing?.includes(key)?'≥ ':''}${fmt(values[key],key==='kcal'?0:1)} ${suffix}`;
 return joinFacts([part('kcal','','kcal'),part('p','P ','g'),part('c','C ','g'),part('f','G ','g'),...(values.missing?.length?['subtotal conhecido']:[])]);
}
export const factLine=food=>joinFacts([fmt(food.kcal,0)+' kcal',...[['P','p'],['C','c'],['G','f']].map(([label,key])=>label+' '+fmt(food[key]))])+` em 100\u00a0${baseUnit(food)}`;

/* Medidores: valor, meta, preenchimento e situação de um nutriente. */
export function gaugeState(key,values,goals){
 const value=values[key],goal=goals[key],gap=Math.abs(goal-value);
 const round=amount=>fmt(amount,key==='kcal'||amount>=10?0:1);
 const status=values.missing?.includes(key)?'partial':goalStatus(value,goal);
 return {
  status,
  value:(status==='partial'?'≥ ':'')+fmt(value,key==='kcal'?0:1),
  goal:round(goal),
  fill:goal>0?Math.min(1,value/goal):value>0?1:0,
  note:{ok:'na meta',low:`${gap<2?'falta':'faltam'} ${round(gap)}`,high:`${round(gap)} acima`,partial:'subtotal'}[status]
 };
}

function gauge(column,key){
 const {status,value,goal,fill,note}=gaugeState(key,column.values,column.goals);
 return `<div class="gauge" data-gauge="${column.key}-${key}" data-status="${status}">
   <span class="gauge-value"><span class="sr">${esc(column.label)}: </span><strong>${value}</strong><span class="gauge-goal"><span aria-hidden="true">/</span><span class="sr"> de </span><span data-goal>${goal}</span><span class="gauge-unit"> ${unit(key)}</span></span></span>
   <span class="bar" aria-hidden="true"><i style="transform:scaleX(${fill})"></i></span>
   <span class="gauge-note">${icon('check')}${icon('plus')}<span data-note>${note}</span></span>
  </div>`;
}

// columns: [{key,label,values,goals}]; a primeira coluna é a principal.
export function sumTable(columns){
 return `<div class="sum-table" style="--columns:${columns.length}">
  <div class="sum-row sum-names" aria-hidden="true"><span></span>${columns.map(column=>`<span data-column="${column.key}">${esc(column.label)}</span>`).join('')}</div>
  ${keys.map(key=>`<div class="sum-row"><span class="sum-label">${icon(key)}<span class="sum-long">${labels[key]}</span><span class="sum-short" aria-hidden="true">${shortLabels[key]}</span></span>${columns.map(column=>gauge(column,key)).join('')}</div>`).join('')}
 </div>`;
}

// Atualiza os medidores no lugar, para que as barras deslizem em vez de serem recriadas.
export function syncSums(root,columns){
 for(const column of columns){
  const name=root.querySelector(`[data-column="${column.key}"]`);
  if(name)name.textContent=column.label;
  for(const key of keys){
   const node=root.querySelector(`[data-gauge="${column.key}-${key}"]`);
   if(!node)continue;
   const next=gaugeState(key,column.values,column.goals);
   node.dataset.status=next.status;
   node.querySelector('strong').textContent=next.value;
   node.querySelector('[data-goal]').textContent=next.goal;
   node.querySelector('.bar i').style.transform=`scaleX(${next.fill})`;
   node.querySelector('[data-note]').textContent=next.note;
  }
 }
}

export function pageHead(title,text,actions=''){
 return `<div class="page-head"><div><h1 tabindex="-1">${title}</h1>${text?`<p class="muted">${text}</p>`:''}</div>${actions?`<div class="actions">${actions}</div>`:''}</div>`;
}

export function emptyState(symbol,title,text,action=''){
 return `<div class="empty"><span class="empty-chip">${icon(symbol)}</span><strong>${title}</strong><p>${text}</p>${action}</div>`;
}

// Botão só com ícone: o rótulo aparece para leitores de tela e na dica.
export function iconButton(symbol,label,attributes=''){
 return `<button type="button" class="icon-button" aria-label="${esc(label)}" title="${esc(label)}" ${attributes}>${icon(symbol)}</button>`;
}

// Seletor que reencontra um controle depois que a tela foi refeita.
export const locate=element=>[...element?.attributes??[]].filter(({name})=>name==='id'||name.startsWith('data-'))
 .map(({name,value})=>`[${name}="${CSS.escape(value)}"]`).join('');

export function segmented(label,action,options,current){
 return `<div class="segmented" role="group" aria-label="${label}">${options.map(([value,name])=>
  `<button type="button" data-action="${action}" data-value="${value}" aria-pressed="${value===current}">${name}</button>`).join('')}</div>`;
}
