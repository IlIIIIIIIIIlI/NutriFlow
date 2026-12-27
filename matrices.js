import {MAX_TEMPLATES} from './core.js';
import {mealTypes} from './meals.js';
import {missingPresets} from './presets.js';
import {matrixRows} from './templates.js';
import {icon} from './icons.js';
import {emptyState,esc,foodImage,iconButton,pageHead,plural} from './ui.js';

function matrixCard(template,foods){
 const type=mealTypes.find(type=>type.kind===template.kind),rows=matrixRows(template),id=esc(template.id),name=esc(template.name);
 return `<article class="panel matrix-card">
  <header><h2>${icon(type?.kind??'matrix')}<span>${name}</span></h2>
   <p class="muted">${plural(rows.length,'categoria','categorias')} · ${plural(template.items.length,'opção','opções')}</p></header>
  <div class="matrix-map">${rows.map(row=>`<div class="map-row"><span>${esc(row.name)}</span><span class="map-foods">${row.ids.length?row.ids.map(id=>{
   const food=foods.find(food=>food.id===id);
   return `<img src="${foodImage(food)}" alt="${esc(food.name)}" title="${esc(food.name)}" loading="lazy" referrerpolicy="no-referrer">`;
  }).join(''):'<small>sem opções</small>'}</span></div>`).join('')}</div>
  <footer class="actions"><button type="button" class="primary" data-action="usematrix" data-id="${id}">${icon('menu')}<span>Usar</span></button>
   <button type="button" data-action="editmatrix" data-id="${id}">${icon('edit')}<span>Editar</span></button>
   ${iconButton('copy','Duplicar matriz '+template.name,`data-action="copymatrix" data-id="${id}"`)}${iconButton('trash','Excluir matriz '+template.name,`data-action="deletematrix" data-id="${id}"`)}</footer>
 </article>`;
}

export function matricesView(state){
 const {templates,foods}=state,missing=missingPresets(state).length;
 return pageHead('Matrizes','Cada linha é uma categoria; cada coluna, uma opção com porção equivalente. É por elas que você monta o cardápio.',
   `${missing?`<button type="button" data-action="restorepresets">${icon('undo')}<span>Restaurar modelos</span></button>`:''}<button type="button" class="primary" data-action="newmatrix" ${templates.length>=MAX_TEMPLATES?'disabled':''}>${icon('plus')}<span>Nova matriz</span></button>`)+
  (templates.length?`<div class="matrix-library">${templates.map(template=>matrixCard(template,foods)).join('')}</div>`
   :`<section class="panel">${emptyState('matrix','Nenhuma matriz','Crie a sua com as opções que você costuma comer, ou comece pelos modelos de café da manhã, almoço, janta e outros.',
     `<div class="actions"><button type="button" class="primary" data-action="newmatrix">Nova matriz</button><button type="button" data-action="restorepresets">Restaurar modelos</button></div>`)}</section>`);
}
