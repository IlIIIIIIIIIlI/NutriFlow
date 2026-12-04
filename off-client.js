import {searchUrl,normalizeProduct,canUseProduct} from './off-data.js';
export function createClient({fetcher=globalThis.fetch,now=()=>Date.now(),identify=()=>`NutriFlow/1.2 (${globalThis.location?.origin||'local'})`}={}){
 const cache=new Map();const last={name:-Infinity,code:-Infinity};let blockedUntil=0;
 return {async search(query,page=1,brazil=true,signal,{refresh=false}={}){
  const byCode=/^\d{8,14}$/.test(query.trim());
  const kind=byCode?'code':'name';
  const url=searchUrl(query,page,brazil),time=now(),hit=cache.get(url);if(!refresh&&hit&&time-hit.time<300000)return hit.result;
  const wait=Math.max(blockedUntil-time,(byCode?650:6500)-(time-last[kind]));if(wait>0)throw Error(`Aguarde ${Math.ceil(wait/1000)} segundos antes de consultar novamente.`);
  last[kind]=time;const controller=new AbortController(),abort=()=>controller.abort();
  if(signal?.aborted)throw new DOMException('Cancelado','AbortError');signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetcher(url,{signal:controller.signal,credentials:'omit',...(refresh?{cache:'no-store'}:{}),referrerPolicy:'no-referrer',headers:{'X-User-Agent':identify()}});
   if(response.status===429){blockedUntil=now()+60000;throw Error('Limite de consultas atingido. Aguarde um minuto.');}
   if(byCode&&response.status===404)return {products:[],count:0,hasNext:false};
   if(!response.ok)throw Error('O Open Food Facts está indisponível. Tente novamente mais tarde.');
   const data=await response.json();let products,count;
   if(byCode){products=data.status===1&&data.product?[data.product]:[];count=products.length;}
   else{
    if(!Array.isArray(data.hits))throw Error('Resposta inesperada do Open Food Facts.');
    products=data.hits.filter(p=>p&&typeof p==='object').slice(0,12).map(p=>({
     ...p,
     brands:Array.isArray(p.brands)?p.brands.filter(b=>typeof b==='string').map(b=>b.replace(/^[a-z]{2}:/i,'')).join(', '):p.brands,
     countries_tags:p.countries,
     labels_tags:p.labels_tags??p.labels
    }));
    count=Number.isFinite(data.count)?data.count:0;
   }
   const result={
    products:products.map(normalizeProduct).filter(canUseProduct),
    count,
    hasNext:!byCode&&page<100&&(Number.isFinite(data.page_count)?page<data.page_count:page*12<count)
   };
   cache.set(url,{time:now(),result});if(cache.size>20)cache.delete(cache.keys().next().value);return result;
  }catch(error){if(error.name==='AbortError'){if(signal?.aborted)throw error;throw Error('A consulta demorou demais. Tente novamente.');}if(error instanceof TypeError)throw Error('Não foi possível conectar. Verifique a internet; o serviço também pode estar indisponível ou bloqueando a conexão.');throw error;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }};
}
