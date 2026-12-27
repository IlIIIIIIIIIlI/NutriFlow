import {equivalent,keys} from './core.js';
import {foodGroups} from './foods.js';
import {baseUnit,preferredMeasure} from './measures.js';
import {foodIndicators} from './off-ui.js';
import {productUrl} from './off-data.js';
import {icon} from './icons.js';
import {MAX_AMOUNT} from './templates.js';
import {emptyState,esc,fmt,foodImage,iconButton,labels,matches,pageHead,segmented,unit} from './ui.js';

const shown=[['kcal','kcal'],['p','P'],['c','C'],['f','G']];

function foodCard(food){
 const id=esc(food.id),partial=keys.some(key=>food[key]===null);
 return `<article class="food-card">
  <img class="thumb" src="${foodImage(food)}" alt="${food.off?'Foto do produto':''}" loading="lazy" referrerpolicy="no-referrer">
  <div class="food-main"><h3>${esc(food.name)}</h3><small>${esc(food.basis)}</small>
   <dl class="facts">${shown.map(([key,label])=>`<div><dt>${label}</dt><dd>${fmt(food[key],key==='kcal'?0:1)}</dd></div>`).join('')}</dl>
   ${foodIndicators(food)}
   <small class="food-source">${partial?'Tabela parcial · ':''}${food.off?`<a href="${productUrl(food.off.code)}" target="_blank" rel="noopener">Open Food Facts</a> · foto CC BY-SA 3.0`:esc(food.source)}</small></div>
  <div class="food-tools">${iconButton('edit','Editar '+food.name,`data-action="editfood" data-id="${id}"`)}
   ${food.off?iconButton('refresh',`Atualizar ${food.name} pelo Open Food Facts`,`data-action="refreshfood" data-id="${id}"`):''}</div>
 </article>`;
}

export function catalogList(state,ui){
 const found=state.foods.filter(food=>(ui.group==='all'||food.group===ui.group)&&matches(food.name+' '+(food.off?.code??''),ui.query));
 if(!found.length)return emptyState('search','Nada no seu catálogo','Busque na web pelo mesmo nome ou cadastre o alimento com os dados do rótulo.',`<button type="button" data-action="newfood">Novo alimento</button>`);
 const groups=Object.entries(foodGroups).map(([group,name])=>[name,found.filter(food=>food.group===group)]).filter(([,foods])=>foods.length);
 return groups.map(([name,foods])=>`<section class="food-group"><h2>${name} <small>${foods.length}</small></h2><div class="food-grid">${foods.map(foodCard).join('')}</div></section>`).join('');
}

export function catalogView(state,ui){
 return pageHead('Alimentos','Composição por 100 g ou 100 mL. Valores e medidas são editáveis.',
   `<button type="button" data-action="equivalences">${icon('table')}<span>Equivalências</span></button><button type="button" class="primary" data-action="newfood">${icon('plus')}<span>Novo alimento</span></button>`)+
  `<section class="panel food-search" id="catalog-search" aria-label="Buscar alimentos"></section>
  ${segmented('Categoria','group',[['all','Todos'],...Object.entries(foodGroups)],ui.group)}
  <div id="catalog-list">${catalogList(state,ui)}</div>
  <p class="muted">Industrializados: confirme a declaração “sem lactose” e ajuste os valores pelo rótulo da sua marca. A proteína vegetal inicial é um exemplo editável.</p>`;
}

export function equivalenceTable(foods){
 const columns=[['p','25 g de proteínas'],['c','30 g de carboidratos'],['f','10 g de gorduras'],['fruit','20 g de carb. (frutas)']];
 return `<p class="muted">Quanto pesar de cada alimento para chegar à referência da coluna. Igualar um macro não iguala os demais.</p>
  <div class="scroll" tabindex="0" role="region" aria-label="Tabela de equivalências"><table class="data-table"><thead><tr><th scope="col">Alimento</th>${columns.map(([,label])=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
  <tbody>${foods.map(food=>`<tr><th scope="row">${esc(food.name)}</th>${columns.map(([kind])=>{
   const amount=kind==='fruit'&&food.group!=='fruit'?null:equivalent(food,kind);
   return `<td>${amount===null||amount>MAX_AMOUNT?'—':fmt(amount,0)+'\u00a0'+baseUnit(food)}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function foodForm(food,isNew){
 const measure=preferredMeasure(food),base=baseUnit(food);
 return `<form id="foodform" data-id="${esc(food.id)}">
  <label>Nome<input name="name" required maxlength="100" value="${esc(food.name)}"></label>
  <label>Categoria<select name="group">${Object.entries(foodGroups).map(([value,name])=>`<option value="${value}" ${value===food.group?'selected':''}>${name}</option>`).join('')}</select></label>
  <fieldset><legend>Valores por 100 ${base}</legend><p class="muted">Deixe em branco o que o rótulo não informa.</p>
   <div class="fields">${keys.map(key=>`<label>${labels[key]} (${unit(key)})<input name="${key}" type="number" inputmode="decimal" min="0" max="${key==='kcal'?1000:100}" step="0.01" value="${food[key]??''}" placeholder="—"></label>`).join('')}</div></fieldset>
  <fieldset><legend>Medida caseira (opcional)</legend><div class="fields"><label>Nome<input name="measureLabel" maxlength="60" value="${esc(measure?.label??'')}" placeholder="Ex.: fatia"></label>
   <label>Quanto pesa uma (${base})<input type="number" inputmode="decimal" name="measureAmount" min="0.1" max="2000" step="any" value="${measure?.amount??''}"></label></div></fieldset>
  <label>Base de pesagem<input name="basis" maxlength="200" required value="${esc(food.basis)}"></label>
  <label>Fonte ou marca<input name="source" maxlength="500" required value="${esc(food.source)}"></label>
  <label>Limite por refeição ao ajustar à meta (${base})<input name="max" type="number" inputmode="decimal" min="0.1" max="2000" step="0.1" required value="${food.max}"></label>
  ${isNew?'':'<p class="muted">Mudar a composição recalcula todos os planos que usam este alimento.</p>'}
  <p class="form-error" role="alert"></p>
  <footer class="dialog-foot"><button type="button" data-close>Cancelar</button><button class="primary">Salvar alimento</button></footer></form>`;
}
