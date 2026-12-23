// Lightweight UI integration using the source scripts and DOM doubles. No SDK/network.
const vm = require('node:vm'), fs = require('node:fs'), assert = require('node:assert/strict');
const read = name => fs.readFileSync(__dirname+'/../site/'+name,'utf8');
const html=read('index.html');
const nodes={}, listeners={};
class Element {
  constructor(tag='div'){
    this.tagName=tag.toUpperCase();this.dataset={};this.children=[];this.lastChild={};
    this.style={setProperty(){},removeProperty(){}};this.classList={toggle(){}};
    this.offsetWidth=165;this.offsetHeight=80;this.clientHeight=280;this.isConnected=true;
  }
  getContext(){return new Proxy({},{get(){return ()=>{}}})}
  getBoundingClientRect(){return {left:150,right:190,top:230,bottom:270}}
  setAttribute(k,v){this[k]=String(v)}
  getAttribute(k){return this[k]}
  removeAttribute(k){delete this[k]}
  querySelector(q){return q==='img'?this.children.find(el=>el.tagName==='IMG'):node(q)}
  querySelectorAll(){return sections}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  click(){this.onclick({stopPropagation(){},detail:1})}
  focus(){}
  setPointerCapture(){}
  remove(){this.isConnected=false}
  showModal(){this.open=true}
  close(){this.open=false}
  reportValidity(){return true}
}
const node = id=>nodes[id]??=new Element();
for(const [,tag,id] of html.matchAll(/<([^<>]*? id="([^"]+)"[^<>]*)>/g)){
 assert(!nodes[id],id);node(id).hidden=/\bhidden\b/.test(tag)
}
const sections=['costs','travel','thumbnails','where'].map(id=>{const el=id==='thumbnails'?node('galleryButton'):new Element();el.setAttribute('aria-controls',id);return el});
const document={documentElement:new Element(),body:{children:[node('scene'),node('viewer')]},getElementById:id=>{assert(nodes[id],'unknown id '+id);return nodes[id]},querySelector:node,createElement:tag=>new Element(tag),addEventListener:(key,f)=>{(listeners[key]??=[]).push(f)}};
const store=new Map();
const g={sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document,console,location:{protocol:'https:'},setTimeout(){},clearTimeout(){},innerWidth:390,innerHeight:820,devicePixelRatio:2,
Image:class extends Element{constructor(){super('img')}},ResizeObserver:class{observe(){}},Path2D:class{},addEventListener(){},matchMedia:()=>({matches:true}),
getComputedStyle:()=>({marginTop:'0',marginBottom:'0'})};
const history=[];
g.PinkusEventSink=e=>history.unshift(e);
g.performance=performance;
g.window=g;
vm.createContext(g);
for(const [,file] of html.matchAll(/<script defer src="([^"]+)"/g)){
 const source=read(file.split('?')[0]).replace(/mapsBrowserKey:\s*['"][\w-]*['"]/, "mapsBrowserKey: ''");
 new vm.Script(source);
 if(file!=='js/intro.js')vm.runInContext(source,g,{filename:file});
}
node('welcome').contains=()=>false
document.body.classList={remove(){}}
node('welcome').classList.add=()=>{}
document.removeEventListener=()=>{}
document.head=new Element()
Object.assign(g,{URL,URLSearchParams})
node('useSample').click();
async function test(){
 const pins=node('scene').children;
 const evaluate=code=>vm.runInContext(code,g);
 assert(!nodes.layers&&!nodes.mapsForm);
 assert.equal(evaluate('settings.radiusMetres'),3000);
 assert(!nodes.plus&&!nodes.minus)
 for(let i=0;i<9;i++)evaluate("scene.onwheel({preventDefault(){},deltaY:1,clientX:185,clientY:220})");
 assert.equal(evaluate('zoom'),.3);
 evaluate("scene.onwheel({preventDefault(){},deltaY:-1,clientX:185,clientY:220})");assert(evaluate('zoom')>.3);
 evaluate('reset()');
 const start=evaluate('zoom');
 evaluate("for(const [pointerId,clientX] of [[1,50],[2,250]])scene.onpointerdown({pointerId,clientX,clientY:300,target:canvas});scene.onpointermove({pointerId:2,clientX:150,clientY:300})");
 assert.equal(evaluate('zoom'),start/2);
 evaluate("scene.onpointerup({pointerId:1});scene.onpointercancel({pointerId:2});reset()");
 assert.equal(evaluate('pointers.size'),0);
 console.log('PASS: sample zoom floor, wheel, pinch and cancellation');
 pins[3].click();
 evaluate('x=-900;y=-850');
 node('home').click();
 assert.equal(evaluate('current'),3);
 assert.equal(Math.round(evaluate('x+homes[current][2]*zoom')),185);
 evaluate('x=120-homes[current][2]*zoom;y=110-homes[current][3]*zoom');
 const before=evaluate('x');
 node('home').click();
 assert.equal(evaluate('x'),before);
 node('mapTab').click();
 evaluate('x=1400;y=-700;zoom=1.75');
 node('recenter').click();
 assert.equal(Math.round(evaluate('x+homes[current][2]*zoom')),185);
 assert.equal(evaluate('zoom'),1.75);
 evaluate('reset()');
 assert.equal(pins.length,6);
 pins[1].click();assert.equal(node('tipName').textContent,'S V Kuteer');
 node('tip').click();node('cover').onload();assert.equal(node('cover').src,'assets/exterior.webp');
 node('more').click();assert(!node('extra').hidden);
 sections[1].click();assert(!node('travel').hidden);
 const btn=node('galleryButton'), viewer=node('viewer');
 viewer.requestFullscreen=async()=>{throw Error('denied')};
 btn.click();assert(!g.Gallery.active());
 const grid=node('thumbnails');
 assert(!grid.hidden&&grid.children.length===6);
 node('sectionBody').scrollTop=80;
 node('minimise').click();assert(!node('restore').hidden);
 node('restore').click();assert(node('sectionBody').scrollTop===80);
 await grid.children[4].onclick();assert(g.Gallery.active());
 assert.equal(node('position').textContent,'5 / 6');
 node('closePhoto').click();assert.equal(node('sectionBody').scrollTop,80);
 await grid.children[0].onclick();
 assert.equal(node('position').textContent,'1 / 6');
 node('prevPhoto').click();assert.equal(node('position').textContent,'6 / 6');
 const stage=node('stage');stage.onpointerdown({isPrimary:true,clientX:230,clientY:100,pointerId:1});
 stage.onpointerup({clientX:100,clientY:103,pointerId:1});
 assert.equal(node('position').textContent,'1 / 6');
 node('closePhoto').click();assert(viewer.hidden&&!grid.hidden&&!node('scene').inert);
 viewer.requestFullscreen=async()=>{document.fullscreenElement=viewer;listeners.fullscreenchange.forEach(fn=>fn())};
 await node('cover').onclick();document.fullscreenElement=null;listeners.fullscreenchange.forEach(fn=>fn());assert(viewer.hidden);
 for(let i=0;i<4;i++){pins[i].click();node('tip').click();node('heart').click()}
 assert(node('full').open);node('manage').click();assert.equal(node('items').children.length,3);
 node('chat').click();
 assert(decodeURIComponent(node('waOpen').href).includes('S V Kuteer'));
 node('waCancel').click();
 node('enquire').click();node('mobile').value='9999999999';node('agree').checked=true;
 node('minimise').click();node('restore').click();
 assert(!node('contact').hidden&&node('mobile').value==='9999999999'&&node('agree').checked);
 node('request').onsubmit({preventDefault(){}});
 assert(node('result').textContent.includes('3 new homes'));node('cancelContact').click();node('enquire').click();
 assert(node('phoneFields').hidden);node('editPhone').click();assert(!node('agree').checked);
 node('cancelContact').click();
 node('chat').click();node('waOpen').click();
 node('items').children[0].children[1].click();
 assert(!nodes.activityToggle);
 assert.equal(history[0].action,'Removed');assert.equal(history[1].action,'WhatsApp clicked');
 assert.equal(history[2].action,'Test enquiry submitted');assert.equal(history.filter(e=>e.action==='Shortlisted').length,3);
 assert(!JSON.stringify(history).includes('9999999999'));
 assert(!store.size);
 pins[1].click();node('tip').click();node('heart').click();
 assert.equal(node('output').textContent,'');
 console.log('PASS: camera stability, off-screen Home, reset, four event types, silent removal and no browser activity storage');
 g.Gallery.cover({photos:[]});assert(btn.disabled&&node('cover').hidden);
 g.Gallery.cover({photos:[{file:'missing.webp'},{file:'valid.jpg'}]});node('cover').onerror();assert.equal(node('cover').src,'assets/valid.jpg');
 
 evaluate('saved.clear();saved.add(0);saved.add(3)');
 pins[4].click();node('tip').click();node('more').click();
 node('detailEnquire').click();
 assert.equal(node('selection').textContent,'Nallurhalli Gardens');
 assert(node('property').hidden&&node('saved').hidden&&!node('contact').hidden);
 node('mobile').value='9999999998';node('agree').checked=true;
 node('request').onsubmit({preventDefault(){}});
 assert(node('result').textContent.includes('1 new home'));
 assert.equal(history[0].ids.join(','),'preview-5');
 node('cancelContact').click();assert(!node('property').hidden&&!node('extra').hidden&&node('saved').hidden);
 assert.equal(evaluate('saved.size'),2);
 node('list').click();node('enquire').click();
 assert.equal(node('selection').textContent,'Galaxy Orchid Park · Brookefield Court');
 node('cancelContact').click();assert(!node('saved').hidden);
 console.log('PASS: direct and shortlist requests isolated, back navigation and submission');
 // Recreate the reported stale WhatsApp draft across two different selections.
 evaluate('saved.clear();saved.add(0);saved.add(3)');
 node('list').click();
 const review=node('waReview'),open=node('waOpen'),copy=node('waCopy');
 const text=()=>new URL(open.href).searchParams.get('text');
 node('chat').click();
 assert(review.open && text().includes('Galaxy Orchid Park') && text().includes('Brookefield Court'));
 open.click();
 for(let i=0;i<2;i++)node('items').children[0].children[1].click();
 assert(node('actions').hidden);
 pins[4].click();node('tip').click();node('addHome').click();node('list').click();node('chat').click();
 const body=text();
 assert.equal(body,node('waText').value);
 assert(body.includes('Nallurhalli Gardens')&&!/Galaxy|Brookefield/.test(body));
 assert.equal(body.match(/Room rent/g).length,1);
 let copied;
 g.navigator={clipboard:{writeText:async value=>{copied=value}}};
 await copy.onclick();
 assert.equal(copied,body);assert.equal(text(),null);
 open.click();assert(!review.open);
 node('chat').click();assert.equal(text(),body);
 const count=history.length;
 node('waCancel').click();assert.equal(history.length,count);
 node('chat').click();let manual=false;
 node('waText').select=()=>manual=true;
 g.navigator={};await copy.onclick();assert(manual);assert.equal(text(),null);
 node('waCancel').click();
 node('chat').click();
 evaluate('saved.clear()');
 let blocked=false;open.onclick({preventDefault(){blocked=true}});
 assert(blocked&&!review.open);
 console.log('PASS: rebuilt WhatsApp draft, review, cancel, changed selection, clipboard and manual fallback');
 console.log('PASS: marker → property → gallery, fullscreen/fallback, swipe, close, tab persistence, shortlist, consent, missing photos');
}
test().catch(e=>{console.error(e);process.exitCode=1});
