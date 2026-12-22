function playCurtain(){
 const intro=document.getElementById('welcome'),skip=intro.querySelector('button')
 const duration=window.PINKUS_SETTINGS.introMs
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const siblings=[...document.body.children].filter(el=>el!==intro && el.tagName!=='SCRIPT' && !el.inert)
 siblings.forEach(el=>el.inert=true)
 let done=false
 function finish(instant=false){
   if(done)return
   done=true
   clearTimeout(timer)
   document.removeEventListener('keydown',onKey,true)
   intro.classList.add('opening')
   function cleanup(){
     if(!intro.isConnected)return

     const needsFocus=intro.contains(document.activeElement)
     intro.remove()
     siblings.forEach(el=>el.inert=false)
     if(needsFocus)document.getElementById('mapTab').focus({preventScroll:true})
   }
   if(reduced || instant)cleanup()
   else {intro.addEventListener('transitionend',e=>{if(e.propertyName==='transform' && e.target.classList.contains('east'))cleanup()});setTimeout(cleanup,2450)}
 }
 function onKey(e){if(e.key==='Escape'){e.stopPropagation();finish(true)}}
 document.addEventListener('keydown',onKey,true)
 skip.onclick=()=>finish(true)
 let timer=setTimeout(finish,duration)
 if(reduced){finish();return}

}