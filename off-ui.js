import {readRecent,rememberRecent} from './recent-foods.js';
import {createClient} from './off-client.js';import {toFood,productUrl} from './off-data.js';
const client=createClient();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===null?'—':n.toLocaleString('pt-BR',{maximumFractionDigits:1});
export function openOnline(dialog,onAdd,hasFood,onClose=()=>{}){
 let page=1,activeQuery='',brazil=true,controller;
 dialog.innerHTML=`<h2>Buscar alimentos online</h2><p>Consulte o Open Food Facts sem baixar a base inteira.</p><form id="off-search-form"><label>Nome, marca ou código de barras<input name="query" id="off-query" required minlength="2" maxlength="100" placeholder="Ex.: aveia ou código de barras"></label><label><input id="off-brazil" type="checkbox" checked> Produtos vendidos no Brasil (busca por nome)</label><button class="primary" id="off-search" type="submit">Buscar</button></form><p class="muted">A busca e as fotos usam internet. Apenas o termo pesquisado é enviado ao serviço; seus planos e metas permanecem no dispositivo.</p><div class="actions"><button type="button" id="off-recent">Recentes (até 300)</button></div><p id="off-status" role="status"></p><div id="off-results"></div><div class="actions"><button id="off-prev" type="button" disabled>Anterior</button><button id="off-next" type="button" disabled>Próxima</button><button id="off-close" type="button">Fechar</button></div><footer>Dados: colaboradores do <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a> / DbCL. Fotos: colaboradores do Open Food Facts, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Verifique o rótulo da sua marca.</footer>`;
 const q=s=>dialog.querySelector(s),status=q('#off-status'),results=q('#off-results'),form=q('#off-search-form'),prev=q('#off-prev'),next=q('#off-next'),search=q('#off-search');
 dialog.showModal();
 function onDialogClose(){
  if(dialog.open&&dialog.contains(form))return;
  controller?.abort();
  dialog.removeEventListener('close',onDialogClose);
 }
 dialog.addEventListener('close',onDialogClose);
 q('#off-close').onclick=()=>{controller?.abort();dialog.close();onClose();};
 function paint(products){
   results.innerHTML=products.map(p=>`<article class="line"><div class="food"><img src="${esc(p.image||'./assets/food.svg')}" alt="${p.image?'Foto da embalagem':'Ilustração genérica'}" loading="lazy" referrerpolicy="no-referrer"><div class="desc"><h3>${esc(p.name)}</h3><small>${esc(p.brand)} · ${p.code}${p.brazil?' · Brasil':''}</small></div></div>${p.pending?'<p class="muted">Abra a ficha para consultar a tabela nutricional.</p>':`<p>Por 100 g ou 100 ml, conforme rótulo: ${fmt(p.kcal)} kcal · P ${fmt(p.p)} · C ${fmt(p.c)} · G ${fmt(p.f)}</p><p class="muted">${p.lactoseLabel?'Cadastro com selo sem lactose; confirme no rótulo.':'Ausência de lactose não confirmada.'}</p>${p.reasons.length?`<p class="notice">${p.reasons.map(esc).join(' ')}</p>`:''}`}<div class="actions"><button type="button" data-off-${p.pending?'detail':'add'}="${p.code}" ${hasFood('off-'+p.code)||p.reasons.length?'disabled':''}>${hasFood('off-'+p.code)?'Já adicionado':p.pending?'Ver tabela nutricional':'Revisar e adicionar'}</button><span class="muted" role="status"></span><a href="${productUrl(p.code)}" target="_blank" rel="noopener">Ver fonte e foto</a></div></article>`).join('');
   results.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{img.src='./assets/food.svg';img.alt='Imagem indisponível; ilustração genérica';},{once:true}));
   results.onclick=async e=>{
    const button=e.target.closest('[data-off-add],[data-off-detail]');
    if(!button||button.disabled)return;
    const index=products.findIndex(p=>p.code===(button.dataset.offAdd||button.dataset.offDetail));
    const product=products[index];
    if(!product)return;
    if(!product.pending){dialog.close();onAdd(toFood(product));return;}
    controller?.abort();
    const current=new AbortController();
    controller=current;
    const message=button.nextElementSibling;
    button.disabled=true;
    message.textContent='Carregando ficha…';
    try{
     const response=await client.search(product.code,1,false,current.signal);
     if(current.signal.aborted||!button.isConnected||!dialog.open)return;
     const detail=response.products.find(p=>p.code===product.code);
     if(!detail){message.textContent='Ficha não encontrada.';return;}
     products[index]=detail;
     try{rememberRecent(localStorage,[detail]);}catch{status.textContent='Não foi possível salvar os recentes.';}
     paint(products);
     results.querySelector('[data-off-add="'+detail.code+'"]')?.focus();
    }catch(error){
     if(!current.signal.aborted)message.textContent=error.message;
    }finally{button.disabled=false;if(current.signal.aborted&&button.isConnected)message.textContent='';}
   };
 }
 q('#off-recent').onclick=()=>{controller?.abort();search.disabled=false;prev.disabled=true;next.disabled=true;const products=readRecent(localStorage);status.textContent=products.length+' produtos recentes salvos neste dispositivo. Fotos exigem internet.';paint(products);};
 async function run(requestedPage){
  controller?.abort();controller=new AbortController();const current=controller;
  search.disabled=true;prev.disabled=true;next.disabled=true;results.innerHTML='';status.textContent='Buscando…';
  try{
   const data=await client.search(activeQuery,requestedPage,brazil,current.signal);if(!dialog.open||!form.isConnected||current.signal.aborted)return;
   page=requestedPage;status.textContent=data.products.length?`${data.count.toLocaleString('pt-BR')} resultados informados pelo serviço · página ${page}`:'Nenhum produto encontrado. Tente outro nome ou código de barras.';
   try{rememberRecent(localStorage,data.products);}catch{status.textContent+=' · Não foi possível salvar os recentes.';}
   paint([...data.products]);
   prev.disabled=page===1;next.disabled=!data.hasNext;
  }catch(error){if(error.name!=='AbortError'&&dialog.open)status.textContent=error.message;}
  finally{if(dialog.open&&!current.signal.aborted)search.disabled=false;}
 }
 form.onsubmit=e=>{e.preventDefault();e.stopPropagation();activeQuery=q('#off-query').value.trim();brazil=q('#off-brazil').checked;run(1);};
 prev.onclick=()=>run(page-1);next.onclick=()=>run(page+1);
}
