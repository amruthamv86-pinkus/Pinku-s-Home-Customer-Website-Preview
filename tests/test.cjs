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
  getBoundingClientRect(){return {width:390,height:820,left:150,right:190,top:230,bottom:270}}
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
const g={sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document,console,location:{protocol:'https:'},setTimeout(){},clearTimeout(){},innerWidth:Number(process.argv[3]||390),innerHeight:820,devicePixelRatio:2,
Image:class extends Element{constructor(){super('img')}},ResizeObserver:class{observe(){}},Path2D:class{},addEventListener(){},matchMedia:()=>({matches:true}),
getComputedStyle:()=>({marginTop:'0',marginBottom:'0'})};
const history=[];
g.PinkusEventSink=e=>history.unshift(e);
g.performance=performance;
g.window=g;
const mode=process.argv[2]
const automatic=process.argv[4]==='auto'
let slow,tiles
node('welcome').contains=()=>false
document.body.classList={remove(){}}
node('welcome').classList.add=()=>{}
document.removeEventListener=()=>{}
document.head=new Element()
Object.assign(g,{URL,URLSearchParams})
g.setTimeout=(fn,ms)=>{if(ms===18000)slow=fn}
vm.createContext(g);
for(const [,file] of html.matchAll(/<script defer src="([^"]+)"/g)){
 const source=read(file.split('?')[0]).replace(/mapsBrowserKey:\s*['"][\w-]*['"]/, automatic?"mapsBrowserKey: '"+'A'.repeat(39)+"'":"mapsBrowserKey: ''");
 new vm.Script(source);
 if(file!=='js/intro.js')vm.runInContext(source,g,{filename:file});
}
if(!automatic){
 assert(!node('keyGate').hidden)
 assert.equal(document.head.children.length,0)
 node('key').value='A'.repeat(39)
 node('keyForm').onsubmit({preventDefault(){}})
}else{
 assert(node('demoChoice').hidden)
 assert.equal(node('retryMap').textContent,'Retry map')
}
assert(!node('keyGate').isConnected)
assert.equal(node('key').value,'')
assert.equal(document.head.children.length,1)
const url=new URL(document.head.children[0].src)
assert.equal(url.searchParams.get('key'),'A'.repeat(39))
let count=0
if(mode==='auth')g.gm_authFailure()
else if(mode==='offline')document.head.children[0].onerror()
else{
let raw;
g.innerWidth=Number(process.argv[3]||390)
g.innerHeight=g.innerWidth>900?900:820
g.requestAnimationFrame=f=>f()
g.google={maps:{ControlPosition:{},importLibrary:async()=>{
 if(mode==='libraries')throw Error('import')
 return {Map:class{
 constructor(el,opt){if(mode==='init')throw Error('init');g.raw=this;this.z=opt.zoom;this.center=opt.center;this.listeners={}}
 getZoom(){return this.z}
 addListener(n,f){this.listeners[n]=f}
 setZoom(z){this.z=z;this.listeners.zoom_changed()}
 setCenter(c){this.center=c}
 getBounds(){return {contains:()=>true}}
 panBy(){}
 },AdvancedMarkerElement:class{constructor(){if(mode==='marker')throw Error('marker');count++}},Circle:class{setOptions(){}}}
},LatLng:class{},OverlayView:class{setMap(){}getProjection(){return {fromLatLngToContainerPixel:()=>({x:165,y:210})}}static preventMapHitsAndGesturesFrom(){}},event:{addListenerOnce(m,e,f){if(e==='tilesloaded'){tiles=f;if(!mode.startsWith('late'))f();}else m.idle=f}}}}
g.pinkusMapSdkReady()
}
setImmediate(()=>{
const run=code=>vm.runInContext(code,g)
if(mode.startsWith('late')){
 slow();assert(!node('real').hidden && node('mapProblem').hidden && !node('tileRetry').hidden)
 assert.equal(count,6)
 assert(node('scene').hidden)
 if(mode==='late-auth')g.gm_authFailure()
 tiles()
 setImmediate(()=>{
 assert(node('tileRetry').hidden)
 assert.equal(node('mapProblem').hidden,mode!=='late-auth')
 assert.equal(node('mapMode').textContent,mode==='late-auth'?'Live map unavailable':'Google Maps · Demo homes')
 console.log('PASS',mode)
 })
 return
}
if(mode!=='ok'){
 assert.equal(node('mapProblem').hidden,false)
 assert.equal(node('scene').hidden,true)
 assert.match(node('mapReason').textContent, {marker:/property pins/,auth:automatic?/access is unavailable/:/authentication/,offline:/downloaded/,libraries:/libraries/,init:/created/}[mode])
 if(automatic){assert(node('demoChoice').hidden);console.log('PASS auto',mode);return}
 node('demoChoice').click();assert(!node('scene').hidden);assert(node('overview').hidden)
 console.log('PASS',mode);return
}
assert.equal(count,6)
assert(!node('overview').hidden)
assert.equal(g.raw.center.lng,77.5946)
const initial=g.innerWidth<570?10:11
assert.equal(g.raw.z,initial)
assert.match(node('locateHome').textContent,/Google Maps/)
run("livePins[2].click();raw.idle()")
assert.equal(g.raw.z,15);assert.equal(node('tip').hidden,false)
assert.equal(node('tipName').textContent,g.PINKUS_CATALOG[2].name)
g.raw.setZoom(16);assert.equal(node('real').dataset.labels,'on')
g.raw.setZoom(15);assert.equal(node('real').dataset.labels,'off')
node('overview').click();assert.equal(g.raw.z,initial);assert.equal(g.raw.center.lng,77.5946)
g.raw.setZoom(8)
assert.equal(g.raw.z,8)
node('locateHome').click();g.raw.idle();assert.equal(node('tip').hidden,false)
console.log('PASS',g.innerWidth,'city, six pins, first tap, labels, zoom, location')
})
