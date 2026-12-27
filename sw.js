importScripts('./version.js');
const PREFIX='nutriflow-'+self.registration.scope;
const CACHE=PREFIX+'release-'+self.NUTRIFLOW_VERSION;
const modules=['app','version','core','meals','foods','measures','food-labels','templates','presets','off-data','off-client','recent-foods','icons','ui','dialogs','builder','day','matrices','catalog','plans','off-ui','matrix-editor'];
const meals=['breakfast','lunch','afternoon','preworkout','dinner','supper'];
const foods=['food','rice','brownrice','oats','chicken','beans','chickpeas','banana','pineapple','avocado','peanuts','egg','oil','plantprotein',
 'beef','pork','hake','salmon','tuna','tofu','bread','wholebread','cornmeal','pasta','potato','sweetpotato','cassava','blackbeans','lentils',
 'apple','papaya','orange','strawberry','carrot','broccoli','zucchini','tomato','beet','lettuce','kale','arugula','spinach','cashew','brazilnut'];
const FILES=['./','./index.html','./style.css','./manifest.webmanifest',
 ...modules.map(name=>`./${name}.js`),
 ...meals.map(name=>`./assets/meals/${name}.webp`),
 ...['icon.svg','icon-192.png','icon-512.png',...foods.map(name=>name+'.svg')].map(file=>'./assets/'+file)];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith(PREFIX)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;event.respondWith(caches.open(CACHE).then(async cache=>{const saved=await cache.match(event.request);if(saved)return saved;try{return await fetch(event.request);}catch(error){if(event.request.mode==='navigate')return cache.match('./index.html');throw error;}}));});
