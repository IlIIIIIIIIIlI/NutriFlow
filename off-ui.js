import {labelInfoFor,highNutrients,novaGroups} from './food-labels.js';
import {baseUnit,preferredMeasure} from './measures.js';
import {readRecent,rememberRecent} from './recent-foods.js';
import {createClient} from './off-client.js';
import {canUseProduct,toFood,productUrl,extraNutrients} from './off-data.js';

const client=createClient();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const display=(value,unit)=>value==null?'Não informado':fmt(value)+' '+unit;
const short=(value,unit)=>value==null?'—':fmt(value)+' '+unit;
const nutrients=[['kcal','Valor energético','kcal'],['c','Carboidratos','g'],['p','Proteínas','g'],['f','Gorduras totais','g']];
const normalized=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const includes=(s,q)=>normalized(q.trim()).split(/\s+/).every(term=>normalized(s).includes(term));

const iconPaths={
 serving:'<path d="M3 11h18a9 9 0 0 1-18 0Z"/><path d="M8 19h8M8 4h8m-4-2v6"/>',
 sugar:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z M4 7.5l8 4.5 8-4.5 M12 12v9"/>',
 fat:'<path d="M12 3c2.5 4 6 8 6 12a6 6 0 0 1-12 0c0-4 3.5-8 6-12Z"/>',
 salt:'<path d="M8 8h8l2 12H6L8 8Z M9 4h6m-3 0v1"/>',
 nova:'<path d="m3 8 9-5 9 5-9 5-9-5Z M3 12l9 5 9-5 M3 16l9 5 9-5"/>'
};
const foodIcon=name=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;

function badge(style,label,visual){
 return `<span class="food-badge ${style}" title="${esc(label)}"><span aria-hidden="true">${visual}</span><span class="badge-text">${esc(label)}</span></span>`;
}

export function foodIndicators(food){
 const {serving,score,nova,high}=labelInfoFor(food);
 const badges=[];
 if(serving)badges.push(badge('badge-serving','Porção da fonte: '+fmt(serving.amount)+' '+serving.base+(serving.text?' ('+serving.text+')':''),foodIcon('serving')+' '+fmt(serving.amount)+' '+serving.base));
 if(score)badges.push(badge('badge-score score-'+score,'Nutri-Score '+score.toUpperCase(),score.toUpperCase()));
 if(nova)badges.push(badge('badge-nova nova-'+nova,'NOVA '+nova+': '+novaGroups[nova],foodIcon('nova')+' '+nova));
 for(const key of high??[]){
  const icon=key==='sugars'?'sugar':key==='salt'?'salt':'fat';
  const visual=foodIcon(icon)+(key==='saturated-fat'?'<small aria-hidden="true">SAT</small>':'');
  badges.push(badge('badge-high high-'+key,highNutrients[key],visual));
 }
 return badges.length?`<div class="food-indicators" aria-label="Porção e indicadores do alimento">${badges.join('')}</div>`:'';
}

function explainIndicators(food){
 const {serving,score,nova,high}=labelInfoFor(food);
 return `<details class="food-indicator-help"><summary>Como ler a porção e os ícones</summary><ul>
  ${serving?`<li>${foodIcon('serving')} <strong>Porção da fonte:</strong> ${fmt(serving.amount)} ${serving.base}${serving.text?' · '+esc(serving.text):''}. A coluna por porção usa essa quantidade.</li>`:''}
  <li><strong>Nutri-Score A–E:</strong> resume o perfil nutricional, do mais favorável ao menos favorável.${score?' Neste cadastro: '+score.toUpperCase()+'.':''}</li>
  <li><strong>NOVA 1–4:</strong> indica o grau de processamento.${nova?' Neste cadastro: '+novaGroups[nova]+'.':' O grupo 4 indica ultraprocessado.'}</li>
  <li><strong>Ícones de alerta:</strong> indicam níveis altos segundo o semáforo nutricional do Open Food Facts. São distintos da lupa “alto em” da Anvisa.${high?.length?' Neste cadastro: '+high.map(k=>highNutrients[k]).join(', ')+'.':''}</li>
 </ul><p>O app exibe os indicadores disponíveis na fonte. Um ícone ausente pode significar que o cadastro não informou esse indicador.</p></details>`;
}
function showTable(food,sourceLink){
 const {serving}=labelInfoFor(food);
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','Informação nutricional');
 dialog.className='nutrition-dialog';
 dialog.innerHTML=`<h2>Informação nutricional</h2><p>${esc(food.name)}</p>${foodIndicators(food)}
  <table class="nutrition-table"><thead><tr><th scope="col">Nutriente</th><th scope="col">Por 100 ${baseUnit(food)}</th>${serving?`<th scope="col">Porção<br>${fmt(serving.amount)} ${serving.base}</th>`:''}</tr></thead>
  <tbody>${[...nutrients,...Object.entries(extraNutrients).map(([key,label])=>[key,label,key==='sodium'?'mg':'g'])].map(([key,label,unit])=>{
   const value=Object.hasOwn(food,key)?food[key]:food.extra?.[key];
   const baseValue=unit==='mg'&&value!=null?value*1000:value;
   return `<tr><th scope="row">${label}</th><td>${display(baseValue,unit)}</td>${serving?`<td>${display(baseValue==null?null:baseValue*serving.amount/100,unit)}</td>`:''}</tr>`;
  }).join('')}</tbody></table>
  <p class="muted">${esc(food.basis)}${preferredMeasure(food)?` · 1 ${esc(preferredMeasure(food).label)} ≈ ${fmt(preferredMeasure(food).amount)} ${baseUnit(food)}`:''}</p>
  <p class="muted">${sourceLink?`<a href="${sourceLink}" target="_blank" rel="noopener noreferrer">Fonte: Open Food Facts</a>`:esc(food.source)}</p>
  ${explainIndicators(food)}
  <form method="dialog"><button autofocus>Fechar</button></form>`;
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
}

export function mountFoodSearch(root,{foods,onAdd,hasFood,onMetadata=()=>{},context='catalog'}){
 root.innerHTML=`<form class="food-search-form"><label>Buscar alimentos<input type="search" name="query" maxlength="100" placeholder="Ex.: frango, sucrilhos ou código de barras"></label>
  <button class="primary" type="submit">Buscar na web</button>
  <label class="search-country"><input type="checkbox" name="brazil" checked> Produtos vendidos no Brasil</label></form>
  <div class="search-local" aria-label="Resultados do catálogo"></div>
  <div class="search-history" aria-label="Alimentos recentes"></div>
  <p class="muted search-status" role="status"></p><div class="search-web" aria-label="Resultados da web"></div>
  <div class="actions search-pages" hidden><button type="button" data-prev>Anterior</button><button type="button" data-next>Próxima</button></div>
  <small>Dados online: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a> / DbCL. Confira a embalagem se precisar verificar lactose.</small>`;
 const matrix=context==='matrix';
 const actionLabel=matrix?'Usar na célula':'Adicionar';
 const addedLabel=matrix?'Já na matriz':context==='meal'?'Na refeição':'No catálogo';
 const form=root.querySelector('form');
 const input=form.elements.query;
 const submit=form.querySelector('button');
 const local=root.querySelector('.search-local');
 const history=root.querySelector('.search-history');
 const web=root.querySelector('.search-web');
 const status=root.querySelector('.search-status');
 const pages=root.querySelector('.search-pages');
 const prev=pages.querySelector('[data-prev]'),next=pages.querySelector('[data-next]');
 let controller,page=1,query='',brazil=true,results=[];

 function card(food,code){
  const source=code?productUrl(code):'';
  const existing=hasFood(food.id);
  const addLabel=existing?addedLabel:actionLabel;
  return `<article class="search-product"><strong>${esc(food.name)}</strong>
    <small class="search-macros">100 ${baseUnit(food)} · ${short(food.kcal,'kcal')} · P ${short(food.p,'g')} · C ${short(food.c,'g')} · G ${short(food.f,'g')}${nutrients.some(([k])=>food[k]===null)?' · Tabela parcial':''}</small>
    ${foodIndicators(food)}
    <div class="actions">
      <button type="button" class="small" data-table="${esc(food.id)}" aria-label="Ver tabela de ${esc(food.name)}">▤ Tabela</button>
      <button type="button" class="small" data-add-food="${esc(food.id)}" ${existing?'disabled':''} aria-label="${addLabel}: ${esc(food.name)}">＋ ${addLabel}</button>
      ${source?`<a class="small search-source" href="${source}" target="_blank" rel="noopener noreferrer" aria-label="Ver fonte de ${esc(food.name)}">↗ Fonte</a>`:''}
    </div>${preferredMeasure(food)?`<small>1 ${esc(preferredMeasure(food).label)} ≈ ${fmt(preferredMeasure(food).amount)} ${baseUnit(food)}</small>`:''}</article>`;
 }

 function paint(){
  const term=input.value.trim(), byId=new Map(foods().map(f=>[f.id,f]));
  const localItems=term.length>=2||matrix
   ?[...byId.values()].filter(f=>includes(f.name+' '+(f.off?.code??''),term)).slice(0,matrix?30:8)
   :[];
  const read=readRecent(localStorage).filter(canUseProduct);
  const recent=read.filter(p=>!term||includes(p.name+' '+p.brand+' '+p.code,term)).slice(0,12);
  const items=new Map();
  function item(food,code=food.off?.code){
   items.set(food.id,{food,code});
   return card(food,code);
  }
  function online(p){
   const id='off-'+p.code;
   return item(byId.get(id)??toFood(p),p.code);
  }
  local.innerHTML=localItems.length?`<h3>Meu catálogo</h3><div class="search-stack">${localItems.map(f=>item(f)).join('')}</div>`:
   matrix&&term.length>=2?'<p class="muted">Nada no catálogo. Use Buscar na web para procurar no Open Food Facts.</p>':'';
  history.innerHTML=recent.length?`<h3>Recentes</h3><div class="recent-strip" tabindex="0" role="region" aria-label="Recentes com rolagem horizontal">${recent.map(online).join('')}</div>`:'';
  web.innerHTML=results.length?`<h3>Resultados da web</h3><div class="search-stack">${results.map(online).join('')}</div>`:'';
  root.onclick=e=>{
   const button=e.target.closest('[data-table],[data-add-food]');
   if(!button||button.disabled)return;
   const selected=items.get(button.dataset.table??button.dataset.addFood);
   if(!selected)return;
   if(button.dataset.table){showTable(selected.food,selected.code&&productUrl(selected.code));return;}
   if(!onAdd(selected.food)||matrix)return;
   root.querySelectorAll('[data-add-food]').forEach(add=>{
    if(add.dataset.addFood!==selected.food.id)return;
    add.disabled=true;
    add.textContent='✓ '+addedLabel;
    add.setAttribute('aria-label',add.textContent+': '+selected.food.name);
   });
   status.textContent=selected.food.name+(context==='meal'?' adicionado à refeição.':' adicionado ao catálogo.');
  };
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
  try{
   const data=await client.search(query,requestedPage,brazil,active.signal);
   if(active.signal.aborted||!root.isConnected)return;
   page=requestedPage;
   results=data.products;
   onMetadata(results);
   try{rememberRecent(localStorage,results);}catch{}
   paint();
   status.textContent=results.length?`Página ${page} · ${results.length} com dados por 100 g ou 100 mL`:'Nenhum produto com dados por 100 g ou 100 mL nesta página.';
   pages.hidden=page===1&&!data.hasNext;
   prev.disabled=page<=1;
   next.disabled=!data.hasNext;
  }catch(error){
   if(!active.signal.aborted&&root.isConnected){
    status.textContent=error.message;
    prev.disabled=previousDisabled;
    next.disabled=nextDisabled;
   }
  }finally{
   if(!active.signal.aborted)submit.disabled=false;
  }
 }

 form.onsubmit=e=>{
  e.preventDefault();
  const term=input.value.trim(), filter=form.elements.brazil.checked;
  if(term.length<2){status.textContent='Digite ao menos dois caracteres.';return;}
  if(term!==query||filter!==brazil){
   results=[];page=1;pages.hidden=true;prev.disabled=true;next.disabled=true;paint();
  }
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
 };
 prev.onclick=()=>run(page-1);
 next.onclick=()=>run(page+1);
 paint();
 return ()=>controller?.abort();
}

export function openOnline(dialog,options){
 dialog.innerHTML='<h2>Buscar alimentos</h2><div class="food-search"></div><button type="button" data-action="close">Fechar</button>';
 const root=dialog.querySelector('.food-search');
 const stop=mountFoodSearch(root,options);
 function onClose(){
  if(dialog.open&&root.isConnected)return;
  stop();
  dialog.removeEventListener('close',onClose);
 }
 dialog.addEventListener('close',onClose);
 dialog.showModal();
}
