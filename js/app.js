
const $=id=>document.getElementById(id),scene=$('scene'),canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d');
const card=document.querySelector('main'),heart=$('heart'),extra=$('extra'),more=$('more'),notice=document.querySelector('output');
const offers=window.PINKUS_CATALOG;
let pendingIndex=null;
const homes=offers.map(o=>[o.area,o.rent,o.x,o.y,o.name]);
const geo=offers.map(({lat,lng})=>({lat,lng}));
const settings=window.PINKUS_SETTINGS;
const saved=new Set(),money=n=>'₹'+n.toLocaleString('en-IN');
let selected=false;
let current=0,view='home',zoom=1,x=0,y=0,googleMap=null,timeout,drag=null;
// Keep the geographic scale fixed. Only the top map controls animate.
const glide=(()=>{
 const root=document.documentElement;
 const tools=document.querySelector('.tools'), target=$('recenter');
 const duration=1350;
 let state=null, running=[];
 function anchorPoint(el){
   const r=el.getBoundingClientRect();
   return {x:r.left,y:r.bottom};
 }
 function stop(){
   running.forEach(a=>a.cancel());running=[];state=null;
 }
 function release(){
   stop();
   root.style?.removeProperty('--base-sheet');
   root.style?.removeProperty('--base-drawer');
 }
 function arm(){
   if(!tools.animate||!root.style||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
   release();
   state={target:anchorPoint(target),until:performance.now()+2500};
   root.style.setProperty('--base-sheet',innerHeight*.54+'px');
   root.style.setProperty('--base-drawer',innerHeight*.61+'px');
 }
 function move(){
   if(!state||Gallery.active())return;
   if(state.w===innerWidth && state.h===innerHeight && state.exitVisible===!$('mapScreen').hidden)return;
   state.w=innerWidth;state.h=innerHeight;state.exitVisible=!$('mapScreen').hidden;
   if(performance.now()>state.until){stop();return}
   const old=state;
   const offset=el=>{
     const transform=getComputedStyle(el).transform;
     if(!transform||transform==='none'||typeof DOMMatrixReadOnly==='undefined')return {x:0,y:0};
     const m=new DOMMatrixReadOnly(transform);
     return {x:m.m41,y:m.m42};
   };
   const t=offset(tools);
   running.forEach(a=>a.cancel());running=[];
   const aim=anchorPoint(target);
   function slide(el,prev,end,delta){
     const dx=prev.x-end.x+delta.x;
     const dy=prev.y-end.y+delta.y;
     if(Math.abs(dx)+Math.abs(dy)<.5)return;
     running.push(el.animate([{transform:'translate3d('+dx+'px,'+dy+'px,0)'},{transform:'translate3d(0,0,0)'}],
       {duration,easing:'cubic-bezier(.24,.05,.18,1)'}));
   }
   slide(tools,old.target,aim,t);
   state={...old,target:aim};
 }
 document.addEventListener('fullscreenchange',()=>{
   if(document.fullscreenElement===root && state){
     state.until=performance.now()+650;
     move();
     $('mapScreen').animate([{opacity:0},{opacity:1}],{duration:850,easing:'ease-out'});
   }else if(!document.fullscreenElement)release();
 });
 window.addEventListener('resize',move);
 window.addEventListener('orientationchange',release);
 return {arm,release};
})();
let requestingFullscreen=false;
async function enterFullscreen(event){
 const root=document.documentElement;
 if(!event?.isTrusted || document.fullscreenElement || requestingFullscreen ||
    document.fullscreenEnabled===false || !root.requestFullscreen)return;
 requestingFullscreen=true;
 try{glide.arm()}catch{}
 try{await root.requestFullscreen({navigationUI:'hide'})}
 catch{glide.release()}
 finally{requestingFullscreen=false}
}
function marker(i){
 const b=document.createElement('button');b.className='pin';b.textContent='P';b.setAttribute('aria-label','View '+homes[i][0]+' sample home');
 b.setAttribute('aria-controls','tip');
 b.dataset.name=offers[i].name;
 b.onclick=e=>{
   e.stopPropagation();enterFullscreen(e);selectPin(i);
   Activity.record("Property selected",[offers[i]]);
   focusProperty(i,e.detail===0);
 };
 return b;
}
let pendingTip=null, cityView=true;
function focusProperty(i,keyboard=false,center=false){
 const m=googleMap;
 if(!m){if(center)reset();openTip(i,keyboard);return}
 const zoom=Math.max(m.getZoom(),settings.tooltipMinZoom);
 if(!center && zoom===m.getZoom()){openTip(i,keyboard);return}
 show('mapTab');
 const request=pendingTip={i,keyboard};
 cityView=false;
 m.onceIdle(()=>{
   if(pendingTip===request && googleMap===m && current===i)openTip(i,keyboard);
 });
 m.reset(geo[i],zoom);
 // A reset to an unchanged camera may produce no idle event.
 if(center && m.getZoom()===zoom && pendingTip===request && m.contains(geo[i])){
   const point=m.project(geo[i]);
   if(point && Math.abs(point.x-innerWidth/2)<2 && Math.abs(point.y-innerHeight/2)<2){
     requestAnimationFrame(()=>{if(pendingTip===request && googleMap===m)openTip(i,keyboard)});
   }
 }
}
const pins=homes.map((_,i)=>{let b=marker(i);scene.append(b);return b}),livePins=[];
const tip=$('tip');
let idle;
function dismissTip(){
 pendingTip=null;clearTimeout(idle);tip.hidden=true;
}
let shade=null, shadeFrame=0;
function paintShade(){
 if(googleMap){
   googleMap.radius(shade,settings.radiusMetres,shade.opacity);
   return;
 }
 const el=$('radiusShade'), r=settings.radiusMetres*zoom/(111320*.000073);
 el.hidden=false;
 el.style.width=el.style.height=2*r+'px';
 el.style.transform='translate3d('+(x+shade.x*zoom-r)+'px,'+(y+shade.y*zoom-r)+'px,0)';
 el.style.opacity=shade.opacity;
}
function selectPin(i){
 cityView=false;
 if(selected && current===i)return;
 current=i; selected=true;
 const target={...geo[i],x:homes[i][2],y:homes[i][3],opacity:1};
 const from=shade||{...target,opacity:0};
 const duration=shade?1550:750;
 if(shadeFrame)cancelAnimationFrame(shadeFrame);
 const start=performance.now();
 function step(now){
   const t=Math.min(1,Math.max(0,(now-start)/duration));
   const ease=t*t*(3-2*t);
   shade={};
   for(const k of ['lat','lng','x','y','opacity'])shade[k]=from[k]+(target[k]-from[k])*ease;
   if(t===1)shade=target;
   paintShade();
   shadeFrame=t<1?requestAnimationFrame(step):0;
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){shadeFrame=0;shade=target;paintShade()}
 else step(start);
}
function openTip(i,keyboard=false){
 current=i;show('mapTab');
 Gallery.cover(offers[i]);
 const [area,rent,,,name]=homes[i];
 $('tipName').textContent=name || area+' apartment';
 $('tipRent').textContent=money(rent);
 $('tipDeposit').textContent=money(offers[i].deposit);
 tip.setAttribute('aria-label','View '+$('tipName').textContent+' in '+area+'. Monthly rent per room '+money(rent)+', deposit '+money(offers[i].deposit));
 tip.hidden=false;repaint();placeTip();
 if(keyboard)tip.focus({preventScroll:true});
 idle=setTimeout(()=>{if(!tip.matches(":focus-visible"))show("mapTab")},settings.tooltipIdleTimeoutSeconds*1000);
}
function placeTip(){
 if(tip.hidden)return;
 const group=googleMap?livePins:pins;
 const r=group[current].getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 const cx=(r.left+r.right)/2,nav=document.querySelector('nav').getBoundingClientRect();
 const obstacles=[document.querySelector('.tools'),...group.filter((_,i)=>i!==current)].map(el=>el.getBoundingClientRect());
 const clamp=(v,l,u)=>Math.min(Math.max(v,l),u);
 const choices=[];
 for(const below of [false,true]){
  const y=below?r.bottom+17:r.top-h-17;
  if(y<5||y+h>innerHeight-8)continue;
  for(const offset of [w/2,32,w-32]){
   const x=clamp(cx-offset,8,innerWidth-w-8);
   const area=b=>Math.max(0,Math.min(x+w,b.right)-Math.max(x,b.left))*Math.max(0,Math.min(y+h,b.bottom)-Math.max(y,b.top));
   const score=area(nav)*100+obstacles.reduce((sum,b,i)=>sum+area(b)*(i<2?20:1),0)+Math.abs(cx-x-w/2)+(below?2:0);
   choices.push({x,y,score,below});
  }
 }
 const best=choices.sort((a,b)=>a.score-b.score)[0];
 if(!best){show('mapTab');return}
 tip.style.left=best.x+'px';tip.style.top=best.y+'px';
 tip.style.setProperty('--pointer',clamp(cx-best.x,16,w-28)+'px');
 tip.classList.toggle('below',best.below);
}
tip.onclick=e=>{e.stopPropagation();show('home');reveal();if(e.detail===0)heart.focus({preventScroll:true})};
function repaint(){
 for(const group of [pins,livePins])group.forEach((b,i)=>{b.dataset.saved=saved.has(i);b.setAttribute('aria-pressed',i===current&&selected);b.setAttribute('aria-expanded',i===current&&!tip.hidden)});
 heart.setAttribute('aria-pressed',saved.has(current));heart.setAttribute('aria-label',saved.has(current)?'Remove from shortlist':'Shortlist this home');
 const added=saved.has(current);
 $('addHome').textContent=added?'Added':'Add';
 $('addHome').setAttribute('aria-pressed',added);
 $('addHome').setAttribute('aria-label',added?'Remove from shortlist':'Add to shortlist');
 $('count').textContent='Shortlist'+(saved.size?' '+saved.size:'');
}
const propertyPanel=$('property'), bodyPanel=$('propertyBody'), sectionBody=$('sectionBody')
function fitPanel(){
 if(propertyPanel.hidden || card.hidden)return
 const height=bodyPanel.clientHeight
 const fixed=[ $('titleRow'),propertyPanel.querySelector('.area'),propertyPanel.querySelector('.row') ]
 if(!extra.hidden)fixed.push($('sections'))
 const needed=fixed.reduce((sum,node)=>{
   const css=getComputedStyle(node)
   return sum+node.offsetHeight+parseFloat(css.marginTop)+parseFloat(css.marginBottom)
 },0)
 propertyPanel.classList.toggle('compact',height<needed+(extra.hidden?0:78))
}
new ResizeObserver(fitPanel).observe(propertyPanel)
const sectionButtons=[...$('sections').querySelectorAll('button[aria-controls]')];
function switchSection(id){
 if(id==='thumbnails') Gallery.thumbnails();
 sectionBody.scrollTop=0;
 for(const button of sectionButtons){
  const panel=button.getAttribute('aria-controls');
  $(panel).hidden=panel!==id;
  button.setAttribute('aria-pressed',String(panel===id));
 }
}
for(const button of sectionButtons)button.onclick=()=>switchSection(button.getAttribute('aria-controls'));
$('locateHome').onclick=e=>focusProperty(current,e.detail===0,true);
function details(open){if(open)switchSection('costs');extra.hidden=!open;more.setAttribute('aria-expanded',open);more.setAttribute('aria-label',open?'Hide room details':'Show room details')}
const restore=$('restore'), minimise=$('minimise');
const scrollers=[bodyPanel,sectionBody,$('request'),$('items')];
let scrollOffsets=[];
minimise.onclick=()=>{
 scrollOffsets=scrollers.map(el=>el.scrollTop);
 card.hidden=true;
 restore.hidden=false;
 restore.focus({preventScroll:true});
};
restore.onclick=()=>{
 restore.hidden=true;
 card.hidden=false;
 fitPanel();
 scrollers.forEach((el,i)=>el.scrollTop=scrollOffsets[i]);
 reveal();
 minimise.focus({preventScroll:true});
};
function show(v){
 restore.hidden=true;
 $('contact').hidden=true;
 heart.hidden=v!=='home';
 dismissTip();
 view=v;card.hidden=v==='mapTab';$('saved').hidden=v!=='list';$('property').hidden=v!=='home';
 document.querySelector('article').dataset.list=String(v==='list');
 $('total').textContent=saved.size+' / '+settings.maximumShortlistedProperties;
 bodyPanel.scrollTop=0;sectionBody.scrollTop=0;$('items').scrollTop=0;
 for(const id of ['home','mapTab','list'])$(id).setAttribute('aria-pressed',id===v);
 const [area,rent,,,apartmentName]=homes[current];
 $('mapAddress').textContent=area+', Bengaluru';
 $('apartmentName').textContent=apartmentName || area+' apartment';
 notice.textContent='';details(false);bodyPanel.scrollTop=0;
 document.querySelector('.area').lastChild.textContent=area+', Bengaluru';
 document.querySelector('.rent strong').textContent=money(rent);
 if(v==='home'){
   const o=offers[current];
   Enquiry.detail(o);
   Gallery.cover(o);
   const rows=[['Private room',o.bhk+' BHK'],['Deposit per room',money(o.deposit)],['Brokerage',money(o.brokerage)]];
   if(o.available!=null && o.booked!=null)rows.push(['Rooms',o.available+' available · '+o.booked+' booked']);
   $('figures').replaceChildren();
   for(const [k,value] of rows){
     const dt=document.createElement('dt'),dd=document.createElement('dd');
     dt.textContent=k; dd.textContent=value; $('figures').append(dt,dd);
   }
   $('terms').textContent=(o.brokerage>0 && o.brokerageNote?'('+o.brokerageNote+') ':'')+'Illustrative listing · Maintenance may vary. Total rent ('+money(o.total)+').';
   $('travel').textContent=o.distances?.length?o.distances.join(' · '):'Distances have not been verified yet.';
 }
 if(v==='list'){
 Enquiry.render([...saved].map(i=>offers[i]));

 const items=$('items');items.replaceChildren();
 if(pendingIndex!==null && saved.size<settings.maximumShortlistedProperties){
   const add=document.createElement('button');
   add.textContent='+ Add '+offers[pendingIndex].name;
   add.onclick=()=>{
     if(saved.size<settings.maximumShortlistedProperties)changeSaved(pendingIndex,true);
     pendingIndex=null;
     show('list');
   };
   items.append(add);
 }
 if(!saved.size && pendingIndex===null){const p=document.createElement('p');p.textContent='Tap the heart on a home to save it here.';items.append(p)}
 for(const i of saved){
   const b=document.createElement('button'),d=document.createElement('button');
   const home=offers[i],label=document.createElement('strong'),address=document.createElement('span');
   b.className='savedHome';
   label.textContent=home.name+' · '+money(home.rent)+' / room';
   address.className='address';
   address.textContent=[home.addressLine1||home.area,home.addressLine2||'Bengaluru, Karnataka'].join('\n');
   b.append(label,address);
   b.onclick=()=>{selectPin(i);show('home');reveal()};
   d.textContent='×';
   d.setAttribute('aria-label','Remove '+offers[i].name);
   d.className='delete';
   d.onclick=()=>{changeSaved(i,false);show('list')};
   const row=document.createElement('div');
   row.append(b,d);
   items.append(row);
 }
 }
 repaint()
}
function notify(text){clearTimeout(timeout);notice.textContent=text;timeout=setTimeout(()=>notice.textContent='',2200)}
function changeSaved(i,add){
 if(saved.has(i)===add)return;
 if(add)saved.add(i);else saved.delete(i);
 Activity.record(add?'Shortlisted':'Removed',[offers[i]]);
 clearTimeout(timeout);
 notice.textContent='';
}
$('addHome').onclick=heart.onclick=()=>{
 pendingIndex=null;
 if(saved.has(current)){
   changeSaved(current,false);
 }else if(saved.size>=settings.maximumShortlistedProperties){
   $('full').showModal();
 }else{
   changeSaved(current,true);
   notify('Added to shortlist');
   celebrate();
 }
 repaint();
};
more.onclick=()=>{details(extra.hidden);bodyPanel.scrollTop=0;fitPanel();reveal()};
for(const id of ['home','mapTab','list']){
 $(id).onclick=e=>{
   enterFullscreen(e);
   selectPin(current);
   show(id);
   reveal(false,true);
   Activity.record({home:'Home opened',mapTab:'Map opened',list:'Shortlist opened'}[id],id==='home'?[offers[current]]:[]);
 };
}
$('explore').onclick=()=>show('mapTab');
// Pick a target in the unobstructed area. A selected marker is anchored near its lower left.
function anchor(){
 const dock=card.hidden?null:card.getBoundingClientRect();
 const navTop=innerWidth<720?document.querySelector('nav').getBoundingClientRect().top:innerHeight-108;
 if(dock && innerWidth>=720)return [(dock.right+innerWidth)/2,innerHeight*.5+16];
 const bottom=dock?dock.top:navTop;
 return [innerWidth*.5-10,Math.max(52,bottom*.5+17)];
}
function reset(){
 if(googleMap){
   googleMap.onceIdle(()=>reveal(true));
   googleMap.reset(geo[current],Math.max(settings.tooltipMinZoom,googleMap.getZoom()));
   return;
 }
 const [a,b]=anchor();
 zoom=Math.min(1,Math.max(.65,innerWidth/455));
 x=a-homes[current][2]*zoom;
 y=b-homes[current][3]*zoom;
 draw();
}
function reveal(force=false,navigation=false){
 if(!force && !navigation && (view!=='home'||card.hidden))return;
 const p=googleMap?googleMap.project(geo[current]):{x:x+homes[current][2]*zoom,y:y+homes[current][3]*zoom};
 if(!p){if(googleMap)googleMap.onceIdle(()=>reveal(force,navigation));return}
 if(googleMap&&!googleMap.contains(geo[current])){
   if(googleMap){
     googleMap.onceIdle(()=>reveal(true));
     googleMap.panTo(geo[current]);
   }
   return;
 }
 const intersects=el=>{
   const r=el.getBoundingClientRect();
   return p.x+49>r.left && p.x-12<r.right && p.y+12>r.top && p.y-50<r.bottom;
 };
 const covered=(!card.hidden&&intersects(card))||intersects(document.querySelector('nav'))||intersects(document.querySelector('.tools'));
 if(!force&&!covered&&p.x>=12&&p.x<=innerWidth-49&&p.y>=50&&p.y<=innerHeight-12)return;
 const [a,b]=anchor();
 if(googleMap)googleMap.panBy(p.x-a,p.y-b);
 else{x+=a-p.x;y+=b-p.y;draw()}
}
$('recenter').onclick=()=>{
 dismissTip();selectPin(current);repaint();reveal(true);
};
// Keep the Whitefield preview pins within reach on narrow portrait screens.
function cityZoom(){
 return Math.min(settings.initialMapZoom,innerWidth<570?10:11);
}
$('overview').onclick=()=>{
 if(!googleMap)return;
 show('mapTab');
 cityView=true;
 googleMap.reset(settings.overviewCenter,cityZoom());
};
function syncZoom(){
 const z=googleMap?googleMap.getZoom():zoom;
 $('real').dataset.labels=googleMap&&z>=settings.markerLabelMinZoom?'on':'off';
}
function scale(f,a=innerWidth/2,b=innerHeight/2,dx=0,dy=0){
 pendingTip=null;
 if(!tip.hidden)show('mapTab');
 if(googleMap){
   if(selected&&!cityView)googleMap.onceIdle(()=>{if(!cityView)reveal(true)});
   googleMap.zoomTo(Math.max(8,googleMap.getZoom()+(f>1?1:-1)));
   return;
 }
 const z=Math.max(.30,Math.min(3,zoom*f));
 x=a+(x-a)*z/zoom+dx;y=b+(y-b)*z/zoom+dy;zoom=z;draw();syncZoom();
}
scene.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.85:1.18,e.clientX,e.clientY)};
const pointers=new Map();
function pair(){
 const [a,b]=pointers.values();
 return [(a.x+b.x)/2,(a.y+b.y)/2,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))];
}
scene.onpointerdown=e=>{
 if(e.target!==canvas||pointers.size>=2)return;
 scene.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 drag=pointers.size===2;
};
scene.onpointermove=e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(!drag&&Math.hypot(dx,dy)<4)return;
 const prev=pointers.size===2?pair():null;
 drag=true;p.x=e.clientX;p.y=e.clientY;
 if(prev){const next=pair();scale(next[2]/prev[2],prev[0],prev[1],next[0]-prev[0],next[1]-prev[1]);return}
 if(!tip.hidden)show('mapTab');
 x=Math.min(innerWidth+200,Math.max(-200,x+dx));y=Math.min(innerHeight+200,Math.max(-200,y+dy));draw();
};
scene.onpointerup=scene.onpointercancel=scene.onlostpointercapture=e=>{
 if(!pointers.delete(e.pointerId))return;
 if(!pointers.size){if(!drag&&e.type==='pointerup')show('mapTab');drag=null}
};
function mode(id,label){
 $('overview').hidden=id!=='google';
 $('locateHome').textContent=id==='google'?'View on Google Maps ↗':'View on sample map ↗';
 document.documentElement.setAttribute('data-provider',id);
 $('mapMode').textContent=label;
}
function sample(){
 $('mapProblem').hidden=true;
 $('real').hidden=true;scene.hidden=false;googleMap=null;
 mode('sample','Sample map · Demo homes');reset();syncZoom();Activity.map('Sample map ready');
}
function blocked(reason){
 scene.hidden=true;$('real').hidden=true;googleMap=null;
 mode('blocked','Live map unavailable');
 $('mapReason').textContent=reason;$('mapProblem').hidden=false;
 Activity.map('Google map failed');
}
$('demoChoice').onclick=sample;
$('tileRetry').onclick=$('retryMap').onclick=()=>location.reload();
const mapErrors={
 auth:settings.mapsBrowserKey?'Google Maps access is unavailable. Please contact Pinku’s Home.':'Google Maps reported an authentication failure. Check the allowed website, Maps JavaScript API access and billing.',
 'sdk-network':'The Google Maps script could not be downloaded. Check your connection and browser filters.',
 'sdk-timeout':'The Google Maps script did not respond within 30 seconds. Reload to retry.',
 libraries:'The Google Maps libraries could not be loaded. Reload to retry.',
 initialization:'The map could not be created. Reload to retry.',
 layout:'The map has no visible space. Restore the browser window and reload.',
 markers:'The map loaded, but the property pins could not be created. Report this map error.',
 controls:'The map loaded, but its controls could not start. Report this map error.',
 sdk:'The Google Maps loader could not start. Reload to retry.'
};
async function connectMap(key){
 let failed=false, stage='sdk', timer;
 function fail(code){
   if(failed)return;
   failed=true;
   clearTimeout(timer);
   $('tileRetry').hidden=true;
   dismissTip();
   blocked(mapErrors[code]||mapErrors.sdk);
 }
 try{
   $('real').hidden=false;
   const host=$('googleCanvas');
   const visible=()=>host.getBoundingClientRect().width>0 && host.getBoundingClientRect().height>0;
   if(!visible()){
     await new Promise(resolve=>requestAnimationFrame(resolve));
     if(!visible())return fail('layout');
   }
   const m=await PinkusMapProvider.create(host,{
     key,center:settings.overviewCenter,zoom:cityZoom(),
     stage:name=>{
       stage=name;
       if(name==='libraries')timer=setTimeout(()=>fail('libraries'),30000);
     },
     onAuthFailure:()=>fail('auth')
   });
   clearTimeout(timer);
   if(failed)return;
   stage='markers';
   googleMap=m;
   homes.forEach((h,i)=>{
     const pin=marker(i);
     livePins.push(pin);
     m.createMarker(geo[i],pin,h[0]+' sample');
   });
   stage='controls';
   m.onBackgroundClick(()=>show('mapTab'));
   m.onDragStart(()=>{pendingTip=null;if(!tip.hidden)show('mapTab')});
   m.onZoom(()=>{syncZoom();if(!tip.hidden)show('mapTab')});
   m.onIdle(placeTip);
   if(selected)paintShade();
   scene.hidden=true;
   repaint();
   mode('google','Loading Google Maps…');
   syncZoom();reveal();
   // Tiles can finish after controls become usable. Never discard a running map on a timer.
   timer=setTimeout(()=>{
     if(failed || googleMap!==m)return;
     $('mapMode').textContent='Map tiles pending';
     $('tileRetry').hidden=false;
   },18000);
   m.tilesReady.then(()=>{
     if(failed || googleMap!==m)return;
     clearTimeout(timer);
     $('tileRetry').hidden=true;
     mode('google','Google Maps · Demo homes');
     Activity.map('Google map ready');
   });
 }catch(error){
   fail(['sdk-network','sdk-timeout'].includes(error?.message)?error.message:stage);
 }
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!Gallery.active()&&!document.querySelector('dialog[open]')){if(!restore.hidden)restore.onclick();else if(!$('contact').hidden)$('cancelContact').click();else if(!extra.hidden)details(false);else show('mapTab')}});
window.addEventListener('resize',()=>{if(Gallery.active())return;if(!googleMap)draw();if(!tip.hidden)placeTip();else reveal()});show('mapTab');reset();
const browserKey=(settings.mapsBrowserKey||'').trim();
const keyInput=$('key');
if(location.protocol==='file:')$('keyNote').textContent='For a website-restricted key, open this page on your authorised website or localhost. The sample map works offline.';
let started=false;
function startPreview(key){
 if(started)return;
 started=true;
 keyInput.value='';
 $('keyGate').remove();
 document.body.classList.remove('entering');
 scene.hidden=!!key;
 playCurtain();
 if(key)connectMap(key);
 else sample();
}
if(browserKey){
 $('demoChoice').hidden=true;
 $('retryMap').textContent='Retry map';
 startPreview(browserKey);
}else{
 $('keyGate').hidden=false;
 keyInput.oninput=()=>keyInput.setCustomValidity('');
$('keyForm').onsubmit=e=>{
 e.preventDefault();
 const value=keyInput.value.trim();
 if(!/^[A-Za-z0-9_-]{25,100}$/.test(value)){
   keyInput.setCustomValidity('Check the Google Maps browser key and try again.');
   keyInput.reportValidity();return;
 }
 startPreview(value);
};
$('useSample').onclick=()=>startPreview('');
}
$('manage').onclick=()=>{pendingIndex=current;$('full').close();show('list')};
$('keep').onclick=()=>$('full').close();
function celebrate(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const box=heart.getBoundingClientRect();
 for(let i=0;i<4;i++){
   const icon=document.createElement('span');
   icon.className='floatHeart';icon.textContent='♥';icon.setAttribute('aria-hidden','true');
   Object.assign(icon.style,{left:box.left+'px',top:box.top+'px'});
   document.body.append(icon);
   const anim=icon.animate([{transform:'translate(10px,0)'},{transform:'translate('+(i*21-35)+'px,-80px)',opacity:0}],{duration:900,delay:i*55});
   anim.onfinish=()=>icon.remove();
 }
}
