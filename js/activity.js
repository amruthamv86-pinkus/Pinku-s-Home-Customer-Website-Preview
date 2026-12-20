// No persistent browser identifier, request bodies, phone numbers or raw errors.
window.Activity=(()=>{
 const endpoint=window.PINKUS_SETTINGS.eventsEndpoint;
 const enabled=location.protocol==='https:' && /^https:\/\//.test(endpoint||'');
 const session=enabled?crypto.randomUUID():null;
 let sequence=0;
 function record(action,offers=[],elapsedMs,source){
   try{
     const event={action,ids:offers.map(o=>o.id),time:Date.now(),session,sequence:++sequence};
     if(Number.isFinite(elapsedMs))event.elapsedMs=Math.round(elapsedMs);
     if(source)event.source=source;
     if(typeof window.PinkusEventSink==='function'){
       Promise.resolve(window.PinkusEventSink(event)).catch(()=>{});
     }else if(enabled && sequence<=500){
       fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
         redirect:'error',keepalive:true,headers:{'Content-Type':'application/json'},
         body:JSON.stringify(event)}).catch(()=>{});
     }
   }catch{}
 }
 function map(action){record(action,[],performance.now())}
 window.addEventListener('error',e=>{
   const file=(e.filename||'').split('/').pop();
   const source=/^(app|activity|map|gallery|enquiry|intro|provider|screen|catalog|settings)\.js$/.test(file)
     ? file+'@'+(e.lineno||0):'unknown';
   record('Script error',[],undefined,source);
 });
 window.addEventListener('unhandledrejection',()=>record('Unhandled rejection'));
 return {record,map};
})();
