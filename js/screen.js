(() => {
 const close=document.getElementById('mapScreen');
 function update(){
   close.hidden=document.fullscreenElement!==document.documentElement;
 }
 close.onclick=async()=>{
   if(document.fullscreenElement!==document.documentElement)return;
   try{await document.exitFullscreen()}catch{update()}
 };
 document.addEventListener('fullscreenchange',update);
 update();
})();
