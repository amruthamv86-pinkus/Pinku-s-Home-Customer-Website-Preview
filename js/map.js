function draw(){
 syncZoom();
 const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#edf0f4';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(x,y);ctx.scale(zoom,zoom);
 const line=(path,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke(new Path2D(path))};
 let seed=839;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=Math.floor(-x/(240*zoom));i<=Math.ceil((w-x)/(240*zoom));i++)for(let j=Math.floor(-y/(205*zoom));j<=Math.ceil((h-y)/(205*zoom));j++){
 const angle=Math.sin(i*57+j*8)*.31;
 if((i+1)*240*zoom+x<0||i*240*zoom+x>w||(j+1)*205*zoom+y<0||j*205*zoom+y>h)continue;
 seed=Math.abs((i+12)*319+(j+12)*433)||1;
 ctx.save();ctx.translate(i*240,j*205);ctx.beginPath();ctx.rect(0,0,240,205);ctx.clip();ctx.rotate(angle);
 for(let a=-120;a<380;a+=48)for(let b=-120;b<380;b+=32){
 ctx.fillStyle=rand()<.064?'#cbe7d1':'#ffffff';ctx.fillRect(a,b,47,31);
 ctx.fillStyle=rand()<.055?'#cce8d0':'#e6eaf0';ctx.fillRect(a+2,b+2,44,28);
 ctx.fillStyle='#dce2ea';for(let k=0;k<3;k++)ctx.fillRect(a+5+k*13,b+5,9,8+rand()*13)}
 ctx.restore()}
 for(const [cx,cy,s] of [[-240,34,1],[247,202,1.3],[85,-330,1.6],[-587,-146,1.1],[610,-15,1.4]]){
 ctx.save();ctx.translate(cx,cy);ctx.scale(s,s);ctx.fillStyle='#bde3d1';ctx.fill(new Path2D('M-50 -72L26 -54L58 5L22 56L-48 50Z'));ctx.fillStyle='#98d5ef';ctx.fill(new Path2D('M-32 -66Q20 -45 18 -32T34 10L13 39L-22 45Q-49 22 -33 3Z'));ctx.restore()}
 const roads=['M-2300 -67L-465 -79 Q-180 -73 -90 -45T105 -32L261 -89L2200 -145','M-102 -2100L-102 -352 Q-65 -143 -81 -45L-39 159L13 355L-55 2100','M-2200 310L-514 288L-140 180L75 151L211 113L533 119L2200 78','M195 -2100L192 -291L117 -38L180 103L170 250L390 2100','M-570 -2300L-377 0L-321 211L-290 2100','M-2200 -290L-500 -319L40 -235L2000 -400'];
 for(const path of roads){line(path,'#c7d0dd',15);line(path,'white',13);line(path,'#ffe6a7',7)}
 const metro='M-1800 -186L-452 -161L-194 -98Q-77 -58 35 -84L160 -127L1600 -342';
 line(metro,'white',6);line(metro,'#a276ca',3);
 ctx.restore();
 function label(t,a,b,size,color,angle=0){ctx.save();ctx.translate(x+a*zoom,y+b*zoom);ctx.rotate(angle);ctx.font='600 '+size+'px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#ffffffed';ctx.strokeText(t,0,0);ctx.fillStyle=color;ctx.fillText(t,0,0);ctx.restore()}
 for(const [t,a,b] of [['HOODI',-212,-155],['WHITEFIELD',40,82],['BROOKEFIELD',-160,234],['KADUGODI',224,-220],['ITPL',22,-153],['NALLURHALLI',290,27],['MAHADEVAPURA',-490,-12],['VARTHUR',54,360],['THUBARAHALLI',-355,343],['CHANNASANDRA',473,-127]])label(t,a,b,13,'#64758d');
 label('Whitefield Main Rd',36,-28,11,'#8a7049',-.05);label('ITPL Main Rd',-271,-73,11,'#8a7049');label('Purple Line',95,-105,11,'#7540a8',-.32);
 for(const [a,b] of [[-194,-98],[35,-84],[160,-127],[-452,-161]]){ctx.fillStyle='#8451b3';ctx.beginPath();ctx.arc(x+a*zoom,y+b*zoom,10,0,7);ctx.fill();ctx.fillStyle='white';ctx.font='bold 11px sans-serif';ctx.fillText('M',x+a*zoom-4.5,y+b*zoom+4)}
 // Demo grid: a vertical pixel at unit zoom represents 0.000073 degrees latitude.
 if(selected)paintShade();
 pins.forEach((el,i)=>{el.style.left=x+homes[i][2]*zoom+'px';el.style.top=y+homes[i][3]*zoom+'px'})
}
