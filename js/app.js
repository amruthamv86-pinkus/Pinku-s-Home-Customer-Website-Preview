
const $=id=>document.getElementById(id),scene=$('scene'),canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d');
const card=document.querySelector('main'),heart=$('heart'),extra=$('extra'),more=$('more'),notice=document.querySelector('output');
const offers=window.PINKUS_CATALOG;
let pendingIndex=null;
const homes=offers.map(o=>[o.area,o.rent,o.x,o.y,o.name]);
const geo=offers.map(({lat,lng})=>({lat,lng}));
const settings=window.PINKUS_SETTINGS;
const saved=new Set(),money=n=>'₹'+n.toLocaleString('en-IN');
let current=0,view='home',zoom=1,x=0,y=0,googleMap=null,timeout,drag=null;
function marker(i){
 const b=document.createElement('button');b.className='pin';b.textContent='P';b.setAttribute('aria-label','View '+homes[i][0]+' sample home');
 b.setAttribute('aria-controls','tip');
 b.onclick=e=>{e.stopPropagation();if(googleMap&&googleMap.getZoom()<settings.tooltipMinZoom){show('mapTab');googleMap.reset(geo[i],settings.tooltipMinZoom);return}openTip(i,e.detail===0)};return b;
}
const pins=homes.map((_,i)=>{let b=marker(i);scene.append(b);return b}),livePins=[];
const tip=$('tip');
let idle;
function dismissTip(){
 clearTimeout(idle);tip.hidden=true;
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
 for(const group of [pins,livePins])group.forEach((b,i)=>{b.dataset.saved=saved.has(i);b.setAttribute('aria-pressed',i===current&&(view==='home'||!tip.hidden));b.setAttribute('aria-expanded',i===current&&!tip.hidden)});
 heart.setAttribute('aria-pressed',saved.has(current));heart.setAttribute('aria-label',saved.has(current)?'Remove from shortlist':'Shortlist this home');
 $('count').textContent='Shortlist'+(saved.size?' '+saved.size:'');
}
const propertyPanel=$('property'), bodyPanel=$('propertyBody'), sectionBody=$('sectionBody')
function fitPanel(){
 if(propertyPanel.hidden || card.hidden)return
 const height=bodyPanel.clientHeight
 const fixed=[ $('apartmentName'),propertyPanel.querySelector('.area'),propertyPanel.querySelector('.row') ]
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
$('locateHome').onclick=()=>{show('mapTab');reset();(googleMap?livePins:pins)[current].click()};
function details(open){if(open)switchSection('costs');extra.hidden=!open;more.setAttribute('aria-expanded',open);more.setAttribute('aria-label',open?'Hide room details':'Show room details')}
const restore=$('restore'), minimise=$('minimise');
const scrollers=[bodyPanel,sectionBody,$('request'),$('listBody')];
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
 bodyPanel.scrollTop=0;sectionBody.scrollTop=0;$('listBody').scrollTop=0;
 for(const id of ['home','mapTab','list'])$(id).setAttribute('aria-pressed',id===v);
 const [area,rent,,,apartmentName]=homes[current];
 $('mapAddress').textContent=area+', Bengaluru';
 $('apartmentName').textContent=apartmentName || area+' apartment';
 notice.textContent='';details(false);bodyPanel.scrollTop=0;
 document.querySelector('.area').lastChild.textContent=area+', Bengaluru';
 document.querySelector('.rent strong').textContent=money(rent);
 if(v==='home'){
   const o=offers[current];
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
     if(saved.size<settings.maximumShortlistedProperties)saved.add(pendingIndex);
     pendingIndex=null;
     show('list');
   };
   items.append(add);
 }
 if(!saved.size && pendingIndex===null){const p=document.createElement('p');p.textContent='Tap the heart on a home to save it here.';items.append(p)}
 for(const i of saved){
   const b=document.createElement('button'),d=document.createElement('button');
   b.textContent=offers[i].name+' · '+money(offers[i].rent)+' / room';
   b.onclick=()=>{current=i;show('home');reset()};
   d.textContent='×';
   d.setAttribute('aria-label','Remove '+offers[i].name);
   d.className='delete';
   d.onclick=()=>{saved.delete(i);show('list')};
   const row=document.createElement('div');
   row.append(b,d);
   items.append(row);
 }
 }
 repaint()
}
function notify(text){clearTimeout(timeout);notice.textContent=text;timeout=setTimeout(()=>notice.textContent='',2200)}
heart.onclick=()=>{
 pendingIndex=null;
 if(saved.has(current)){
   saved.delete(current);
   notify('Removed from shortlist');
 }else if(saved.size>=settings.maximumShortlistedProperties){
   $('full').showModal();
 }else{
   saved.add(current);
   notify('Added to shortlist');
   celebrate();
 }
 repaint();
};
more.onclick=()=>{details(extra.hidden);bodyPanel.scrollTop=0;fitPanel();reveal()};
$('home').onclick=()=>{show('home');reveal()};$('mapTab').onclick=()=>show('mapTab');$('list').onclick=()=>show('list');$('explore').onclick=()=>show('mapTab');
function anchor(){
 if(innerWidth>=720){
  const edge=Math.max(16,Math.min(30,innerWidth*.02));
  const right=card.hidden?0:card.getBoundingClientRect().right;
  return [Math.min(innerWidth-90, Math.max(right+edge+48,innerWidth*.64)),innerHeight*.46];
 }
 const top=card.hidden?innerHeight*.82:card.getBoundingClientRect().top;
 return [innerWidth*.49,Math.max(82,Math.min(top-35,(top+78)/2))]
}
function reset(){if(googleMap){googleMap.onceIdle(reveal);googleMap.reset(geo[current],Math.max(settings.tooltipMinZoom,googleMap.getZoom()));return}
 const [a,b]=anchor();zoom=Math.min(1,Math.max(.65,innerWidth/455));x=a-homes[current][2]*zoom;y=b-homes[current][3]*zoom;draw()}
function reveal(){if(view!=='home')return;const r=card.getBoundingClientRect(),p=googleMap?googleMap.project(geo[current]):{x:x+homes[current][2]*zoom,y:y+homes[current][3]*zoom};if(!p)return;
 if(p.y+30>=r.top&&p.x<r.right&&p.x+42>r.left&&p.y-45<r.bottom){const [a,b]=anchor();if(googleMap)googleMap.panBy(p.x-a,p.y-b);else{x+=a-p.x;y+=b-p.y;draw()}}}
function scale(f,a=innerWidth/2,b=innerHeight/2){if(!tip.hidden)show("mapTab");if(googleMap){googleMap.reset(geo[current],Math.max(10,Math.min(20,googleMap.getZoom()+(f>1?1:-1))));googleMap.onceIdle(reveal);return}
 const z=Math.max(.65,Math.min(3,zoom*f));x=a+(x-a)*z/zoom;y=b+(y-b)*z/zoom;zoom=z;draw();reveal()}
$('plus').onclick=()=>scale(1.25);$('minus').onclick=()=>scale(.8);
scene.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.85:1.18,e.clientX,e.clientY)};
scene.onpointerdown=e=>{if(e.target!==canvas||drag)return;scene.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y,e.pointerId,false]};
scene.onpointermove=e=>{if(!drag||e.pointerId!==drag[4])return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.hypot(dx,dy)>5){drag[5]=true;if(!tip.hidden)show("mapTab")}if(drag[5]){x=Math.min(innerWidth+200,Math.max(-200,drag[2]+dx));y=Math.min(innerHeight+200,Math.max(-200,drag[3]+dy));draw()}};
scene.onpointerup=e=>{if(drag&&drag[4]===e.pointerId){if(!drag[5])show('mapTab');drag=null}};scene.onpointercancel=()=>drag=null;
$('layers').onclick=()=>{if(!tip.hidden)show('mapTab');$('options').showModal()};$('close').onclick=()=>$('options').close();
if(location.protocol==='file:'){$('key').hidden=$('load').hidden=true}
$('mapsForm').onsubmit=async e=>{
 e.preventDefault();const key=$('key').value.trim();if(!key)return;$('key').value='';$('load').disabled=true;$('status').textContent='Loading…';
 let failed=false;
 function fail(){failed=true;googleMap=null;$('real').hidden=true;scene.hidden=false;$('status').textContent='Could not load Google Maps. Check the key and reload to retry.';reset();if(!$('options').open)$('options').showModal()}
 try{$('real').hidden=false;const m=await PinkusMapProvider.create($('real'),{key,center:geo[current],zoom:settings.initialMapZoom,onAuthFailure:fail});if(failed)return;googleMap=m;
 homes.forEach((h,i)=>{const pin=marker(i);livePins.push(pin);m.createMarker(geo[i],pin,h[0]+' sample')});m.onBackgroundClick(()=>show('mapTab'));m.onDragStart(()=>{if(!tip.hidden)show('mapTab')});m.onZoom(()=>{if(!tip.hidden)show('mapTab')});m.onIdle(placeTip);m.onceIdle(reveal);scene.hidden=true;$('options').close();$('layers').hidden=true;$('plus').hidden=$('minus').hidden=true;repaint();reveal()}catch{fail()}
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!Gallery.active()&&!document.querySelector('dialog[open]')){if(!restore.hidden)restore.onclick();else if(!$('contact').hidden)$('cancelContact').click();else if(!extra.hidden)details(false);else show('mapTab')}});
window.addEventListener('resize',()=>{if(Gallery.active())return;if(!tip.hidden)show('mapTab');if(!googleMap)draw();reveal()});show('mapTab');reset();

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
