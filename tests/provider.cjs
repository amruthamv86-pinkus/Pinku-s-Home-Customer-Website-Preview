'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname,'../site/js/provider.js'),'utf8');

function harness() {
  const stats={scripts:0, map:0, imported:[], marker:0, fit:0, pan:0, protected:0, removed:0};
  const pane={append:el=>{el.mounted=true;}};
  class Element { matches(){return false;} }
  class LatLng { constructor(lat,lng){this.lat=lat;this.lng=lng;} }
  class GoogleMap {
    constructor(container,options){stats.map++;this.options=options;this.zoom=options.zoom;this.handlers={};stats.rawMap=this;}
    addListener(name,handler){(this.handlers[name]??=[]).push(handler);return {remove:()=>{this.handlers[name]=this.handlers[name].filter(h=>h!==handler);}};}
    fire(name,event){[...(this.handlers[name]||[])].forEach(h=>h(event));}
    getZoom(){return this.zoom;}
    getBounds(){return {contains:p=>p.lat===12.97};}
    panBy(){stats.pan++;}
    panTo(){stats.pan++;}
    fitBounds(){stats.fit++;}
    setCenter(p){this.center=p;}
    setZoom(z){this.zoom=z;}
  }
  class Marker {
    constructor(options){stats.marker++; stats.lastMarker=this; this.options=options;}
  }
  class Overlay {
    static preventMapHitsAndGesturesFrom(){stats.protected++;}
    getProjection(){return {fromLatLngToContainerPixel:()=>({x:100,y:200}),fromLatLngToDivPixel:()=>({x:110,y:210})};}
    getPanes(){return {floatPane:pane};}
    setMap(map){if(map){this.onAdd();this.draw();}else{this.onRemove();}}
  }
  const maps={LatLng,OverlayView:Overlay,ControlPosition:{LEFT_CENTER:7},event:{addListenerOnce(map,name,fn){let sub; sub=map.addListener(name,()=>{sub.remove();fn();});return sub;}},
    importLibrary:async name=>{stats.imported.push(name);return name==='maps'?{Map:GoogleMap,Circle:class {
      constructor(options){stats.rings=(stats.rings||0)+1; stats.ring=options}
      setOptions(opts){Object.assign(stats.ring,opts)}
      setCenter(c){stats.ring.center=c}
      setRadius(r){stats.ring.radius=r}
    }}:{AdvancedMarkerElement:Marker};}};
  const window={google:{maps}};
  const document={createElement(){return {};},head:{append(script){stats.scripts++;stats.url=script.src; const callback=new URL(script.src).searchParams.get('callback');queueMicrotask(()=>window[callback]());}}};
  const context={window,document,URL,URLSearchParams,Element,setTimeout,clearTimeout};
  vm.runInNewContext(source,context);
  return {provider:window.PinkusMapProvider,window,stats};
}

(async()=>{
  const {provider,stats}=harness();
  const center={lat:12.97,lng:77.59};
  const opts={key:'fake-test-key',center,zoom:11};
  const [a,b]=await Promise.all([provider.create({},opts),provider.create({},opts)]);
  assert.equal(a,b);
  assert.equal(stats.rawMap.options.mapTypeControl,false);
  assert.equal(stats.rawMap.options.minZoom,8);assert.equal(stats.rawMap.options.gestureHandling,"greedy");
  stats.rawMap.fire("tilesloaded");assert.equal(await a.tilesReady,true);
  a.radius(center,3000);a.radius({lat:13,lng:77},3000);
  assert.equal(stats.rings,1);assert.equal(stats.ring.center.lat,13);
  assert.equal(stats.ring.radius,3000);assert.equal(stats.ring.clickable,false);
  assert.equal(stats.scripts,1);
  assert.equal(stats.map,1);
  assert.deepEqual(stats.imported,['maps','marker']);
  assert.equal(new URL(stats.url).searchParams.get('key'),'fake-test-key');
  assert.equal(a.getZoom(),11);
  assert.equal(a.contains(center),true);
  assert.equal(a.contains({lat:12,lng:77}),false);
  assert.equal(a.project(center).y,200);
  a.fitBounds({south:12,north:13,west:77,east:78},20);
  a.panBy(0,20);a.panTo(center);a.reset(center,17);
  assert.equal(stats.fit,1);assert.equal(stats.pan,2);assert.equal(a.getZoom(),17);
  const marker=a.createMarker({...center,name:'demo',privateField:'not sent'}, {}, 'Demo home');
  assert.equal(stats.marker,1);
  assert.equal(stats.lastMarker.options.position.privateField,undefined);
  marker.setLayer(100);assert.equal(stats.lastMarker.zIndex,100);
  marker.remove();assert.equal(stats.lastMarker.map,null);
  let drew=false;
  const el={remove(){stats.removed++;}};
  const overlay=a.attachOverlay(center,el,({div,screen})=>{drew=true;assert.equal(div.x,110);assert.equal(screen.y,200);});
  assert.equal(el.mounted,true);assert.equal(drew,true);overlay.remove();assert.equal(stats.removed,1);
  let idle=0, clicks=0, zoom=0, drag=0;
  a.onceIdle(()=>idle++);stats.rawMap.fire('idle');stats.rawMap.fire('idle');assert.equal(idle,1);
  a.onZoom(()=>zoom++);stats.rawMap.fire('zoom_changed');assert.equal(zoom,1);
  a.onDragStart(()=>drag++);stats.rawMap.fire('dragstart');assert.equal(drag,1);
  a.onBackgroundClick(()=>clicks++);stats.rawMap.fire('click',{});assert.equal(clicks,1);
  assert.equal(provider.locationLink(center),'https://www.google.com/maps/search/?api=1&query=12.97%2C77.59');
  assert.equal(stats.map,1);assert.equal(stats.scripts,1);
  const ui=fs.readFileSync(path.join(__dirname,'../site/index.html'),'utf8');
  assert.ok(!/google\.maps|maps\.googleapis\.com|AdvancedMarkerElement|OverlayView|gm_authFailure|importLibrary/.test(ui), 'SDK calls must stay in adapter');
  assert.ok(ui.includes('TEST ONLY')&&ui.includes('Fictional sample'));
  console.log('PASS: single SDK load / map instance, plain coordinates, camera, marker layer, overlay lifecycle, events, location link, provider boundary, demo labels.');
})().catch(error=>{console.error(error);process.exitCode=1;});
