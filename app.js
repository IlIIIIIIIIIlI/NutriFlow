import './version.js';
import {createClient} from './off-client.js';
import {labelInfoFor} from './food-labels.js';
import {baseUnit,preferredMeasure,validMeasure} from './measures.js';
import {matrixPresets,matrixRows,validMatrix,applyTemplate,portionGrams} from './templates.js';
import {activeMeal,mealTypes,defaultMeals,mealShares,prepIndices,addMeal,removeMeal,restoreMeal,MAX_MEALS} from './meals.js';
import {icon,mealImage} from './meal-ui.js';
import {openOnline,mountFoodSearch,foodIndicators} from './off-ui.js';
import {safeImage,productUrl,refreshedFood} from './off-data.js';
import {foods as seed} from './foods.js';
import {defaults,keys,total,target,equivalent,solve,suggestDay,hasPartialFood,validate,upgradeState} from './core.js';
const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:1}),labels={kcal:'Energia',p:'Proteínas',c:'Carboidratos',f:'Gorduras'},unit=k=>k==='kcal'?'kcal':'g',uid=()=>crypto.randomUUID();
const fresh=()=>({id:uid(),name:'Meu plano',goals:{...defaults},...defaultMeals()});
let state={version:2,foods:structuredClone(seed),current:fresh(),plans:[]},storageBroken=false;
try{const raw=localStorage.getItem('nutriflow-v2')??localStorage.getItem('nutriflow-v1');if(raw)state=upgradeState(JSON.parse(raw));}catch{storageBroken=true;}
state.templates??=[];
const refreshClient=createClient();
let pendingRefresh=null;
let foodDraft=null,removedMeal=null,stopMealSearch;
let view='day',meal=0,mode='manual',scope='meal',query='',group='all',report=null;
function save(){if(storageBroken){toast('Armazenamento indisponível ou inválido. Exporte seus dados; os dados anteriores foram preservados.');return;}try{localStorage.setItem('nutriflow-v2',JSON.stringify(state));}catch{toast('Não foi possível salvar. Exporte um backup JSON.');}}
function toast(text){$('#toast').textContent=text;$('#toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.display='none',6000);}
const image=f=>safeImage(f.off?.image)||`./assets/${seed.some(s=>s.id===f.id)?f.id:'food'}.svg`;
const allRows=()=>state.current.meals.flat();
const indices=()=>scope==='day'?state.current.meals.map((_,i)=>i):scope==='prep'?prepIndices(state.current):[meal];
function summary(values,goals){return `<div class="grid">${keys.map(k=>`<div class="card metric"><label>${labels[k]}</label><strong>${fmt(values[k])}</strong> <span class="unit">${unit(k)}</span><div class="track"><span style="width:${Math.min(100,goals[k]?values[k]/goals[k]*100:values[k]?100:0)}%"></span></div><small>Meta ${fmt(goals[k])} ${values.missing?.includes(k)?'· subtotal conhecido':`· ${values[k]>goals[k]?'+':''}${fmt(values[k]-goals[k])} ${unit(k)}`}</small></div>`).join('')}</div>`;}
function macros(v){
 const value=(k)=>v.missing?.includes(k)?'≥ '+fmt(v[k]):fmt(v[k]);
 const note=v.missing?.length?' · subtotal conhecido':'';
 return `${value('kcal')} kcal · P ${value('p')} g · C ${value('c')} g · G ${value('f')} g${note}`;
}
function head(eyebrow,title,text,action=''){return `<div class="top"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p class="muted">${text}</p></div>${action}</div>`;}
function aggregate(ids){const map=new Map();ids.forEach(i=>state.current.meals[i].forEach(r=>map.set(r.id,(map.get(r.id)||0)+r.g)));return [...map].map(([id,g])=>({id,g}));}
function rowList(rows){return rows.length?rows.map(r=>{const f=state.foods.find(f=>f.id===r.id);return `<div class="row line"><div>${esc(f.name)}<br><small>${esc(f.basis)}</small></div><strong>${fmt(r.g)} ${baseUnit(f)}</strong></div>`;}).join(''):'<p class="empty">Nenhum alimento selecionado.</p>';}
function mealBanner(i){const m=state.current.mealConfig[i],share=mealShares(state.current.mealConfig)[i];return `<article class="meal-banner ${(view==='builder'&&meal===i)||(view==='day'&&activeMeal(state.current.mealConfig)===i)?'selected':''}"><img class="meal-photo" src="${mealImage(m.kind)}" alt="" loading="lazy"><button class="meal-open" data-editmeal="${i}" aria-label="Montar ${esc(m.name)}"><span class="meal-symbol">${icon(m.kind)}</span><span class="meal-title"><strong>${esc(m.name)}</strong><small>${m.time?esc(m.time)+' · ':''}${state.current.meals[i].length} alimento(s) · ${fmt(share*100)}% da meta</small></span></button><div class="meal-controls"><button class="icon-button" data-mealsettings="${i}" aria-label="Editar refeição ${esc(m.name)}" title="Editar refeição">${icon('edit')}</button><button class="icon-button remove-meal" data-deletemeal="${i}" aria-label="Remover refeição ${esc(m.name)}" title="Remover refeição" ${state.current.meals.length===1?'disabled':''}>${icon('trash')}</button></div></article>`;}
function undoMealNotice(){return removedMeal&&removedMeal.planId===state.current.id?`<div class="notice undo-row"><span>Refeição removida do rascunho.</span><button data-action="undomeal">Desfazer</button></div>`:'';}
function day(){const t=total(allRows(),state.foods);return head('PLANEJAMENTO ALIMENTAR','Seu dia, em equilíbrio.',`${esc(state.current.name)} · ${state.current.meals.length} refeições, no seu ritmo.`,`<button data-action="goals">Editar metas</button>`)+summary(t,state.current.goals)+`<section class="card hero"><div class="row"><div><h2>Prepare uma vez. Organize o dia.</h2><p class="muted">Veja os ingredientes de almoço e janta, respeitando a base de cada alimento.</p></div><button class="primary" data-action="prep" ${prepIndices(state.current).length?'':'disabled'}>Ver preparo</button></div></section>${undoMealNotice()}<div class="day-meal-scroll" tabindex="0" role="region" aria-label="Refeições do dia">${state.current.meals.map((rows,i)=>`<article class="card daily-meal">${mealBanner(i)}${rowList(rows)}<div class="chip">${macros(total(rows,state.foods))}</div></article>`).join('')}</div><footer>Totais planejados, não registro de consumo. Siga a base de cada alimento: cru/seco, parte comestível ou industrializado como vendido. Todos os macros de cada alimento entram na soma.</footer>`;}
function catalog(){const filtered=state.foods.filter(f=>f.name.toLowerCase().includes(query.toLowerCase())&&(group==='all'||f.group===group));return head('SUA BASE ALIMENTAR','Conheça suas porções.','Composição por 100 g ou 100 mL · referências editáveis',`<div class="actions"><button class="primary" data-action="online">Buscar online</button><button data-action="newfood">Novo alimento</button></div>`)+`<div class="toolbar"><label>Buscar alimento<input id="search" placeholder="Ex.: arroz, frango…" value="${esc(query)}"></label><label>Categoria<select id="group">${[['all','Todos'],['p','Proteínas'],['c','Carboidratos'],['f','Gorduras'],['fruit','Frutas']].map(([v,n])=>`<option value="${v}" ${v===group?'selected':''}>${n}</option>`).join('')}</select></label><button data-action="matrix">Matriz de equivalências</button></div><div class="cards">${filtered.map(f=>`<article class="card"><div class="food"><img src="${image(f)}" alt="${f.off?'Foto do produto':'Ilustração de alimento'}" referrerpolicy="no-referrer" loading="lazy"><div class="desc"><h3>${esc(f.name)}</h3><small>${esc(f.basis)}</small></div></div><div class="chips"><span class="chip">${fmt(f.kcal)} kcal${keys.some(k=>f[k]===null)?' · Tabela parcial':''}</span><span class="chip">P ${fmt(f.p)}</span><span class="chip">C ${fmt(f.c)}</span><span class="chip">G ${fmt(f.f)}</span></div>${foodIndicators(f)}<div class="row"><small>${esc(f.source)}${f.off?`<br><a href="${productUrl(f.off.code)}" target="_blank" rel="noopener">Fonte e créditos da foto</a> · Foto OFF / CC BY-SA 3.0`: ''}</small><div class="food-card-actions">
 ${f.off?`<button type="button" class="icon-button" data-refreshfood="${f.id}" aria-label="Atualizar ${esc(f.name)} pelo Open Food Facts" title="Atualizar pelo Open Food Facts">${icon('refresh')}</button>`:''}
 <button type="button" class="icon-button" data-food="${f.id}" aria-label="Editar ${esc(f.name)}" title="Editar alimento">${icon('edit')}</button>
 </div></div></article>`).join('')}</div><p class="notice">Industrializados: confirme a declaração “sem lactose” e substitua os valores pelo rótulo da sua marca. A proteína vegetal inicial é apenas um exemplo editável.</p>`;}
function quantityFields(row,food){
 const base=baseUnit(food),measure=preferredMeasure(food);
 return `<div class="portion-slider">
  ${measure?`<label>Quantidade em ${esc(measure.label)} <small>(1 ≈ ${fmt(measure.amount)} ${base}${measure.source==='tbca'?' · referência TBCA':measure.source==='off'?' · porção do rótulo':''})</small>
   <input type="number" min="0" max="${2000/measure.amount}" step="any" data-units="${row.id}" value="${Number((row.g/measure.amount).toFixed(4))}"></label>`:''}
  <label>Ajustar porção<input type="range" min="0" max="2000" step="0.1" value="${row.g}" data-slider="${row.id}" aria-label="Quantidade de ${esc(food.name)} em ${base}"></label>
  <output data-portion="${row.id}">${fmt(row.g)} ${base}</output>
 </div><label>Quantidade (${base})<input type="number" min="0" max="2000" step="0.001" data-grams="${row.id}" value="${row.g}"></label>
 <label>Limite (${base})<input type="number" min="0.1" max="2000" step="0.1" data-max="${row.id}" value="${row.max}"></label>`;
}
function builder(){const ids=indices(),rows=ids.flatMap(i=>state.current.meals[i]),goal=target(state.current.goals,ids,state.current.mealConfig);return head('DO SEU JEITO','Criar cardápio','Organize as refeições do seu dia.',`<div class="actions"><button data-action="templates">Minhas matrizes</button><button class="primary add-meal" data-action="addmeal" ${state.current.meals.length>=MAX_MEALS?'disabled':''}>${icon('plus')}<span>Adicionar refeição</span></button></div>`)+`<section class="meal-banners" aria-label="Refeições do cardápio">${state.current.meals.map((_,i)=>mealBanner(i)).join('')}</section>${undoMealNotice()}<p class="muted meal-hint">Toque em um banner para montar a refeição. Ao adicionar ou remover, as metas são redistribuídas; os pesos dos alimentos não mudam.</p>`+`<div id="meal-editor" tabindex="-1" class="toolbar"><label>Visualização<select id="scope"><option value="meal" ${scope==='meal'?'selected':''}>Por refeição</option><option value="day" ${scope==='day'?'selected':''}>Dia inteiro</option><option value="prep" ${scope==='prep'?'selected':''} ${prepIndices(state.current).length?'':'disabled'}>Preparo almoço + janta</option></select></label><label>Refeição para editar<select id="meal">${state.current.mealConfig.map((m,i)=>`<option value="${i}" ${meal===i?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label><label>Modo<select id="mode">${[['manual','Manual'],['auto','Automático'],['hybrid','Híbrido · fixar quantidades']].map(([v,n])=>`<option value="${v}" ${mode===v?'selected':''}>${n}</option>`).join('')}</select></label></div>`+`<section id="live-meal-summary">${summary(total(rows,state.foods),goal)}</section><section class="card"><h2>Total do dia</h2><div id="live-day-summary">${macros(total(allRows(),state.foods))}</div><p class="muted">Atualizado automaticamente ao ajustar porções.</p><button data-action="daytotals">Ver totais e metas do dia</button> <button class="primary" data-action="suggestday" ${allRows().some(r=>!r.fixed)?'':'disabled'}>Sugerir porções do dia</button></section>`+`<div class="card"><div class="row"><div><h2>${esc(state.current.mealConfig[meal].name)}</h2><small>Limite automático na unidade base de cada alimento.</small></div><button data-action="templates">Matriz de alimentos</button></div><section id="meal-search" class="food-search" aria-label="Adicionar alimentos"></section>${state.current.meals[meal].map(r=>{const f=state.foods.find(f=>f.id===r.id);return `<div class="quantity line"><div class="name"><strong>${esc(f.name)}</strong><br><small>${esc(f.basis)}<br>${macros(total([r],state.foods))}</small></div>${quantityFields(r,f)}<label><input type="checkbox" data-fixed="${r.id}" ${r.fixed?'checked':''}> Fixo</label><button class="small remove" data-remove="${r.id}">Remover</button></div>`;}).join('')||'<p class="empty">Nenhum alimento adicionado a esta refeição.</p>'}<p class="muted">Manual: você define os pesos. Automático: ajusta todos os selecionados. Híbrido: respeita os marcados como fixos. O cálculo pode atribuir zero a um alimento.</p><div class="actions"><button class="primary" data-action="calculate" ${mode==='manual'?'disabled':''}>Calcular ${scope==='meal'?'refeição':scope==='prep'?'almoço e janta':'dia inteiro'}</button><button data-action="saveplan">Salvar plano</button></div></div>${report?`<div id="calculation-report" class="notice" role="status">${esc(report)}</div>`:''}${scope!=='meal'?`<section class="card"><h2>${scope==='prep'?'Lista de preparo · almoço + janta':'Lista do dia inteiro'}</h2>${rowList(aggregate(ids))}<p class="muted">Soma das quantidades na base indicada em cada alimento. Para dividir uma receita pronta, use a proporção dos ingredientes destinada a cada refeição; não há conversão automática para peso cozido.</p></section>`:''}`;}
function plans(){
 return head('PARA OS PRÓXIMOS DIAS','Meus Planos','Toque em um plano para ver as refeições.',`<button class="primary" data-action="saveplan">Salvar plano atual</button>`)+
 `<div class="card"><h3>Em edição: ${esc(state.current.name)}</h3>
 <div class="actions"><button data-action="newplan">Novo plano vazio</button><button data-action="export">Exportar JSON</button><button data-action="import">Importar JSON</button><input type="file" id="importfile" accept="application/json,.json" hidden></div></div>
 <section class="plan-grid" aria-label="Planos salvos">${state.plans.map(plan=>{
  const values=total(plan.meals.flat(),state.foods);
  const populated=plan.meals.reduce((count,rows)=>count+Number(rows.length>0),0);
  const cover=plan.mealConfig[plan.meals.findIndex(rows=>rows.length)]??plan.mealConfig[0];
  return `<button type="button" class="plan-tile" data-preview="${esc(plan.id)}">
    <img src="${mealImage(cover.kind)}" alt="" loading="lazy">
    <span class="plan-tile-body"><strong>${esc(plan.name)}</strong><small>${populated} / ${plan.meals.length} refeições</small>
    <small>${values.missing?.includes('kcal')?'≥ ':''}${fmt(values.kcal)} kcal</small></span>
  </button>`;
 }).join('')||'<p class="empty">Sua biblioteca está vazia.</p>'}</section>`;
}
function previewPlan(plan){
 const values=total(plan.meals.flat(),state.foods);
 modal(`<div class="plan-preview" aria-labelledby="plan-preview-title">
 <header class="plan-preview-header"><div><h2 id="plan-preview-title">${esc(plan.name)}</h2><p class="muted">${macros(values)}</p></div>
 <button type="button" data-action="close" aria-label="Fechar plano">✕</button></header>
 <div class="plan-preview-list">
 ${plan.mealConfig.map((config,index)=>{
  const rows=plan.meals[index];
  return `<section class="plan-preview-meal">
   <div class="plan-preview-cover"><img src="${mealImage(config.kind)}" alt="" loading="lazy">
    <div><h3>${icon(config.kind)} ${esc(config.name)}</h3>${config.time?`<small>${esc(config.time)}</small>`:''}</div>
   </div>
   ${rowList(rows)}
  </section>`;
 }).join('')}
 </div><div class="actions plan-preview-actions">
  <button class="primary" data-load="${esc(plan.id)}">Editar / reutilizar</button>
  <button data-duplicate="${esc(plan.id)}">Duplicar</button>
  <button class="danger" data-delete="${esc(plan.id)}">Excluir</button>
 </div></div>`);
}

async function previewFoodRefresh(saved){
 const dialog=$('#dialog');
 const controller=new AbortController();
 pendingRefresh=null;
 modal(`<h2>Atualizar alimento</h2><p>${esc(saved.name)}</p><p id="food-refresh-status" role="status">Consultando Open Food Facts…</p><button type="button" data-action="close">Cancelar</button>`);
 const status=$('#food-refresh-status');
 const close=()=>controller.abort();
 dialog.addEventListener('close',close,{once:true});
 try{
  const data=await refreshClient.search(saved.off.code,1,false,controller.signal,{refresh:true});
  if(!dialog.open||!status.isConnected)return;
  const candidate=refreshedFood(saved,data.products[0]);
  pendingRefresh={saved,candidate};
  const value=(food,key)=>food[key]===null?'—':fmt(food[key])+' '+unit(key);
  dialog.innerHTML=`<h2>Restaurar dados da fonte</h2><p>${esc(candidate.name)}</p>
   <table class="nutrition-table"><thead><tr><th scope="col">Por 100 ${baseUnit(candidate)}</th><th scope="col">Salvo</th><th scope="col">Open Food Facts</th></tr></thead>
   <tbody>${keys.map(key=>`<tr><th scope="row">${labels[key]}</th><td>${value(saved,key)}</td><td>${value(candidate,key)}</td></tr>`).join('')}</tbody></table>
   <p class="muted">A ficha voltará aos dados da fonte. Os planos que usam o alimento serão recalculados com as quantidades já salvas.</p>
   <div class="actions"><button type="button" class="primary" data-action="confirmfoodrefresh">Restaurar da fonte</button><button type="button" data-action="close">Cancelar</button></div>`;
  dialog.querySelector('[data-action=close]').focus();
 }catch(error){
  if(dialog.open&&status.isConnected&&!controller.signal.aborted)status.textContent=error.message;
 }finally{dialog.removeEventListener('close',close);}
}

function render(keepSearch=false){
 meal=Math.max(0,Math.min(meal,state.current.meals.length-1));
 if(scope==='prep'&&!prepIndices(state.current).length)scope='meal';
 if(removedMeal&&removedMeal.planId!==state.current.id)removedMeal=null;
 const retained=keepSearch&&view==='builder'?$('#meal-search'):null;
 if(!retained){stopMealSearch?.();stopMealSearch=null;}
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 $('#app').innerHTML=({day,foods:catalog,builder,plans})[view]();
 if(view==='builder'){
  const root=$('#meal-search');
  if(retained)root.replaceWith(retained);
  else stopMealSearch=mountFoodSearch(root,foodSearchOptions(true));
 }
 $('#network').textContent=navigator.onLine?'Neste dispositivo':'Offline';
}
function foodSearchOptions(forMeal){
 return {
  context:forMeal?'meal':'catalog',
  foods:()=>state.foods,
  onMetadata(products){
   let updated=false;
   for(const product of products){
    const saved=state.foods.find(f=>f.off?.code===product.code);
    if(!saved||baseUnit(saved)!==baseUnit(product))continue;
    if(validMeasure(product.measure)&&saved.measure===undefined&&saved.unitGrams===undefined){
     saved.measure=product.measure;
     updated=true;
    }
    const incoming=labelInfoFor(product);
    if(Object.keys(incoming).length){
     // Refresh known fields from this query while keeping values absent in the search index.
     const combined={...labelInfoFor(saved),...incoming};
     if(JSON.stringify(combined)!==JSON.stringify(labelInfoFor(saved))){
      saved.labelInfo=combined;
      updated=true;
     }
    }
   }
   if(updated){save();render(forMeal);}
  },
  hasFood:id=>forMeal?state.current.meals[meal].some(r=>r.id===id):state.foods.some(f=>f.id===id),
  onAdd(food){
   const existing=state.foods.find(f=>f.id===food.id);
   if(!existing&&state.foods.length>=300){toast('Limite de 300 alimentos.');return false;}
   if(!existing)state.foods.push(food);
   if(forMeal)state.current.meals[meal]=applyTemplate(state.current.meals[meal],[{id:food.id}],state.foods);
   report=null;
   save();
   render(forMeal);
   return true;
  }
 };
}
function modal(html){$('#dialog').innerHTML=html;$('#dialog').showModal();}
const closeButton='<button type="button" data-action="close">Cancelar</button>';
function mealForm(index){const m=index===undefined?{name:'',kind:'afternoon'}:state.current.mealConfig[index];modal(`<form id="mealform" data-index="${index===undefined?'new':index}"><h2>${index===undefined?'Adicionar':'Editar'} refeição</h2><label>Nome da refeição<input name="name" maxlength="60" required value="${esc(m.name)}" placeholder="Ex.: Pós treino"></label><label>Horário (opcional)<input type="time" name="time" value="${esc(m.time||'')}"></label><label>Tipo e ilustração<select name="kind">${mealTypes.map(t=>`<option value="${t.kind}" ${m.kind===t.kind?'selected':''}>${t.name}</option>`).join('')}</select></label><p class="muted">As metas são divididas proporcionalmente entre as refeições. Almoço e Janta entram no preparo conjunto pelo tipo escolhido.</p><div class="actions"><button class="primary">${index===undefined?'Adicionar':'Salvar'} refeição</button>${closeButton}</div></form>`);}
function editFood(id,external){const f=external||state.foods.find(f=>f.id===id)||{id:uid(),name:'',group:'p',kcal:0,p:0,c:0,f:0,max:200,basis:'Cru / seco ou conforme rótulo',source:'Rótulo informado pelo usuário'};const measure=preferredMeasure(f),base=baseUnit(f);foodDraft=f;modal(`<form id="foodform" data-id="${f.id}"><h2>${id?'Editar':'Novo'} alimento</h2><label>Nome<input name="name" required maxlength="100" value="${esc(f.name)}"></label><label>Categoria<select name="group">${[['p','Proteína'],['c','Carboidrato'],['f','Gordura'],['fruit','Fruta']].map(([v,n])=>`<option value="${v}" ${v===f.group?'selected':''}>${n}</option>`).join('')}</select></label><label>Nome da medida (opcional)<input name="measureLabel" maxlength="60" value="${esc(measure?.label??'')}" placeholder="Ex.: fatia"></label><label>Quantidade por medida (${base})<input type="number" name="measureAmount" min="0.1" max="2000" step="any" value="${measure?.amount??''}"></label><p class="muted">Valores por 100 ${base}. Deixe em branco quando o valor não for informado.</p><div class="fields">${keys.map(k=>`<label>${labels[k]} (${unit(k)})<input name="${k}" type="number" min="0" max="${k==='kcal'?1000:100}" step="0.01" value="${f[k]??''}" placeholder="Não informado"></label>`).join('')}</div><label>Base de pesagem<input name="basis" maxlength="200" required value="${esc(f.basis)}"></label><label>Fonte / marca<input name="source" maxlength="500" required value="${esc(f.source)}"></label><label>Limite automático por refeição (${base})<input name="max" type="number" min="0.1" max="2000" step="0.1" required value="${f.max}"></label><p class="muted">Editar a composição recalcula todos os planos que usam este alimento.</p><div class="actions"><button class="primary">Salvar alimento</button>${closeButton}</div></form>`);}
function templateList(){modal(`<h2>Minhas matrizes</h2><p>Modelos reutilizáveis. A aplicação seleciona alimentos; ajuste as porções depois.</p><button data-action="newtemplate">Criar matriz</button>${state.templates.map(t=>`<article class="line"><h3>${esc(t.name)}</h3><small>${t.items.length} alimentos</small><div class="actions"><button data-templateapply="${t.id}">Escolher alimentos</button><button data-templateedit="${t.id}">Editar</button><button data-templatecopy="${t.id}">Duplicar</button><button data-templatedelete="${t.id}">Excluir</button></div></article>`).join('')||'<p>Nenhuma matriz cadastrada.</p>'}<button data-action="close">Fechar</button>`);}
function templateForm(id,preset='blank'){
 const existing=state.templates.find(t=>t.id===id);
 const t=existing||{id:uid(),name:'',items:[],categories:matrixPresets[preset]??[]};
 const rows=matrixRows(t);
 const legacy=existing&&!existing.categories&&(rows.length>5||rows.some(row=>row.ids.length>5));
 const size=legacy?rows.length:5;
 const options=(selected)=>'<option value="">—</option>'+state.foods.map(f=>`<option value="${f.id}" ${selected===f.id?'selected':''}>${esc(f.name)}</option>`).join('');
 modal(`<form id="templateform" data-id="${t.id}" data-legacy="${Boolean(legacy)}"><h2>${existing?'Editar matriz':'Criar matriz'}</h2>
  <label>Nome da matriz<input name="name" required maxlength="100" value="${esc(t.name)}" placeholder="Ex.: Café da manhã"></label>
  ${existing?'':`<div class="actions"><button type="button" data-preset="breakfast">Categorias de café da manhã</button><button type="button" data-preset="main">Categorias de almoço / janta</button></div>`}
  <p class="muted">Dê um nome a cada categoria e escolha seus alimentos no catálogo.</p>
  ${Array.from({length:size},(_,i)=>{
   const row=rows[i];
   return `<fieldset class="matrix-field" data-matrix-row><legend>Linha ${i+1}</legend>
    <label>Nome da categoria<input name="category" maxlength="60" value="${esc(row?.name||'')}" ${legacy?'readonly':''}></label>
    <div class="matrix-slots">${Array.from({length:Math.max(5,row?.ids.length??0)},(_,j)=>`<label>Opção ${j+1}<select name="option">${options(row?.ids[j])}</select></label>`).join('')}</div>
   </fieldset>`;
  }).join('')}
  <div class="actions"><button class="primary">Salvar matriz</button>${closeButton}</div></form>`);
}
function matrixPicker(t){
 const rows=matrixRows(t);
 const columns=Math.max(1,...rows.map(row=>row.ids.length));
 modal(`<form id="applytemplateform" data-id="${t.id}"><h2>${esc(t.name)}</h2>
 <p class="muted">Marque quantos alimentos quiser em cada categoria.</p>
 <div class="scroll matrix-scroll" tabindex="0" role="region" aria-label="Opções por categoria">
 <table class="matrix-grid"><thead><tr><th scope="col">Categoria</th>${Array.from({length:columns},(_,i)=>`<th scope="col">Opção ${i+1}</th>`).join('')}</tr></thead><tbody>
 ${rows.map(({name,ids},i)=>`<tr><th scope="row">${esc(name)}</th>${Array.from({length:columns},(_,j)=>{
  const f=state.foods.find(f=>f.id===ids[j]);
  return f?`<td><label class="matrix-choice"><input type="checkbox" name="choice-${i}" value="${f.id}" aria-label="${esc(name+': '+f.name)}"><img src="${image(f)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(f.name)}</span></label></td>`:'<td>—</td>';
 }).join('')}</tr>`).join('')}
 </tbody></table></div><button type="reset">Limpar escolhas</button>
 <label>Seleção atual<select name="method"><option value="add">Acrescentar alimentos</option><option value="replace">Substituir alimentos</option></select></label>
 <div class="actions"><button class="primary">Aplicar matriz</button>${closeButton}</div></form>`);
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.view){view=d.view;render();window.scrollTo(0,0);if(view==='foods')openOnline($('#dialog'),foodSearchOptions(false));return;}
 if(d.editmeal!==undefined){meal=+d.editmeal;view='builder';scope='meal';report=null;render();$('#meal-search')?.scrollIntoView({block:'start'});return;}
 if(d.refreshfood){
  const food=state.foods.find(f=>f.id===d.refreshfood);
  if(food?.off)previewFoodRefresh(food);
  return;
 }
 if(d.preview){
  const plan=state.plans.find(p=>p.id===d.preview);
  if(plan)previewPlan(plan);
  return;
 }
 if(d.food){editFood(d.food);return;}
 if(d.remove){state.current.meals[meal]=state.current.meals[meal].filter(r=>r.id!==d.remove);report=null;save();render();return;}
 if(d.load){$('#dialog').close();state.current=structuredClone(state.plans.find(p=>p.id===d.load));meal=0;removedMeal=null;save();view='builder';report=null;render();toast('Plano aberto como rascunho para editar e reutilizar.');return;}
 if(d.duplicate){if(state.plans.length>=100)return toast('Limite de 100 planos.');const p=structuredClone(state.plans.find(p=>p.id===d.duplicate));p.id=uid();p.name=(p.name+' (cópia)').slice(0,100);state.plans.push(p);$('#dialog').close();save();render();return;}
 if(d.delete){if(confirm('Excluir este plano da biblioteca?')){state.plans=state.plans.filter(p=>p.id!==d.delete);$('#dialog').close();save();render();}return;}
 if(d.mealsettings!==undefined){mealForm(+d.mealsettings);return;}
 if(d.deletemeal!==undefined){const i=+d.deletemeal;if(state.current.meals.length<=1)return toast('Mantenha pelo menos uma refeição.');modal(`<form id="removemealform" data-index="${i}"><h2>Remover ${esc(state.current.mealConfig[i].name)}?</h2><p>Esta refeição e seus ${state.current.meals[i].length} alimento(s) sairão do rascunho. As outras refeições serão mantidas. Você poderá desfazer a última remoção enquanto estiver neste plano.</p><div class="actions"><button class="danger">Remover refeição</button>${closeButton}</div></form>`);return;}
 if(d.templateedit){templateForm(d.templateedit);return;}
 if(d.templatecopy){if(state.templates.length>=100)return toast('Limite de 100 matrizes.');const t=structuredClone(state.templates.find(t=>t.id===d.templatecopy));t.id=uid();t.name=(t.name+' (cópia)').slice(0,100);state.templates.push(t);save();templateList();return;}
 if(d.templatedelete){if(confirm('Excluir esta matriz? Refeições já montadas serão preservadas.')){state.templates=state.templates.filter(t=>t.id!==d.templatedelete);save();templateList();}return;}
 if(d.preset){
  const form=$('#templateform'), oldName=form.elements.name.value;
  const configured=[...form.querySelectorAll('select')].some(el=>el.value);
  if(configured&&!confirm('Trocar as categorias e limpar as opções deste rascunho?'))return;
  templateForm(undefined,d.preset);
  $('#templateform').elements.name.value=oldName;
  return;
 }
 if(d.templateapply){matrixPicker(state.templates.find(t=>t.id===d.templateapply));return;}
 const action=d.action;
 if(action==='daytotals'){scope='day';render();$('#meal-editor')?.scrollIntoView({block:'start'});}
 if(action==='suggestday'){
  if(hasPartialFood(allRows(),state.foods))return toast('Complete energia e macros dos alimentos antes de sugerir porções do dia.');
  if(!allRows().some(r=>!r.fixed))return;
  const result=suggestDay(state.current.meals,state.foods,state.current.goals);
  state.current.meals=result.meals;
  scope='day';
  report=(result.within?'Porções calculadas. Metas dentro da margem de 5%.':'Porções aproximadas. Os alimentos e limites atuais podem não permitir atingir todas as metas.')+' '+keys.map(k=>labels[k]+': '+fmt(result.deviations[k])+' '+unit(k)).join(' · ');
  save();
  render();
  $('#meal-editor')?.scrollIntoView({block:'start'});
 }
 if(action==='templates')templateList();

 if(action==='newtemplate')templateForm();

 if(action==='addmeal')mealForm();
 if(action==='undomeal'&&removedMeal){try{meal=restoreMeal(state.current,removedMeal.item);removedMeal=null;report=null;save();render();}catch(error){toast(error.message);}}
 if(action==='close'){pendingRefresh=null;$('#dialog').close();}
 if(action==='confirmfoodrefresh'&&pendingRefresh){
  const {saved,candidate}=pendingRefresh;
  pendingRefresh=null;
  const index=state.foods.indexOf(saved);
  if(index<0){$('#dialog').close();return toast('A ficha mudou. Abra a atualização novamente.');}
  state.foods[index]=candidate;
  report=null;
  save();
  $('#dialog').close();
  render();
  toast('Alimento atualizado pelo Open Food Facts.');
 }
 if(action==='newfood')editFood();
 if(action==='online')openOnline($('#dialog'),foodSearchOptions(false));
 if(action==='prep'){view='builder';scope='prep';meal=prepIndices(state.current)[0]??0;render();$('#meal-editor')?.scrollIntoView({block:'start',behavior:'smooth'});}
 if(action==='goals')modal(`<form id="goalsform"><h2>Suas metas diárias</h2><div class="fields">${keys.map(k=>`<label>${labels[k]} (${unit(k)})<input name="${k}" type="number" min="0" max="${k==='kcal'?20000:2000}" step="0.1" required value="${state.current.goals[k]}"></label>`).join('')}</div><p class="muted">Distribuição atual: ${state.current.mealConfig.map((m,i)=>esc(m.name)+' '+fmt(mealShares(state.current.mealConfig)[i]*100)+'%').join(' · ')}. Energia é calculada pela tabela; pode diferir da fórmula 4/4/9.</p><div class="actions"><button class="primary">Salvar metas</button>${closeButton}</div></form>`);
 if(action==='calculate'){
  if(hasPartialFood(indices().flatMap(i=>state.current.meals[i]),state.foods))return toast('Complete energia e macros dos alimentos antes do cálculo automático.');
  const messages=[];for(const i of indices()){const result=solve(state.current.meals[i],state.foods,target(state.current.goals,[i],state.current.mealConfig),mode==='hybrid');state.current.meals[i]=result.rows;messages.push(`${state.current.mealConfig[i].name}: ${result.within?'metas dentro de 5%':result.converged?'metas não atingidas (possível inviabilidade com estes alimentos e limites)':'solução aproximada; convergência não confirmada'}. Desvios: ${keys.map(k=>`${labels[k]} ${result.deviations[k]>=0?'+':''}${fmt(result.deviations[k])} ${unit(k)}`).join(', ')}.`);}report=messages.join(' ');save();render();
 }
 if(action==='saveplan')modal(`<form id="planform"><h2>Salvar plano</h2><label>Nome<input name="name" required maxlength="100" value="${esc(state.current.name)}"></label><p class="muted">Atualiza este plano na biblioteca, se ele já existir.</p><div class="actions"><button class="primary">Salvar</button>${closeButton}</div></form>`);
 if(action==='newplan'&&confirm('Criar rascunho vazio? Salve o plano atual na biblioteca antes de continuar.')){state.current=fresh();meal=0;removedMeal=null;report=null;save();render();}
 if(action==='export'){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='nutriflow-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 if(action==='import')$('#importfile').click();
 if(action==='matrix')modal(`<h2>Matriz de porções equivalentes</h2><p class="muted">Quantidade na unidade base de cada alimento para atingir cada referência. Equivalência de um macro não significa equivalência dos demais. Valores grandes podem ser impraticáveis.</p><div class="scroll"><table><thead><tr><th>Alimento</th><th>25 g P</th><th>30 g C</th><th>10 g G</th><th>Frutas: 20 g C</th></tr></thead><tbody>${state.foods.map(f=>`<tr><td>${esc(f.name)}</td>${['p','c','f','fruit'].map(k=>`<td>${k==='fruit'&&f.group!=='fruit'?'—':equivalent(f,k)===null?'—':fmt(equivalent(f,k))+' '+baseUnit(f)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><button data-action="close">Fechar</button>`);
});
document.addEventListener('input',e=>{const el=e.target,d=el.dataset;if(!d.slider&&!d.units&&!d.grams)return;if(!el.checkValidity()||el.value==='')return;const id=d.slider||d.units||d.grams,r=state.current.meals[meal].find(r=>r.id===id),f=state.foods.find(f=>f.id===id);if(!r||!f)return;const g=portionGrams(Number(el.value),d.units?preferredMeasure(f)?.amount:1);if(!Number.isFinite(g)||g<0||g>2000)return;r.g=g;report=null;$('#calculation-report')?.remove();save();const row=el.closest('.quantity');const baseInput=row.querySelector('[data-grams]');if(baseInput!==el)baseInput.value=g;row.querySelector('[data-slider]').value=g;const units=row.querySelector('[data-units]');if(units&&units!==el)units.value=Number((g/preferredMeasure(f).amount).toFixed(4));row.querySelector('output').textContent=fmt(g)+' '+baseUnit(f);row.querySelector('.name small').innerHTML=esc(f.basis)+'<br>'+macros(total([r],state.foods));$('#live-meal-summary').innerHTML=summary(total(indices().flatMap(i=>state.current.meals[i]),state.foods),target(state.current.goals,indices(),state.current.mealConfig));$('#live-day-summary').textContent=macros(total(allRows(),state.foods));});
document.addEventListener('change',async e=>{const el=e.target,d=el.dataset;
 if(el.id==='meal'){meal=+el.value;report=null;render();}
 if(el.id==='scope'){scope=el.value;if(scope==='prep'&&!prepIndices(state.current).includes(meal))meal=prepIndices(state.current)[0]??0;report=null;render();}
 if(el.id==='mode'){mode=el.value;report=null;render();}
 if(el.id==='group'){group=el.value;render();}
 if(el.id==='search'){query=el.value;render();}
 if(d.grams||d.max||d.fixed){const r=state.current.meals[meal].find(r=>r.id===(d.grams||d.max||d.fixed));if(d.fixed)r.fixed=el.checked;else{if(!el.checkValidity()||el.value===''){toast('Informe uma quantidade válida, até 2000 na unidade indicada.');render();return;}r[d.grams?'g':'max']=Number(el.value);}report=null;save();render();}
 if(el.id==='importfile'){try{const file=el.files[0];if(!file)return;if(file.size>2000000)throw Error('O arquivo excede 2 MB.');const next=upgradeState(JSON.parse(await file.text()));if(confirm('Importar substituirá os dados atuais, incluindo alimentos e planos. Já exportou seu backup?')){try{localStorage.setItem('nutriflow-v2',JSON.stringify(next));storageBroken=false;}catch{throw Error('Não há espaço para salvar a importação. Os dados atuais foram mantidos.');}state=next;state.templates??=[];meal=0;removedMeal=null;report=null;render();toast('Backup importado.');}}catch(error){toast(error.message);}el.value='';}
});
document.addEventListener('submit',e=>{const form=e.target;if(!['goalsform','foodform','planform','mealform','removemealform','templateform','applytemplateform'].includes(form.id))return;e.preventDefault();const data=new FormData(form);
 
 if(form.id==='templateform'){
  const rows=[...form.querySelectorAll('[data-matrix-row]')].map(row=>({
   name:row.querySelector('[name=category]').value.trim(),
   ids:[...row.querySelectorAll('[name=option]')].map(el=>el.value).filter(Boolean)
  }));
  const t={id:form.dataset.id,name:String(data.get('name')).trim(),items:rows.flatMap(row=>row.ids.map(id=>({id,group:row.name})))};
  if(form.dataset.legacy!=='true')t.categories=rows.map(row=>row.name).filter(Boolean);
  if(!t.name||!validMatrix(t,new Set(state.foods.map(f=>f.id))))return toast('Informe nome e categorias únicas. Selecione pelo menos um alimento, sem repetições na matriz.');
  const index=state.templates.findIndex(x=>x.id===t.id);
  if(index<0){
   if(state.templates.length>=100)return toast('Limite de 100 matrizes.');
   state.templates.push(t);
  }else state.templates[index]=t;
  save();
  templateList();
  return;
 }
 if(form.id==='applytemplateform'){
  const t=state.templates.find(t=>t.id===form.dataset.id);
  const ids=[...data].filter(([name])=>name.startsWith('choice-')).map(([,id])=>id).filter(Boolean);
  if(!ids.length)return toast('Escolha pelo menos um alimento.');
  const items=t.items.filter(item=>ids.includes(item.id));
  const replace=data.get('method')==='replace';
  state.current.meals[meal]=applyTemplate(state.current.meals[meal],items,state.foods,replace);
 }
 if(form.id==='mealform'){const name=String(data.get('name')).trim(),kind=String(data.get('kind'));if(!name)return toast('Informe o nome da refeição.');try{if(form.dataset.index==='new'){meal=addMeal(state.current,name,kind);}else{const m=state.current.mealConfig[+form.dataset.index];m.name=name;m.kind=kind;}state.current.mealConfig[form.dataset.index==='new'?meal:+form.dataset.index].time=String(data.get('time')||'');}catch(error){return toast(error.message);}}
 if(form.id==='removemealform'){const index=+form.dataset.index,selectedId=state.current.mealConfig[meal]?.id;try{removedMeal={planId:state.current.id,item:removeMeal(state.current,index)};const found=state.current.mealConfig.findIndex(m=>m.id===selectedId);meal=found>=0?found:Math.min(index,state.current.meals.length-1);}catch(error){return toast(error.message);}}
 if(form.id==='goalsform'){state.current.goals=Object.fromEntries(keys.map(k=>[k,Number(data.get(k))]));}
 if(form.id==='foodform'){const f={id:form.dataset.id,name:String(data.get('name')).trim(),group:data.get('group'),basis:String(data.get('basis')).trim(),source:String(data.get('source')).trim(),max:Number(data.get('max')),...Object.fromEntries(keys.map(k=>[k,data.get(k)===''?null:Number(data.get(k))]))};if(foodDraft?.amountBase==='mL')f.amountBase='mL';
 const label=String(data.get('measureLabel')??'').trim(),amount=Number(data.get('measureAmount'));
 const original=preferredMeasure(foodDraft??{});
 if(label||amount){
  const measure={label,amount,source:original?.label===label&&original.amount===amount?original.source:'manual'};
  if(!validMeasure(measure))return toast('Informe o nome da medida e uma quantidade válida.');
  f.measure=measure;
 }else if(original||foodDraft?.measure===null)f.measure=null;if(foodDraft?.id===f.id&&foodDraft.off)f.off=structuredClone(foodDraft.off);if(foodDraft?.id===f.id&&foodDraft.labelInfo)f.labelInfo=structuredClone(foodDraft.labelInfo);if(foodDraft?.id===f.id&&foodDraft.extra)f.extra=structuredClone(foodDraft.extra);if(keys.every(k=>f[k]===null)&&!Object.keys(f.extra??{}).length)return toast('Informe pelo menos um valor nutricional.');if(!f.name)return toast('Informe o nome do alimento.');const n=state.foods.findIndex(x=>x.id===f.id);if(n>=0)state.foods[n]=f;else{if(state.foods.length>=300)return toast('Limite de 300 alimentos.');state.foods.push(f);}}
 if(form.id==='planform'){const name=String(data.get('name')).trim();if(!name)return toast('Informe o nome do plano.');const n=state.plans.findIndex(p=>p.id===state.current.id);if(n<0&&state.plans.length>=100)return toast('Limite de 100 planos.');state.current.name=name;const p=structuredClone(state.current);if(n>=0)state.plans[n]=p;else state.plans.push(p);toast('Plano salvo na biblioteca.');}
 report=null;save();$('#dialog').close();render();
 if(form.id==='applytemplateform')$('#meal-search')?.scrollIntoView({block:'start'});
});
window.addEventListener('online',()=>$('#network').textContent='Neste dispositivo');window.addEventListener('offline',()=>$('#network').textContent='Offline');
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.src.endsWith('/assets/food.svg')){e.target.src='./assets/food.svg';e.target.alt='Imagem indisponível; ilustração genérica';}},true);
$('#app-version').textContent='v'+globalThis.NUTRIFLOW_VERSION;
render();if(storageBroken)toast('Dados locais indisponíveis ou inválidos; não serão sobrescritos. Importe um backup válido para recuperar.');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{if(!sessionStorage.getItem('offline-ready')){toast('NutriFlow pronto para usar offline.');sessionStorage.setItem('offline-ready','1');}}).catch(()=>toast('Modo offline indisponível. Abra por HTTPS ou localhost.'));


setInterval(()=>{if(view==='day')document.querySelectorAll('.day-meal-scroll .meal-banner').forEach((b,i)=>b.classList.toggle('selected',i===activeMeal(state.current.mealConfig)));},30000);
