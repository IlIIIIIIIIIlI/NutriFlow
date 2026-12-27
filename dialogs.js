import {icon} from './icons.js';
import {locate} from './ui.js';

let panels=0;

/* Abre um <dialog> e devolve o elemento. Elementos com data-close fecham o painel; beforeClose pode impedir. */
export function openPanel({title,body,size='',beforeClose,onClose}){
 const opener=locate(document.activeElement),titleId='panel-title-'+(++panels);
 const dialog=document.createElement('dialog');
 dialog.className=size;
 dialog.setAttribute('aria-labelledby',titleId);
 dialog.innerHTML=`<div class="dialog-head"><h2 id="${titleId}">${title}</h2><button type="button" class="icon-button" data-close aria-label="Fechar">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;
 const leave=async()=>{if(!beforeClose||await beforeClose())dialog.close();};
 dialog.addEventListener('click',event=>{if(event.target.closest('[data-close]'))leave();});
 dialog.addEventListener('cancel',event=>{if(beforeClose){event.preventDefault();leave();}});
 dialog.addEventListener('close',()=>{
  if(current&&dialog.contains(current.box))show(current.box);
  dialog.remove();
  onClose?.();
  // A tela de trás pode ter sido refeita: devolve o foco ao controle equivalente.
  if(opener&&document.activeElement===document.body)document.querySelector(opener)?.focus({preventScroll:true});
 },{once:true});
 document.body.append(dialog);
 dialog.showModal();
 return dialog;
}

export function ask({title,text,confirm,danger=false}){
 return new Promise(resolve=>{
  let answer=false;
  const dialog=openPanel({title,size:'compact',onClose:()=>resolve(answer),
   body:`<p>${text}</p><footer class="dialog-foot"><button type="button" data-close>Cancelar</button><button type="button" class="${danger?'danger':'primary'}" data-yes>${confirm}</button></footer>`});
  dialog.querySelector('[data-yes]').onclick=()=>{answer=true;dialog.close();};
 });
}

export const announce=text=>{document.querySelector('#live').textContent=text;};

let current;
export function hideToast(onlyUndo=false){
 if(!current||(onlyUndo&&!current.undo))return;
 clearTimeout(current.timer);
 current.box.remove();
 current=null;
}
// Entra no diálogo aberto, se houver, porque o resto da página fica inerte atrás dele.
function show(box){
 ([...document.querySelectorAll('dialog[open]')].at(-1)??document.body).append(box);
 if(box.showPopover){box.popover='manual';box.showPopover();}
}
export function toast(text,undo){
 hideToast();
 const box=document.createElement('div');
 box.className='toast';
 box.setAttribute('role','status');
 box.append(Object.assign(document.createElement('span'),{textContent:text}));
 if(undo){
  const button=Object.assign(document.createElement('button'),{type:'button',textContent:'Desfazer'});
  button.onclick=()=>{hideToast();undo();};
  box.append(button);
 }
 show(box);
 current={box,undo:Boolean(undo),timer:setTimeout(hideToast,undo?12000:6000)};
}
