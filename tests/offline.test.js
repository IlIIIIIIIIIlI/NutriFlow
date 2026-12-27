import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const root=new URL('../',import.meta.url),read=path=>readFileSync(new URL(path,root),'utf8');
const list=path=>readdirSync(new URL(path,root),{withFileTypes:true}).filter(entry=>entry.isFile()).map(entry=>entry.name);

function cachedFiles(){
 const context=createContext({importScripts(){},addEventListener(){},registration:{scope:'http://local/'}});
 context.self=context;
 runInContext(read('sw.js')+';self.files=FILES;',context);
 return [...context.files];
}
test('o cache offline contém exatamente os arquivos do aplicativo',()=>{
 const expected=['./','./index.html','./style.css','./manifest.webmanifest',
  ...list('.').filter(name=>name.endsWith('.js')&&!['sw.js','server.js'].includes(name)).map(name=>'./'+name),
  ...list('assets/').map(name=>'./assets/'+name),...list('assets/meals/').map(name=>'./assets/meals/'+name)];
 assert.deepEqual(cachedFiles().sort(),expected.sort());
});
test('versão do aplicativo e do pacote coincidem',()=>{
 assert.ok(read('version.js').includes(`'${JSON.parse(read('package.json')).version}'`));
});
test('todo ícone usado pelas telas existe',()=>{
 const icons=read('icons.js'),known=new Set([...icons.matchAll(/^ '?(\w+)'?:'/gm)].map(match=>match[1]));
 const used=new Set(list('.').filter(name=>name.endsWith('.js')).flatMap(name=>[...read(name).matchAll(/\b(?:icon|iconButton|emptyState)\('(\w+)'/g)].map(match=>match[1])));
 for(const match of read('index.html').matchAll(/data-icon="(\w+)"/g))used.add(match[1]);
 assert.ok(used.size>20);
 assert.deepEqual([...used].filter(name=>!known.has(name)),[]);
});
