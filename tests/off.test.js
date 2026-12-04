import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeProduct,toFood,refreshedFood,searchUrl,safeImage,validOffMeta} from '../off-data.js';
import {createClient} from '../off-client.js';import {validate,defaults,total,solve} from '../core.js';
const sample=(more={})=>({code:'7891234567890',product_name_pt:'Aveia',brands:'Teste',nutrition_data_per:'100g',quantity:'500 g',countries_tags:['en:brazil'],nutriments:{'energy-kcal_100g':380,proteins_100g:12,carbohydrates_100g:62,fat_100g:8},image_front_small_url:'https://images.openfoodfacts.org/images/products/789/123/456/7890/front_pt.1.200.jpg',...more});
const response=data=>({ok:true,status:200,json:async()=>data});
test('busca por nome usa Search-a-licious com filtro Brasil e paginação',()=>{
 const u=new URL(searchUrl('aveia',2));
 assert.equal(u.hostname,'search.openfoodfacts.org');
 assert.equal(u.searchParams.get('q'),'"aveia" countries:"en:brazil"');
 assert.equal(u.searchParams.get('page'),'2');
 assert.equal(u.searchParams.get('langs'),'pt,en');
 assert.equal(new URL(searchUrl('aveia',1,false)).searchParams.get('q'),'"aveia"');
});
test('código de barras usa consulta direta e preserva zeros',()=>{assert.match(searchUrl('0012345678901'),/product\/0012345678901.json/);assert.throws(()=>searchUrl('a'));});
test('normalização preserva todos os macros por massa',()=>{const p=normalizeProduct(sample());assert.deepEqual([p.kcal,p.p,p.c,p.f],[380,12,62,8]);assert.deepEqual(p.reasons,[]);assert.ok(p.brazil);});
test('ausente não vira zero; energia pode vir em kJ',()=>{const a=sample();delete a.nutriments.proteins_100g;assert.equal(toFood(normalizeProduct(a)).p,null);const b=sample();delete b.nutriments['energy-kcal_100g'];b.nutriments['energy-kj_100g']=418.4;assert.ok(Math.abs(normalizeProduct(b).kcal-100)<1e-9);});

test('volume confirmado mantém mL e registros com medidas contraditórias são bloqueados',()=>{
 const liquid=normalizeProduct(sample({quantity:'1 L',serving_size:'1 copo (200 ml)',serving_quantity:200,serving_quantity_unit:'ml'}));
 const food=toFood(liquid);
 assert.equal(food.amountBase,'mL');
 assert.deepEqual(food.measure,{label:'copo',amount:200,source:'off'});
 assert.equal(total([{id:food.id,g:50}],[food]).kcal,190);
 assert.throws(()=>toFood(normalizeProduct(sample({quantity:'500 g',serving_size:'1 copo (200 mL)'}))));
 assert.throws(()=>toFood(normalizeProduct(sample({quantity:'',nutrition_data_per:''}))));
});
test('porções nomeadas usam a contagem do rótulo e pesos simples mantêm a base',()=>{
 const withServing=(serving_size,serving_quantity)=>toFood(normalizeProduct(sample({serving_size,serving_quantity,serving_quantity_unit:'g'})));
 assert.equal(withServing('1 egg (48 g)',48).measure.amount,48);
 assert.equal(withServing('0.5 Unidade (100 g)',100).measure.amount,200);
 assert.equal(withServing('½ unidade (100 g)',100).measure.amount,200);
 assert.equal(withServing('3 quadrados (25 g)',25).measure.amount,25/3);
 assert.equal(withServing('70.0g',70).measure,undefined);
 assert.equal(withServing('3 quadrados (25 g)',30).measure,undefined);
});
test('lactose positiva impede adição mesmo com selo contraditório',()=>{const p=sample({labels_tags:['en:lactose-free']});p.nutriments.lactose_100g=3;const n=normalizeProduct(p);assert.throws(()=>toFood(n));assert.ok(n.lactoseLabel);});
test('URLs externas e scripts não entram como imagens',()=>{for(const value of ['javascript:alert(1)','https://evil.test/x','https://images.openfoodfacts.org.evil.test/x','https://user@images.openfoodfacts.org/images/products/a.jpg'])assert.equal(safeImage(value),'');});
test('produto importado faz roundtrip no backup v1',()=>{const f=toFood(normalizeProduct(sample()));const data={version:1,foods:[f],plans:[],current:{id:'a',name:'Teste',goals:defaults,meals:[[],[],[],[]]}};assert.deepEqual(validate(JSON.parse(JSON.stringify(data))),data);assert.ok(validOffMeta(f.off));data.foods[0].off.image='https://evil.test/x';assert.throws(()=>validate(data));});
test('metadados de foto malformados são rejeitados',()=>{assert.equal(Boolean(validOffMeta({code:'x',image:'',importedAt:'today'})),false);});
test('consulta usa cache e espaçamento sem requisições extras',async()=>{let calls=0,time=0;const client=createClient({now:()=>time,fetcher:async()=>{calls++;return response({hits:[sample()],count:1});}});await client.search('aveia');await client.search('aveia');assert.equal(calls,1);await assert.rejects(client.search('arroz'),/Aguarde/);time=7000;await client.search('arroz');assert.equal(calls,2);});
test('429 impõe bloqueio sem repetição automática',async()=>{let time=0,calls=0;const c=createClient({now:()=>time,fetcher:async()=>{calls++;return {status:429,ok:false};}});await assert.rejects(c.search('aveia'),/Limite/);time=10000;await assert.rejects(c.search('arroz'),/Aguarde/);assert.equal(calls,1);});
test('falha de rede é explicada e não transforma resposta em vazio',async()=>{const c=createClient({fetcher:async()=>{throw new TypeError('Failed to fetch');}});await assert.rejects(c.search('aveia'),/conectar/);});
test('produto não encontrado retorna lista vazia',async()=>{const c=createClient({fetcher:async()=>response({status:0})});assert.equal((await c.search('7891234567890')).products.length,0);});
test('resposta inválida é rejeitada',async()=>{const c=createClient({fetcher:async()=>response({error:'invalid'})});await assert.rejects(c.search('aveia'),/inesperada/);});
test('valores fracionários reais respeitam a precisão do formulário',()=>{const p=normalizeProduct(sample());p.c=56.66666666667;p.f=7.66666666667;const f=toFood(p);assert.equal(f.c,56.67);assert.equal(f.f,7.67);});


test('busca por nome mantém fichas parciais, omite fichas vazias e valida a massa',async()=>{
 const product=sample();
 const partial={...product,code:'7891234567891',nutriments:{'energy-kcal_100g':90,carbohydrates_100g:22,fiber_100g:2}};
 const invalid={...product,code:'7891234567898',nutriments:{}};
 const volume={...product,code:'7891234567899',serving_quantity_unit:'ml'};
 const ambiguous={...product,code:'7891234567897',quantity:''};
 const c=createClient({fetcher:async()=>response({
  hits:[{...product,brands:['xx:Nutry'],countries:['en:brazil']},partial,invalid,volume,ambiguous],count:25,page_count:3
 })});
 const matches=await c.search('aveia');
 assert.equal(matches.hasNext,true);
 assert.equal(matches.products.length,2);
 const match=matches.products[0];
 assert.equal(typeof match.kcal,'number');
 assert.equal(match.brand,'Nutry');
 assert.equal(match.brazil,true);
 assert.equal(toFood(match).id,'off-'+match.code);
 const incomplete=toFood(matches.products[1]);
 assert.deepEqual([incomplete.kcal,incomplete.c,incomplete.p,incomplete.f,incomplete.extra.fiber],[90,22,null,null,2]);
});

test('backup conserva campos ausentes e totais indicam apenas as somas conhecidas',()=>{
 const p=sample({nutriments:{'energy-kcal_100g':90,carbohydrates_100g:22,sugars_100g:12}});
 const food=toFood(normalizeProduct(p));
 const row={id:food.id,g:50,max:200,fixed:false};
 const data={version:1,foods:[food],plans:[],current:{id:'a',name:'Dia',goals:defaults,meals:[[row],[],[],[]]}};
 assert.deepEqual(validate(JSON.parse(JSON.stringify(data))),data);
 assert.deepEqual(total([row],[food]),{kcal:45,p:0,c:11,f:0,missing:['p','f']});
 assert.deepEqual(total([{...row,g:0}],[food]),{kcal:0,p:0,c:0,f:0});
 assert.throws(()=>solve([row],[food],defaults),/Complete energia/);
});

test('porção sem contagem, Nutri-Score, NOVA e alertas sobrevivem à importação',()=>{
 const raw=sample({serving_size:'30 g',serving_quantity:30,serving_quantity_unit:'g',
  nova_group:4,nutriscore_grade:'d',nutrient_levels:{sugars:'high',fat:'low',salt:'moderate'},
  nutrient_levels_tags:['en:fat-in-high-quantity','en:saturated-fat-in-high-quantity']});
 const baked=toFood(normalizeProduct(raw));
 assert.deepEqual(baked.labelInfo,{serving:{amount:30,base:'g',text:'30 g'},score:'d',nova:4,high:['sugars','saturated-fat']});
 assert.equal(baked.measure,undefined);
 const data={version:1,foods:[baked],plans:[],current:{id:'a',name:'Teste',goals:defaults,meals:[[],[],[],[]]}};
 assert.deepEqual(validate(JSON.parse(JSON.stringify(data))),data);
});
test('indicadores desconhecidos e porções com peso contraditório ficam ausentes',()=>{
 const raw=sample({serving_size:'3 quadrados (25 g)',serving_quantity:30,serving_quantity_unit:'g',
  nova_group:0,nutriscore_grade:'unknown',nutrient_levels:{sugars:'moderate'}});
 assert.deepEqual(normalizeProduct(raw).labelInfo,{});
 assert.equal(toFood(normalizeProduct(raw)).labelInfo,undefined);
});

test('restaurar usa ficha nova mantendo a referência do plano e rejeita mudança de base',()=>{
 const source=normalizeProduct(sample());
 const saved={...toFood(source),id:'custom-id',name:'Nome editado',p:99};
 const fresh=refreshedFood(saved,source);
 assert.equal(fresh.id,saved.id);
 assert.equal(fresh.p,12);
 assert.equal(saved.p,99);
 assert.throws(()=>refreshedFood(saved,{...source,amountBase:'mL'}),/unidade da fonte mudou/);
 assert.throws(()=>refreshedFood(saved,null),/não retornou/);
});
test('atualização ignora cache do cliente e solicita dados novos',async()=>{
 let calls=0,now=0,networkCache;
 const c=createClient({now:()=>now,fetcher:async(url,options)=>{
  calls++;
  networkCache=options.cache;
  return response({status:1,product:sample()});
 }});
 await c.search('7891234567890');
 now=700;
 await c.search('7891234567890',1,false,undefined,{refresh:true});
 assert.equal(calls,2);
 assert.equal(networkCache,'no-store');
});
