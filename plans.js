import {total} from './core.js';
import {mealShares} from './meals.js';
import {foodLines,mealCover} from './day.js';
import {icon} from './icons.js';
import {emptyState,esc,macroLine,mealImage,pageHead,plural} from './ui.js';

function planTile(plan,state){
 const filled=plan.meals.filter(rows=>rows.length).length;
 const cover=plan.mealConfig[plan.meals.findIndex(rows=>rows.length)]??plan.mealConfig[0];
 return `<button type="button" class="plan-tile" data-action="previewplan" data-id="${esc(plan.id)}">
  <img src="${mealImage(cover.kind)}" alt="" loading="lazy">
  <span class="plan-tile-body"><strong>${esc(plan.name)}</strong>${plan.id===state.current.id?'<span class="tag">Em edição</span>':''}
   <small>${filled} de ${plural(plan.meals.length,'refeição','refeições')}</small><small>${macroLine(total(plan.meals.flat(),state.foods))}</small></span>${icon('next')}</button>`;
}

export function plansView(state){
 return pageHead('Planos','Cardápios salvos para repetir ou variar.',
   `<button type="button" data-action="newplan">${icon('new')}<span>Novo cardápio</span></button><button type="button" class="primary" data-action="saveplan">${icon('save')}<span>Salvar o atual</span></button>`)+
  (state.plans.length?`<section class="plan-list" aria-label="Planos salvos">${state.plans.map(plan=>planTile(plan,state)).join('')}</section>`
   :`<section class="panel">${emptyState('plans','Nenhum plano salvo',`O cardápio em edição, “${esc(state.current.name)}”, é só um rascunho. Salve para guardá-lo aqui.`,'<button type="button" class="primary" data-action="saveplan">Salvar o atual</button>')}</section>`)+
  `<section class="panel backup"><div><h2>Backup</h2><p class="muted">Seus dados ficam só neste navegador. Exporte um arquivo de vez em quando; importar substitui tudo.</p></div>
   <div class="actions"><button type="button" data-action="export">${icon('download')}<span>Exportar JSON</span></button><button type="button" data-action="import">${icon('upload')}<span>Importar JSON</span></button>
   <input type="file" id="importfile" accept="application/json,.json" hidden></div></section>`;
}

export function planPreview(plan,foods){
 const shares=mealShares(plan.mealConfig),empty=plan.mealConfig.filter((_,index)=>!plan.meals[index].length),id=esc(plan.id);
 return `<p class="macro-line">${macroLine(total(plan.meals.flat(),foods))}</p>
  <div class="stack">${plan.mealConfig.map((meal,index)=>plan.meals[index].length?`<section class="meal-card preview">${mealCover(meal,shares[index])}${foodLines(plan.meals[index],foods)}</section>`:'').join('')}</div>
  ${empty.length?`<p class="muted">Sem alimentos: ${empty.map(meal=>esc(meal.name)).join(', ')}.</p>`:''}
  <footer class="dialog-foot"><button type="button" class="danger" data-action="deleteplan" data-id="${id}">${icon('trash')}<span>Excluir</span></button>
   <button type="button" data-action="copyplan" data-id="${id}">${icon('copy')}<span>Duplicar</span></button><button type="button" class="primary" data-action="loadplan" data-id="${id}">${icon('edit')}<span>Editar</span></button></footer>`;
}
