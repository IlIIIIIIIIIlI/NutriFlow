import {labelInfoFor,highNutrients,novaGroups} from './food-labels.js';
import {baseUnit,preferredMeasure} from './measures.js';
import {readRecent,rememberRecent} from './recent-foods.js';
import {createClient} from './off-client.js';
import {canUseProduct,toFood,productUrl,extraNutrients} from './off-data.js';
import {icon} from './icons.js';
import {openPanel} from './dialogs.js';
import {esc,factLine,fmt,foodImage,iconButton,matches,plural} from './ui.js';

const client=createClient();
const display=(value,unit)=>value==null?'Não informado':fmt(value,2)+' '+unit;
const nutrients=[['kcal','Valor energético','kcal'],['c','Carboidratos','g'],['p','Proteínas','g'],['f','Gorduras totais','g']];

function badge(style,label,visual){
 return `<span class="food-badge ${style}" title="${esc(label)}"><span aria-hidden="true">${visual}</span><span class="sr">${esc(label)}</span></span>`;
}

export function foodIndicators(food){
 const {serving,score,nova,high}=labelInfoFor(food);
 const badges=[];
 if(serving)badges.push(badge('badge-serving','Porção da fonte: '+fmt(serving.amount,2)+' '+serving.base+(serving.text?' ('+serving.text+')':''),icon('serving')+' '+fmt(serving.amount,2)+' '+serving.base));
 if(score)badges.push(badge('badge-score score-'+score,'Nutri-Score '+score.toUpperCase(),score.toUpperCase()));
 if(nova)badges.push(badge('badge-nova nova-'+nova,'NOVA '+nova+': '+novaGroups[nova],icon('nova')+' '+nova));
 for(const key of high??[]){
  const symbol=key==='sugars'?'sugar':key==='salt'?'salt':'fat';
  badges.push(badge('badge-high high-'+key,highNutrients[key],icon(symbol)+(key==='saturated-fat'?' SAT':'')));
 }
 return badges.length?`<div class="food-indicators" aria-label="Porção e indicadores do alimento">${badges.join('')}</div>`:'';
}

function explainIndicators(food){
 const {serving,score,nova,high}=labelInfoFor(food);
 return `<details class="food-indicator-help"><summary>Como ler a porção e os ícones</summary><ul>
  ${serving?`<li>${icon('serving')} <strong>Porção da fonte:</strong> ${fmt(serving.amount,2)} ${serving.base}${serving.text?' · '+esc(serving.text):''}. A coluna por porção usa essa quantidade.</li>`:''}
  <li><strong>Nutri-Score A–E:</strong> resume o perfil nutricional, do mais favorável ao menos favorável.${score?' Neste cadastro: '+score.toUpperCase()+'.':''}</li>
  <li><strong>NOVA 1–4:</strong> indica o grau de processamento.${nova?' Neste cadastro: '+novaGroups[nova]+'.':' O grupo 4 indica ultraprocessado.'}</li>
  <li><strong>Ícones de alerta:</strong> indicam níveis altos segundo o semáforo nutricional do Open Food Facts. São distintos da lupa “alto em” da Anvisa.${high?.length?' Neste cadastro: '+high.map(k=>highNutrients[k]).join(', ')+'.':''}</li>
 </ul><p>O app exibe os indicadores disponíveis na fonte. Um ícone ausente pode significar que o cadastro não informou esse indicador.</p></details>`;
}

function showTable(food,sourceLink){
 const {serving}=labelInfoFor(food);
 openPanel({title:'Informação nutricional',size:'compact',body:`<p><strong>${esc(food.name)}</strong></p>${foodIndicators(food)}
  <table class="data-table"><thead><tr><th scope="col">Nutriente</th><th scope="col">Por 100 ${baseUnit(food)}</th>${serving?`<th scope="col">Porção ${fmt(serving.amount,2)} ${serving.base}</th>`:''}</tr></thead>
  <tbody>${[...nutrients,...Object.entries(extraNutrients).map(([key,label])=>[key,label,key==='sodium'?'mg':'g'])].map(([key,label,unit])=>{
   const value=Object.hasOwn(food,key)?food[key]:food.extra?.[key];
   const baseValue=unit==='mg'&&value!=null?value*1000:value;
   return `<tr><th scope="row">${label}</th><td>${display(baseValue,unit)}</td>${serving?`<td>${display(baseValue==null?null:baseValue*serving.amount/100,unit)}</td>`:''}</tr>`;
  }).join('')}</tbody></table>
  <p class="muted">${esc(food.basis)}${preferredMeasure(food)?` · 1 ${esc(preferredMeasure(food).label)} ≈ ${fmt(preferredMeasure(food).amount,2)} ${baseUnit(food)}`:''}</p>
  <p class="muted">${sourceLink?`<a href="${sourceLink}" target="_blank" rel="noopener noreferrer">Fonte: Open Food Facts</a>`:esc(food.source)}</p>
  ${explainIndicators(food)}`});
}

const wording={
 catalog:{add:'Salvar',added:'No catálogo',done:'salvo no catálogo.'},
 meal:{add:'Adicionar',added:'Na refeição',done:'adicionado à refeição.'},
 matrix:{add:'Usar',added:'Na matriz',done:'incluído na matriz.'}
};
const skeleton='<div class="result skeleton" aria-hidden="true"><span></span><span></span></div>'.repeat(3);

/* Busca única do app. No catálogo, a própria página lista os alimentos salvos e recebe o termo por onQuery;
   na refeição e na matriz, os salvos aparecem aqui, em ordem alfabética, com os do grupo pedido primeiro. */
export function mountFoodSearch(root,{foods,onAdd,hasFood,onMetadata=()=>{},onQuery=()=>{},context='catalog',group}){
 const words=wording[context];
 root.innerHTML=`<form class="food-search-form" role="search"><label>Buscar alimentos<input type="search" name="query" maxlength="100" autocomplete="off" placeholder="Nome, marca ou código"></label>
  <button class="${context==='catalog'?'':'primary'}" type="submit">${icon('web')}<span>Buscar na web</span></button>
  <label class="check"><input type="checkbox" name="brazil" checked> Só produtos vendidos no Brasil</label></form>
  <p class="muted search-status" role="status"></p>
  <section class="search-web" aria-label="Resultados da web"></section>
  <div class="actions search-pages" hidden><button type="button" data-prev>${icon('previous')}<span>Anterior</span></button><button type="button" data-next><span>Próxima</span>${icon('next')}</button></div>
  <section class="search-local" aria-label="Meu catálogo"></section>
  <section class="search-history" aria-label="Vistos na web"></section>
  <p class="muted search-credit">Dados online: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a> / DbCL. Confira a embalagem se precisar verificar lactose.</p>`;
 const form=root.querySelector('form');
 const input=form.elements.query;
 const submit=form.querySelector('button');
 const local=root.querySelector('.search-local');
 const history=root.querySelector('.search-history');
 const web=root.querySelector('.search-web');
 const status=root.querySelector('.search-status');
 const pages=root.querySelector('.search-pages');
 const prev=pages.querySelector('[data-prev]'),next=pages.querySelector('[data-next]');
 const items=new Map();
 let controller,page=1,query='',brazil=true,results=[];

 function card(food,code=food.off?.code,saved=false){
  items.set(food.id,{food,code});
  const existing=hasFood(food.id),measure=preferredMeasure(food),id=esc(food.id);
  return `<article class="result">${saved?`<img class="thumb" src="${foodImage(food)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}
   <div class="result-main"><strong>${esc(food.name)}</strong>
    <small>${factLine(food)}${nutrients.some(([key])=>food[key]===null)?' · Tabela parcial':''}</small>
    ${measure?`<small>1 ${esc(measure.label)} ≈ ${fmt(measure.amount,2)} ${baseUnit(food)}</small>`:''}${foodIndicators(food)}</div>
   <div class="result-tools">${iconButton('table','Ver tabela de '+food.name,`data-table="${id}"`)}
    ${code?`<a class="icon-button" href="${productUrl(code)}" target="_blank" rel="noopener noreferrer" aria-label="Ver fonte de ${esc(food.name)}" title="Ver fonte">${icon('external')}</a>`:''}
    <button type="button" class="add-food" data-add-food="${id}" aria-disabled="${existing}" aria-label="${existing?words.added:words.add}: ${esc(food.name)}">${icon(existing?'check':'plus')}<span>${existing?words.added:words.add}</span></button></div></article>`;
 }

 function paint(){
  const term=input.value.trim(),byId=new Map(foods().map(food=>[food.id,food]));
  const online=product=>card(byId.get('off-'+product.code)??toFood(product),product.code);
  items.clear();
  web.innerHTML=results.length?`<h3>Resultados da web</h3>${results.map(online).join('')}`:'';
  if(context!=='catalog'){
   const found=[...byId.values()].filter(food=>matches(food.name+' '+(food.off?.code??''),term))
    .sort((a,b)=>(b.group===group)-(a.group===group)||a.name.localeCompare(b.name,'pt-BR'));
   local.innerHTML=`<h3>Meu catálogo <small>${found.length}</small></h3>${found.map(food=>card(food,food.off?.code,true)).join('')||'<p class="muted">Nada com esse nome no catálogo. Use Buscar na web.</p>'}`;
  }
  const recent=readRecent(localStorage).filter(canUseProduct).filter(product=>matches(product.name+' '+product.brand+' '+product.code,term)).slice(0,12);
  const open=history.querySelector('details')?.open;
  history.innerHTML=recent.length?`<details ${open?'open':''}><summary>${plural(recent.length,'produto visto','produtos vistos')} na web</summary>${recent.map(online).join('')}</details>`:'';
 }

 function markAdded(){
  for(const button of root.querySelectorAll('[data-add-food]')){
   const existing=hasFood(button.dataset.addFood),{food}=items.get(button.dataset.addFood);
   if(existing===(button.getAttribute('aria-disabled')==='true'))continue;
   button.setAttribute('aria-disabled',existing);
   button.setAttribute('aria-label',(existing?words.added:words.add)+': '+food.name);
   button.innerHTML=`${icon(existing?'check':'plus')}<span>${existing?words.added:words.add}</span>`;
  }
 }

 async function run(requestedPage){
  controller?.abort();
  const active=new AbortController();
  controller=active;
  const previousDisabled=prev.disabled,nextDisabled=next.disabled;
  submit.disabled=true;
  prev.disabled=true;
  next.disabled=true;
  status.textContent='Buscando na web…';
  web.innerHTML=skeleton;
  try{
   const data=await client.search(query,requestedPage,brazil,active.signal);
   if(active.signal.aborted||!root.isConnected)return;
   page=requestedPage;
   results=data.products;
   onMetadata(results);
   try{rememberRecent(localStorage,results);}catch{}
   paint();
   status.textContent=results.length?`Página ${page}: ${plural(results.length,'produto','produtos')} com dados por 100 g ou 100 mL.`:'Nenhum produto com dados por 100 g ou 100 mL nesta página.';
   pages.hidden=page===1&&!data.hasNext;
   prev.disabled=page<=1;
   next.disabled=!data.hasNext;
  }catch(error){
   if(!active.signal.aborted&&root.isConnected){
    paint();
    status.textContent=error.message;
    prev.disabled=previousDisabled;
    next.disabled=nextDisabled;
   }
  }finally{
   if(!active.signal.aborted)submit.disabled=false;
  }
 }

 form.onsubmit=event=>{
  event.preventDefault();
  const term=input.value.trim(),filter=form.elements.brazil.checked;
  if(term.length<2){status.textContent='Digite ao menos dois caracteres para buscar na web.';return;}
  if(term!==query||filter!==brazil){results=[];page=1;pages.hidden=true;prev.disabled=true;next.disabled=true;}
  query=term;brazil=filter;
  run(1);
 };
 input.oninput=()=>{
  controller?.abort();
  submit.disabled=false;
  results=[];
  page=1;
  pages.hidden=true;
  status.textContent='';
  paint();
  onQuery(input.value);
 };
 prev.onclick=()=>run(page-1);
 next.onclick=()=>run(page+1);
 root.onclick=event=>{
  const button=event.target.closest('[data-table],[data-add-food]');
  const selected=button&&items.get(button.dataset.table??button.dataset.addFood);
  if(!selected)return;
  if(button.dataset.table){showTable(selected.food,selected.code&&productUrl(selected.code));return;}
  if(button.getAttribute('aria-disabled')==='true'||!onAdd(selected.food)||!root.isConnected)return;
  markAdded();
  status.textContent=selected.food.name+' '+words.done;
 };
 paint();
 return ()=>controller?.abort();
}

// Busca em diálogo, usada para completar uma refeição ou as opções de uma matriz.
export function openFoodSearch({title,...options}){
 let stop;
 const dialog=openPanel({title,size:'search',body:'<div class="food-search"></div>',onClose:()=>stop?.()});
 stop=mountFoodSearch(dialog.querySelector('.food-search'),options);
 // No toque, o teclado cobriria a lista; o foco automático fica só para mouse e teclado físico.
 if(matchMedia('(pointer:fine)').matches)dialog.querySelector('input[type=search]').focus();
 return dialog;
}
