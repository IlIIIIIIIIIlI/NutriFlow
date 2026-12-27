import './version.js';
import {defaults,goalStatus,hasPartialFood,keys,solve,suggestDay,target,upgradeState,MAX_FOODS,MAX_PLANS,MAX_TEMPLATES} from './core.js';
import {activeMeal,addMeal,defaultMeals,mealShares,mealTypes,removeMeal,restoreMeal} from './meals.js';
import {foods as seedFoods} from './foods.js';
import {addPresets,seedPresets} from './presets.js';
import {addOption,applyTemplate,categoryGroup,defaultPortion,matrixForMeal,optionAmount,portionGrams,stepPortion,toggleOption,validMatrix,MAX_AMOUNT,MAX_OPTIONS} from './templates.js';
import {baseUnit,preferredMeasure,validMeasure} from './measures.js';
import {labelInfoFor} from './food-labels.js';
import {refreshedFood} from './off-data.js';
import {createClient} from './off-client.js';
import {mountFoodSearch,openFoodSearch} from './off-ui.js';
import {openMatrixEditor} from './matrix-editor.js';
import {announce,ask,hideToast,openPanel,toast} from './dialogs.js';
import {builderView,mealSummary,planStatus,syncBuilder} from './builder.js';
import {matricesView} from './matrices.js';
import {dayView} from './day.js';
import {catalogList,catalogView,equivalenceTable,foodForm} from './catalog.js';
import {planPreview,plansView} from './plans.js';
import {icon} from './icons.js';
import {esc,fmt,labels,locate,plural,unit} from './ui.js';

const STORE='nutriflow-v2';
// Ao ajustar à meta, cada alimento escolhido conserva ao menos esta fração da porção.
const KEEP=.25;
const $=selector=>document.querySelector(selector);
const app=$('#app');
const newId=()=>crypto.randomUUID();
const refreshClient=createClient();

/* Estado salvo no dispositivo */
let state={version:2,foods:structuredClone(seedFoods),current:{id:newId(),name:'Meu plano',goals:{...defaults},...defaultMeals()},plans:[],templates:[]};
let storageBroken=false,saveTimer=null;
try{
 const raw=localStorage.getItem(STORE)??localStorage.getItem('nutriflow-v1');
 if(raw)state=upgradeState(JSON.parse(raw));
}catch{storageBroken=true;}

function save(){
 clearTimeout(saveTimer);
 saveTimer=null;
 hideToast(true); // Uma nova mudança encerra a chance de desfazer a anterior.
 if(storageBroken){toast('Armazenamento indisponível ou inválido. Exporte seus dados; os anteriores foram preservados.');return false;}
 try{localStorage.setItem(STORE,JSON.stringify(state));return true;}
 catch{toast('Não foi possível salvar. Exporte um backup JSON.');return false;}
}
function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(save,250);}

/* Telas */
const ui={view:'builder',meal:0,query:'',group:'all',dayTab:'meals',listScope:'day',removedMeal:null};
const views={builder:builderView,matrices:matricesView,day:dayView,foods:catalogView,plans:plansView};
const routes={cardapio:'builder',matrizes:'matrices',dia:'day',alimentos:'foods',planos:'plans'};
const titles={builder:'Cardápio',matrices:'Matrizes',day:'Meu dia',foods:'Alimentos',plans:'Planos'};
let stopSearch=null;

function render(){
 ui.meal=Math.max(0,Math.min(ui.meal,state.current.meals.length-1));
 stopSearch?.();
 stopSearch=null;
 const focused=app.contains(document.activeElement)&&locate(document.activeElement);
 app.innerHTML=views[ui.view](state,ui);
 document.title=titles[ui.view]+' · NutriFlow';
 for(const link of document.querySelectorAll('[data-view]')){
  if(link.dataset.view===ui.view)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 if(ui.view==='foods')stopSearch=mountFoodSearch($('#catalog-search'),{...searchOptions('catalog'),onQuery(query){ui.query=query;refresh();}});
 if(ui.view==='builder'){
  const tab=$('.meal-tab[aria-current]'),strip=tab.parentElement;
  strip.scrollLeft=tab.offsetLeft-(strip.clientWidth-tab.clientWidth)/2;
 }
 if(focused)app.querySelector(focused)?.focus({preventScroll:true});
}
// Reflete uma mudança de quantidade ou de catálogo sem refazer a tela: as barras deslizam, a busca e o foco permanecem.
function refresh(options){
 if(ui.view==='builder')syncBuilder(app,state,ui,options);
 else if(ui.view==='foods')$('#catalog-list').innerHTML=catalogList(state,ui);
 else render();
}
function commit(options){const saved=save();refresh(options);return saved;}
// Para mudanças que alteram a estrutura da tela: refeições, matrizes, metas, planos.
function commitAll(){const saved=save();if(ui.view==='foods')refresh();else render();return saved;}
// change devolve a mensagem do aviso; o botão Desfazer volta ao estado anterior.
function undoable(change,reflect=commitAll){
 const before=structuredClone(state),meal=ui.meal,message=change();
 if(reflect())toast(message,()=>{state=before;ui.meal=meal;commitAll();});
}

function enter(){
 ui.query='';
 render();
 scrollTo({top:0,behavior:'instant'});
 app.classList.remove('enter');
 void app.offsetWidth;
 app.classList.add('enter');
}
function route(){
 const view=routes[location.hash.slice(1)];
 if(!view)return;
 ui.view=view;
 ui.removedMeal=null;
 enter();
 $('h1').focus({preventScroll:true});
}
function go(view){
 const hash='#'+Object.keys(routes).find(name=>routes[name]===view);
 if(location.hash===hash)route();
 else location.hash=hash;
}
addEventListener('hashchange',route);

/* Alimentos e busca */
const getFood=id=>state.foods.find(food=>food.id===id);
const mealRows=()=>state.current.meals[ui.meal];
const mealConfig=()=>state.current.mealConfig[ui.meal];
const currentMatrix=()=>matrixForMeal(mealConfig(),state.templates);

function ensureFood(food){
 const existing=getFood(food.id);
 if(existing)return existing;
 if(state.foods.length>=MAX_FOODS){toast(`Limite de ${MAX_FOODS} alimentos.`);return null;}
 state.foods.push(food);
 return food;
}
// Aproveita medidas e indicadores vistos na busca para completar alimentos já salvos.
function learnFrom(products){
 let updated=false;
 for(const product of products){
  const saved=state.foods.find(food=>food.off?.code===product.code);
  if(!saved||baseUnit(saved)!==baseUnit(product))continue;
  if(validMeasure(product.measure)&&saved.measure===undefined&&saved.unitGrams===undefined){saved.measure=product.measure;updated=true;}
  const known=labelInfoFor(saved),combined={...known,...labelInfoFor(product)};
  if(JSON.stringify(combined)!==JSON.stringify(known)){saved.labelInfo=combined;updated=true;}
 }
 if(updated)commit();
}
function searchOptions(context){
 const inMeal=context==='meal';
 return {
  context,foods:()=>state.foods,onMetadata:learnFrom,
  hasFood:id=>inMeal?mealRows().some(row=>row.id===id):Boolean(getFood(id)),
  onAdd(food){
   const saved=ensureFood(food);
   if(!saved)return false;
   if(inMeal)state.current.meals[ui.meal]=applyTemplate(mealRows(),[{id:saved.id,amount:defaultPortion(saved)}],state.foods);
   commit(inMeal?{entering:saved.id}:undefined);
   return true;
  }
 };
}

/* Matrizes */
function saveTemplate(next){
 const index=state.templates.findIndex(template=>template.id===next.id);
 if(index<0&&state.templates.length>=MAX_TEMPLATES)return `Limite de ${MAX_TEMPLATES} matrizes.`;
 if(index<0)state.templates.push(next);
 else state.templates[index]=next;
 return '';
}
function editMatrix(template,assign){
 openMatrixEditor({template,foods:state.foods,
  onImport(food){const saved=ensureFood(food);if(saved)save();return saved;},
  onSave(next){
   const problem=saveTemplate(next);
   if(problem)return problem;
   if(assign)mealConfig().matrix=next.id;
   commitAll();
   toast(`Matriz “${next.name}” salva.`);
  }
 });
}

/* Cardápio em edição */
const draftAtRisk=()=>state.current.meals.some(rows=>rows.length)&&!planStatus(state).saved;
async function replaceDraft(next,message){
 if(draftAtRisk()&&!await ask({title:'Trocar o cardápio em edição?',text:`As mudanças em “${esc(state.current.name)}” não estão salvas em Planos.`,confirm:'Trocar'}))return;
 undoable(()=>{state.current=next;ui.meal=0;ui.removedMeal=null;return message;});
 go('builder');
}
function adjust(rows,goals,run){
 if(hasPartialFood(rows,state.foods))return toast('Complete energia e macros dos alimentos com tabela parcial antes de ajustar.');
 undoable(()=>{
  const {values,within}=run();
  if(within)return 'Porções ajustadas. Todos os macros a até 5% da meta.';
  const gaps=keys.filter(key=>goalStatus(values[key],goals[key])!=='ok').map(key=>{
   const gap=values[key]-goals[key];
   return `${labels[key].toLowerCase()} ${gap>0?'+':'−'}${fmt(Math.abs(gap),key==='kcal'?0:1)} ${unit(key)}`;
  });
  return `Ajustado até onde estes alimentos permitem. Fora da meta: ${gaps.join(', ')}.`;
 });
}

/* Formulários */
let foodDraft=null;
const formFoot=submit=>`<p class="form-error" role="alert"></p><footer class="dialog-foot"><button type="button" data-close>Cancelar</button><button class="primary">${submit}</button></footer>`;
function mealForm(index){
 const isNew=index===undefined,meal=isNew?{name:'',kind:'afternoon'}:state.current.mealConfig[index];
 openPanel({title:isNew?'Nova refeição':'Editar refeição',size:'compact',body:`<form id="mealform" data-index="${isNew?'new':index}">
  <label>Nome<input name="name" maxlength="60" required value="${esc(meal.name)}" placeholder="Ex.: Pós treino"></label>
  <label>Tipo<select name="kind">${mealTypes.map(type=>`<option value="${type.kind}" ${meal.kind===type.kind?'selected':''}>${type.name}</option>`).join('')}</select></label>
  <label>Horário (opcional)<input type="time" name="time" value="${esc(meal.time||'')}"></label>
  <p class="muted">O tipo define a imagem e a matriz sugerida. As metas do dia são divididas entre as refeições; os pesos dos alimentos não mudam.</p>
  ${formFoot(isNew?'Adicionar':'Salvar')}</form>`});
}
function openFoodForm(food,isNew){
 foodDraft=food;
 openPanel({title:isNew?'Novo alimento':'Editar alimento',body:foodForm(food,isNew)});
}
const macroEnergy=goals=>4*goals.p+4*goals.c+9*goals.f;

const forms={
 mealform(data,form){
  const name=String(data.get('name')).trim(),kind=String(data.get('kind')),isNew=form.dataset.index==='new';
  if(!name)return 'Informe o nome da refeição.';
  if(isNew)ui.meal=addMeal(state.current,name,kind);
  const meal=state.current.mealConfig[isNew?ui.meal:Number(form.dataset.index)];
  Object.assign(meal,{name,kind,time:String(data.get('time')||'')});
 },
 goalsform(data){state.current.goals=Object.fromEntries(keys.map(key=>[key,Number(data.get(key))]));},
 planform(data,form){
  const name=String(data.get('name')).trim(),copy=form.dataset.copy!==undefined;
  if(!name)return 'Informe o nome do plano.';
  const index=copy?-1:state.plans.findIndex(plan=>plan.id===state.current.id);
  if(index<0&&state.plans.length>=MAX_PLANS)return `Limite de ${MAX_PLANS} planos.`;
  if(copy)state.current.id=newId();
  state.current.name=name;
  const plan=structuredClone(state.current);
  if(index<0)state.plans.push(plan);
  else state.plans[index]=plan;
  return {toast:`“${name}” salvo em Planos.`};
 },
 foodform(data,form){
  const draft=foodDraft,food={id:form.dataset.id,name:String(data.get('name')).trim(),group:data.get('group'),basis:String(data.get('basis')).trim(),source:String(data.get('source')).trim(),max:Number(data.get('max')),
   ...Object.fromEntries(keys.map(key=>[key,data.get(key)===''?null:Number(data.get(key))]))};
  if(!food.name)return 'Informe o nome do alimento.';
  if(draft.amountBase==='mL')food.amountBase='mL';
  const label=String(data.get('measureLabel')??'').trim(),amount=Number(data.get('measureAmount')),original=preferredMeasure(draft);
  if(label||amount){
   const measure={label,amount,source:original?.label===label&&original.amount===amount?original.source:'manual'};
   if(!validMeasure(measure))return 'Informe o nome da medida e quanto ela pesa.';
   food.measure=measure;
  }else if(original||draft.measure===null)food.measure=null;
  for(const key of ['off','labelInfo','extra'])if(draft[key])food[key]=structuredClone(draft[key]);
  if(keys.every(key=>food[key]===null)&&!Object.keys(food.extra??{}).length)return 'Informe pelo menos um valor nutricional.';
  const index=state.foods.findIndex(item=>item.id===food.id);
  if(index<0&&state.foods.length>=MAX_FOODS)return `Limite de ${MAX_FOODS} alimentos.`;
  if(index<0)state.foods.push(food);
  else state.foods[index]=food;
  return {toast:`${food.name} salvo.`};
 }
};
document.addEventListener('submit',event=>{
 const form=event.target,handler=forms[form.id];
 if(!handler)return;
 event.preventDefault();
 let result;
 try{result=handler(new FormData(form),form);}catch(error){result=error.message;}
 if(typeof result==='string'){form.querySelector('.form-error').textContent=result;return;}
 form.closest('dialog').close();
 if(commitAll()&&result?.toast)toast(result.toast);
});

/* Restaurar a ficha de um produto a partir da fonte */
async function refreshFood(saved){
 const controller=new AbortController();
 const dialog=openPanel({title:'Restaurar dados da fonte',size:'compact',body:`<p><strong>${esc(saved.name)}</strong></p><p role="status">Consultando Open Food Facts…</p>`,onClose:()=>controller.abort()});
 try{
  const data=await refreshClient.search(saved.off.code,1,false,controller.signal,{refresh:true});
  if(!dialog.open)return;
  const candidate=refreshedFood(saved,data.products[0]);
  const value=(food,key)=>food[key]===null?'—':fmt(food[key])+' '+unit(key);
  dialog.querySelector('.dialog-body').innerHTML=`<p><strong>${esc(candidate.name)}</strong></p>
   <table class="data-table"><thead><tr><th scope="col">Por 100 ${baseUnit(candidate)}</th><th scope="col">Salvo</th><th scope="col">Open Food Facts</th></tr></thead>
   <tbody>${keys.map(key=>`<tr><th scope="row">${labels[key]}</th><td>${value(saved,key)}</td><td>${value(candidate,key)}</td></tr>`).join('')}</tbody></table>
   <p class="muted">A ficha volta aos dados da fonte. Os planos que usam o alimento são recalculados com as quantidades já salvas.</p>
   <footer class="dialog-foot"><button type="button" data-close>Cancelar</button><button type="button" class="primary" data-confirm>Restaurar da fonte</button></footer>`;
  const confirm=dialog.querySelector('[data-confirm]');
  confirm.onclick=()=>{
   const index=state.foods.indexOf(saved);
   dialog.close();
   if(index<0)return toast('A ficha mudou. Abra a atualização novamente.');
   undoable(()=>{state.foods[index]=candidate;return 'Alimento atualizado pelo Open Food Facts.';});
  };
  confirm.focus();
 }catch(error){
  if(dialog.open&&!controller.signal.aborted)dialog.querySelector('[role=status]').textContent=error.message;
 }
}

/* Ações dos botões: data-action chama a função com os demais data-* */
const actions={
 openmeal({index}){ui.meal=Number(index);go('builder');},
 showday(){go('day');},
 meal({index,advance}){
  ui.meal=Number(index);
  render();
  if(advance===undefined)return;
  $('.meal-tabs').scrollIntoView({block:'start'});
  $('.meal-tab[aria-current]').focus({preventScroll:true});
 },
 toggle({id}){
  const row=mealRows().find(row=>row.id===id),{name}=getFood(id);
  const change=()=>{state.current.meals[ui.meal]=toggleOption(mealRows(),currentMatrix(),id,state.foods);return `${name} saiu da refeição.`;};
  // Outro toque traria a porção da matriz, não a que a pessoa acertou.
  if(row&&(row.fixed||row.g!==optionAmount(currentMatrix(),id,state.foods)))undoable(change,commit);
  else{change();commit({entering:row?undefined:id});}
  announce(`${name} ${row?'saiu':'entrou'}. ${mealSummary(state,ui.meal)}`);
 },
 addoption({group}){
  const count=()=>currentMatrix().items.filter(item=>item.group===group).length;
  const picker=openFoodSearch({...searchOptions('matrix'),title:`Opções de ${esc(group)}`,group:categoryGroup(group),hasFood:id=>currentMatrix().items.some(item=>item.id===id),
   onAdd(food){
    const saved=ensureFood(food);
    if(!saved)return false;
    const next=addOption(currentMatrix(),group,saved);
    if(!validMatrix(next,new Set(state.foods.map(item=>item.id))))return false;
    saveTemplate(next);
    commitAll();
    if(count()>=MAX_OPTIONS)picker.close();
    return true;
   }});
 },
 editmatrix({id}){editMatrix(state.templates.find(template=>template.id===id));},
 newmatrix(){
  const inBuilder=ui.view==='builder';
  editMatrix({id:newId(),name:'',items:[],categories:[],...(inBuilder?{kind:mealConfig().kind}:{})},inBuilder);
 },
 usematrix({id}){
  const template=state.templates.find(template=>template.id===id),index=state.current.mealConfig.findIndex(meal=>meal.kind===template.kind);
  if(index>=0)ui.meal=index;
  mealConfig().matrix=id;
  save();
  go('builder');
 },
 copymatrix({id}){
  if(state.templates.length>=MAX_TEMPLATES)return toast(`Limite de ${MAX_TEMPLATES} matrizes.`);
  const index=state.templates.findIndex(template=>template.id===id),copy=structuredClone(state.templates[index]);
  Object.assign(copy,{id:newId(),name:copy.name.slice(0,92)+' (cópia)'});
  undoable(()=>{state.templates.splice(index+1,0,copy);return `“${copy.name}” criada.`;});
 },
 deletematrix({id}){
  undoable(()=>{
   const [removed]=state.templates.splice(state.templates.findIndex(template=>template.id===id),1);
   return `Matriz “${removed.name}” excluída. As refeições já montadas continuam iguais.`;
  });
 },
 restorepresets(){undoable(()=>{const added=addPresets(state);return added?`${plural(added,'modelo restaurado','modelos restaurados')}.`:'Sem espaço para os modelos: exclua uma matriz ou alimento.';});},
 searchfood(){openFoodSearch({...searchOptions('meal'),title:`Adicionar a ${esc(mealConfig().name)}`});},
 step({id,direction}){
  const row=mealRows().find(row=>row.id===id);
  row.g=stepPortion(row,getFood(id),Number(direction));
  commit({editing:id});
 },
 fix({id}){const row=mealRows().find(row=>row.id===id);row.fixed=!row.fixed;commit();},
 removefood({id}){
  undoable(()=>{state.current.meals[ui.meal]=mealRows().filter(row=>row.id!==id);return `${getFood(id).name} saiu da refeição.`;});
 },
 clearmeal(){undoable(()=>{state.current.meals[ui.meal]=[];return `${mealConfig().name} esvaziada.`;});},
 adjustmeal(){
  const goals=target(state.current.goals,[ui.meal],state.current.mealConfig);
  adjust(mealRows(),goals,()=>{const result=solve(mealRows(),state.foods,goals,true,KEEP);state.current.meals[ui.meal]=result.rows;return result;});
 },
 adjustday(){
  adjust(state.current.meals.flat(),state.current.goals,()=>{const result=suggestDay(state.current.meals,state.foods,state.current.goals,KEEP);state.current.meals=result.meals;return result;});
 },
 addmeal(){mealForm();},
 mealsettings({index}){mealForm(Number(index));},
 removemeal({index}){
  ui.removedMeal={planId:state.current.id,item:removeMeal(state.current,Number(index))};
  commitAll();
  $('[data-action=undomeal]').focus();
 },
 undomeal(){
  ui.meal=restoreMeal(state.current,ui.removedMeal.item);
  ui.removedMeal=null;
  commitAll();
 },
 goals(){
  const {goals,mealConfig}=state.current,shares=mealShares(mealConfig);
  openPanel({title:'Metas diárias',size:'compact',body:`<form id="goalsform"><div class="fields">${keys.map(key=>`<label>${labels[key]} (${unit(key)})<input name="${key}" type="number" inputmode="decimal" min="0" max="${key==='kcal'?20000:2000}" step="0.1" required value="${goals[key]}"></label>`).join('')}</div>
   <p class="muted">Os macros acima somam <strong data-macro-energy>${fmt(macroEnergy(goals),0)}</strong> kcal (4 por grama de proteína e carboidrato, 9 por grama de gordura).</p>
   <p class="muted">Divisão entre as refeições: ${mealConfig.map((meal,i)=>`${esc(meal.name)} ${fmt(shares[i]*100,0)}%`).join(' · ')}.</p>${formFoot('Salvar metas')}</form>`});
 },
 newplan(){
  // Metas, nomes e horários são da rotina da pessoa: o cardápio novo só começa sem alimentos.
  const {goals,mealConfig,meals}=state.current;
  replaceDraft({id:newId(),name:'Novo cardápio',goals:{...goals},mealConfig:structuredClone(mealConfig),meals:meals.map(()=>[])},'Cardápio novo, com as mesmas metas e refeições.');
 },
 saveplan(){
  const known=state.plans.some(plan=>plan.id===state.current.id);
  openPanel({title:'Salvar plano',size:'compact',body:`<form id="planform"><label>Nome<input name="name" required maxlength="100" value="${esc(state.current.name)}"></label>
   <p class="form-error" role="alert"></p><footer class="dialog-foot"><button type="button" data-close>Cancelar</button>${known?'<button type="button" data-action="saveascopy">Salvar como novo</button>':''}<button class="primary">${known?'Atualizar plano':'Salvar'}</button></footer></form>`})
   .querySelector('[name=name]').select();
 },
 saveascopy(_,{form}){form.dataset.copy='';form.requestSubmit();delete form.dataset.copy;},
 previewplan({id}){
  const plan=state.plans.find(plan=>plan.id===id);
  openPanel({title:esc(plan.name),body:planPreview(plan,state.foods)});
 },
 loadplan({id},button){
  const plan=state.plans.find(plan=>plan.id===id);
  button.closest('dialog').close();
  replaceDraft(structuredClone(plan),`“${plan.name}” aberto para edição.`);
 },
 copyplan({id},button){
  if(state.plans.length>=MAX_PLANS)return toast(`Limite de ${MAX_PLANS} planos.`);
  const index=state.plans.findIndex(plan=>plan.id===id),copy=structuredClone(state.plans[index]);
  Object.assign(copy,{id:newId(),name:copy.name.slice(0,92)+' (cópia)'});
  button.closest('dialog').close();
  undoable(()=>{state.plans.splice(index+1,0,copy);return `“${copy.name}” criado.`;});
 },
 deleteplan({id},button){
  button.closest('dialog').close();
  undoable(()=>{
   const [removed]=state.plans.splice(state.plans.findIndex(plan=>plan.id===id),1);
   return `Plano “${removed.name}” excluído.`;
  });
 },
 newfood(){openFoodForm({id:newId(),name:ui.query,group:'p',kcal:null,p:null,c:null,f:null,max:200,basis:'Cru / seco ou conforme rótulo',source:'Rótulo informado pelo usuário'},true);},
 editfood({id}){openFoodForm(getFood(id),false);},
 refreshfood({id}){refreshFood(getFood(id));},
 equivalences(){openPanel({title:'Tabela de equivalências',size:'wide',body:equivalenceTable(state.foods)});},
 group({value},button){
  ui.group=value;
  for(const option of button.parentElement.children)option.setAttribute('aria-pressed',option===button);
  refresh();
 },
 daytab({value}){ui.dayTab=value;render();},
 listscope({value}){ui.listScope=value;render();},
 export(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  Object.assign(document.createElement('a'),{href:url,download:'nutriflow-backup.json'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 },
 import(){$('#importfile').click();}
};
document.addEventListener('click',event=>{
 if(event.target.closest('.skip')){event.preventDefault();app.focus();return;}
 if(event.target.closest('[data-view]')?.dataset.view===ui.view)scrollTo({top:0});
 const button=event.target.closest('button[data-action]');
 if(button)actions[button.dataset.action]?.(button.dataset,button);
});

/* Campos de porção: a soma acompanha enquanto se digita ou arrasta. */
const portionId=({dataset:{grams,units,slider}})=>grams??units??slider;
function readPortion(field){
 const row=mealRows().find(row=>row.id===portionId(field));
 if(!row||field.value===''||!field.checkValidity())return false;
 row.g=Math.min(MAX_AMOUNT,portionGrams(Number(field.value),field.dataset.units===undefined?1:preferredMeasure(getFood(row.id)).amount));
 return true;
}
document.addEventListener('input',event=>{
 if(event.target.form?.id==='goalsform'){
  const goals=Object.fromEntries(new FormData(event.target.form));
  event.target.form.querySelector('[data-macro-energy]').textContent=fmt(macroEnergy(goals),0);
 }
 if(!readPortion(event.target))return;
 saveSoon();
 refresh({editing:portionId(event.target),typing:true});
});
document.addEventListener('change',async event=>{
 const field=event.target,{max}=field.dataset;
 if(field.id==='meal-matrix'){mealConfig().matrix=field.value;commitAll();}
 if(portionId(field)!==undefined){
  const valid=readPortion(field);
  commit({editing:portionId(field)});
  if(!valid)toast(`Use uma quantidade entre 0 e ${fmt(MAX_AMOUNT)}.`);
 }
 if(max!==undefined){
  const valid=field.checkValidity()&&field.value!=='';
  if(valid)mealRows().find(row=>row.id===max).max=Number(field.value);
  commit({editing:max});
  if(!valid)toast(`Use um limite entre 0,1 e ${fmt(MAX_AMOUNT)}.`);
 }
 if(field.id==='importfile'){
  const [file]=field.files;
  if(!file)return;
  try{
   if(file.size>2_000_000)throw Error('O arquivo excede 2 MB.');
   const next=upgradeState(JSON.parse(await file.text()));
   if(!await ask({title:'Importar backup?',text:'Alimentos, matrizes, planos e o cardápio atual serão substituídos pelos do arquivo.',confirm:'Importar e substituir',danger:true}))return;
   seedPresets(next);
   try{localStorage.setItem(STORE,JSON.stringify(next));}
   catch{throw Error('Não há espaço para salvar a importação. Os dados atuais foram mantidos.');}
   storageBroken=false;
   state=next;
   Object.assign(ui,{meal:0,removedMeal:null});
   render();
   toast('Backup importado.');
  }catch(error){toast(error instanceof SyntaxError?'O arquivo não é um JSON válido.':error.message);}
  finally{field.value='';}
 }
});

/* Conexão, imagens, relógio e uso offline */
const showNetwork=()=>{$('#network').hidden=navigator.onLine;};
addEventListener('online',showNetwork);
addEventListener('offline',showNetwork);
addEventListener('pagehide',()=>{if(saveTimer)save();});
document.addEventListener('error',event=>{
 const image=event.target;
 if(image.tagName!=='IMG'||image.src.endsWith('/assets/food.svg'))return;
 image.src='./assets/food.svg';
 if(image.alt)image.alt='Imagem indisponível; ilustração genérica';
},true);
setInterval(()=>{
 if(ui.view!=='day')return;
 const active=activeMeal(state.current.mealConfig);
 document.querySelectorAll('.timeline .stop').forEach((stop,index)=>stop.toggleAttribute('data-active',index===active));
},30000);

for(const node of document.querySelectorAll('[data-icon]'))node.innerHTML=icon(node.dataset.icon);
$('#app-version').textContent='v'+globalThis.NUTRIFLOW_VERSION;
showNetwork();
if(seedPresets(state)&&!storageBroken)save();
ui.view=routes[location.hash.slice(1)]??ui.view;
enter();
if(storageBroken)toast('Dados locais indisponíveis ou inválidos; não serão sobrescritos. Importe um backup válido para recuperar.');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
 if(sessionStorage.getItem('offline-ready'))return;
 toast('NutriFlow pronto para usar offline.');
 sessionStorage.setItem('offline-ready','1');
}).catch(()=>toast('Modo offline indisponível. Abra por HTTPS ou localhost.'));
