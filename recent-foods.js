import {labelInfoFor} from './food-labels.js';
import {validMeasure} from './measures.js';
import {safeImage,cleanExtra} from './off-data.js';
export const RECENT_KEY='nutriflow-online-recent-v1';
export function cleanRecent(p){
 if(!p||!/^\d{8,14}$/.test(p.code)||typeof p.name!=='string'||!Array.isArray(p.reasons)||p.reasons.some(x=>typeof x!=='string'))return null;
 if(!['kcal','p','c','f'].every(k=>p[k]===null||(typeof p[k]==='number'&&Number.isFinite(p[k])&&p[k]>=0&&p[k]<=(k==='kcal'?1000:100))))return null;
 return {code:p.code,name:p.name.slice(0,200),brand:String(p.brand||'').slice(0,100),kcal:p.kcal,p:p.p,c:p.c,f:p.f,extra:cleanExtra(p.extra),labelInfo:labelInfoFor(p),...(p.amountBase==='mL'?{amountBase:'mL'}:{}),...(validMeasure(p.measure)?{measure:p.measure}:{}),image:safeImage(p.image),reasons:p.reasons.filter(reason=>reason!=='Informação de calorias ou macros ausente/inválida.').slice(0,10).map(x=>x.slice(0,300)),lactoseLabel:p.lactoseLabel===true,lactose:p.lactose,brazil:p.brazil===true,pending:p.pending===true};
}
export function mergeRecent(old,incoming){const seen=new Set();
 const verified=new Map(old.filter(p=>p&&!p.pending&&['kcal','p','c','f'].some(key=>p[key]!==null)).map(p=>[p.code,p]));
 return [...incoming.map(p=>p?.pending?(verified.get(p.code)||p):p),...old].map(cleanRecent).filter(p=>{if(!p||seen.has(p.code))return false;seen.add(p.code);return true;}).slice(0,300);}
export function readRecent(storage){try{const data=JSON.parse(storage.getItem(RECENT_KEY)||'[]');return Array.isArray(data)?mergeRecent(data,[]):[];}catch{return [];}}
export function rememberRecent(storage,products){const data=mergeRecent(readRecent(storage),products);storage.setItem(RECENT_KEY,JSON.stringify(data));return data;}
