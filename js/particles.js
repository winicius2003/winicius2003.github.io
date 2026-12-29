
// Canvas layers share a square coordinate system with a margin for the orbits.
const art = (() => {
 const el=id=>document.getElementById(id), PI=Math.PI,TAU=2*PI;
 const photo=new Image(), holder=el('portrait'), face=el('face'), orbit=el('geometry'), particles=el('sparks'), stars=el('stars');
 photo.id='portraitPhoto';photo.alt='';photo.setAttribute('aria-hidden','true');photo.decoding='async';photo.fetchPriority='high';
 holder.insertBefore(photo,particles);
 const buffer=()=>document.createElement('canvas'), random=Math.random;
 const clamp=v=>Math.max(0,Math.min(1,v)), ramp=(v,a,b)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
 const sprite=buffer(), result=buffer(), ambient=buffer(), original=buffer();
 let side=0, dim=0, padding=0, unit=1, body, flight, sctx, prepared=false, active=true, stopped=false, last=0, frame=0, forming=false, visible=true, starW,starH;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let elapsed=0, drift=0, reconverging=false;
 let groups=[], dust=[], mouse={x:-2000,y:-2000}, phase=0,prev=0;
 const tones=['#654894','#865db9','#b998fc','#ffb783','#ffe5c5','#fff'];
 // Small pre-rendered flare, used by both stars and orbital markers.
 sprite.width=sprite.height=80;
 const lamp=sprite.getContext('2d'),glow=lamp.createRadialGradient(40,40,0,40,40,40);
 for(const [v,c] of [[0,'#fff'],[.042,'#fff1e0'],[.115,'#ffbc87ba'],[.3,'#fb855e53'],[1,'#f7794500']]) glow.addColorStop(v,c);
 lamp.fillStyle=glow;lamp.fillRect(0,0,80,80);
 function glint(ctx,x,y,r){ctx.drawImage(sprite,x-r,y-r,r*2,r*2)}
 function starfield(){
  const scale=Math.min(devicePixelRatio||1,1.6);
  starW=innerWidth;starH=innerHeight;stars.width=starW*scale;stars.height=starH*scale;
  const c=stars.getContext('2d');c.scale(scale,scale);
  let seed=168;const r=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  for(let i=0;i<starW*starH/1600;i++){
   const x=r()*starW,y=r()*starH,z=r()**6,size=.5+z*1.6;
   c.fillStyle=['#b194e9','#e8d2fa','#ffede1'][i%3];c.globalAlpha=(.32+.6*r())*(y>starH*.85?.4:1);
   if(z>.84)glint(c,x,y,size*3.8);
   c.fillRect(x,y,size,size)
  }
 }
 function geometry(){
  let ctx=orbit.getContext('2d');ctx.setTransform(side/1000,0,0,side/1000,dim/2,dim/2-10*unit);
  const ring=(a,b,ang,alpha,marks=[],dash=[])=>{
   ctx.save();ctx.rotate(ang);ctx.strokeStyle='rgba(219,193,255,'+alpha+')';ctx.lineWidth=1.25;ctx.beginPath();ctx.setLineDash(dash);ctx.ellipse(0,0,a,b,0,0,TAU);ctx.stroke();
   for(const [v,r] of marks){let x=Math.cos(v)*a,y=Math.sin(v)*b;
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(x,y,r/3,0,TAU);ctx.strokeStyle='#e8c6ff8f';ctx.stroke();
    glint(ctx,x,y,r*1.45);ctx.fillStyle='#fff5d9';ctx.beginPath();ctx.arc(x,y,r*.108,0,TAU);ctx.fill();
   }ctx.restore()
  };
  ring(458,458,0,.27,[[3.54,38],[5.22,19],[.07,30]]);
  ring(474,474,0,.25,[],[2,10]);
  ring(387,387,0,.13);
  ring(618,215,-.48,.39,[[.55,32],[3.87,26]]);
  ring(613,235,-.48,.12);
  for(let i=0;i<180;i++){
   const a=i*TAU/180;if(Math.sin(a)>.37||Math.cos(a*3)<-.72)continue;
   ctx.save();ctx.rotate(a);ctx.fillStyle=i%5?'#dcb2ff50':'#ffe8cb9e';ctx.fillRect(467,-1,i%5?6:15,1.6);ctx.restore()
  }
  for(let [x,y] of [[-396,-319],[421,-277],[527,36],[-470,210],[-276,-469],[230,-434]]){
   ctx.fillStyle='#fadcffac';ctx.fillRect(x-6,y,13,1.4);ctx.fillRect(x,y-6,1.4,13)
  }
 }
 function prep(){
  if(!photo.naturalWidth||!holder.offsetWidth)return;
  const ratio=Math.min(devicePixelRatio||1,2.15);
  const n=Math.round(Math.min(holder.offsetWidth*ratio,1180)/10)*10;
  if(n===side&&prepared)return;
  side=n;unit=side/1000;padding=side*.2;dim=side+2*padding;
  for(const c of [face,orbit,particles,ambient,result]){c.width=dim;c.height=dim}
  body=face.getContext('2d');flight=particles.getContext('2d');sctx=ambient.getContext('2d');
  original.width=original.height=side;const cx=original.getContext('2d',{willReadFrequently:true});
  cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
  const portraitSize=side*.86;
  cx.drawImage(photo,(side-portraitSize)/2,side*.065,portraitSize,portraitSize);
  const image=cx.getImageData(0,0,side,side), pixels=image.data;
  const oc=result.getContext('2d'),mask=new Uint8ClampedArray(side*side);
  const sourceAlpha=new Uint8ClampedArray(side*side);
  for(let p=0;p<sourceAlpha.length;p++)sourceAlpha[p]=pixels[p*4+3];
  const edged=(k,step)=>{const p=(k-3)/4,d=Math.max(1,Math.round(step/4)),x=p%side,y=Math.floor(p/side);return x<d||x+d>=side||y<d||y+d>=side||sourceAlpha[p+d]<90||sourceAlpha[p-d]<90||sourceAlpha[p+d*side]<90||sourceAlpha[p-d*side]<90};
  const check=4*Math.max(1,Math.round(side*.015));
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   let k=(y*side+x)*4,alpha=pixels[k+3];if(alpha<8)continue;
   const v=y/side,u=x/side,edge=edged(k+3,check),outer=edged(k+3,check*3);
   const wave=.046*Math.sin(u*14+v*8)+.024*Math.sin(u*35-v*26)+.009*Math.cos(u*77+v*89);
   let mix=ramp(v+wave,.72,.93),flank=ramp(Math.abs(u-.482),.19,.43);
   let dissolve=clamp(mix+flank*.32*ramp(v,.63,.85)+(edge?.08:0)*ramp(v,.64,.88));
   let fade=1-ramp(v,.83,.935);
   mask[k/4]=(1-dissolve)*fade*255;
   let r=pixels[k],g=pixels[k+1],b=pixels[k+2],lum=.3*r+.6*g+.1*b;
   const tint=.025+flank*.06*ramp(v,.6,.85)+mix*.10;
   const rim=(edge?.08:outer?.025:0)*ramp(v,.5,.85)+dissolve*.32;
   pixels[k]=(r*(1-tint)+lum*tint*1.0)*.98+rim*57;
   pixels[k+1]=(g*(1-tint)+lum*tint*.97)+rim*23;
   pixels[k+2]=(b*(1-tint)+lum*tint*1.10)+rim*56+5;
   pixels[k+3]=alpha*fade*(1-dissolve*.76)*(v>.72&&random()<dissolve**2?.18:1);
  }
  oc.putImageData(image,padding,padding);
  // Build a motion target per sampled point. The portrait holds its photographic detail between particles.
  groups=Array.from({length:10},()=>[]);dust=[];
  const gap=Math.max(2,Math.floor(side/(holder.offsetWidth<440?168:224)));
  const point=(x,y,group=4,size=1)=>{sctx.fillStyle=tones[Math.min(5,group)];sctx.fillRect(x,y,size,size)};
  for(let y=1;y<side-1;y+=gap)for(let x=1;x<side-1;x+=gap){
   let k=(y*side+x)*4;if(pixels[k+3]<8&&mask[k/4]===0)continue;
   const v=y/side,u=x/side,x1=x+padding,y1=y+padding;
   let a=random()*TAU,s=side*(.12+random()*.94),l=pixels[k+1];
   const group=Math.min(9,random()<.2?Math.floor(random()*6):6+Math.floor(l/65));
   groups[group].push({x:x1,y:y1,sx:s*Math.cos(a),sy:s*Math.sin(a),turn:(random()-.4)*2.7,delay:random()*.34+v*.16,r:(.8+random()*1.8)*unit});
  }
  sctx.globalCompositeOperation='lighter';
  for(let i=0;i<side*36;i++){
   let x=Math.floor(random()*side),y=Math.floor(random()*side),k=(y*side+x)*4;
   if(pixels[k+3]<5&&mask[k/4]===0)continue;
   let f=1-mask[k/4]/255,edge=edged(k+3,Math.round(check*.375)*4);
   if(f<.01&&!edge&&random()<.986)continue;
   let v=y/side,sideway=(x>side*.51?1:-1), w=(edge?.42:0)+f;
   if(v<.67&&Math.abs(x/side-.5)<.26)continue;
   const kick=random()**3*w*side*.20;
   let px=padding+x+kick*sideway,py=padding+y+(random()-.43)*kick-.35*kick*sideway;
   let b=random(),size=(.75+b**5*2.4)*unit;
   sctx.globalAlpha=(.14+.8*random())*(.48+.52*clamp(w))*(1-ramp(v,.84,1));
   point(px,py,Math.floor(random()*5.2),size);
   if(b>.989&&w>.35)glint(sctx,px,py,12*unit);
   if(w>.32&&dust.length<1100&&random()<.14)dust.push([px,py,size,random()*TAU,sideway])
  }
  // Airborne bands of star dust, wider toward the shoulders.
  for(let i=0;i<9200;i++){
   const t=random(),spread=random()**2,h=.742+.08*Math.sin(t*5-.68)+.026*Math.cos(t*19+spread*.9);
   let x=dim*t,y=padding+side*(h+.24*spread*(random()-.42)+.09*Math.sin(t*3.7)+.025*random());
   const fade=Math.sin(PI*t)**.6*(.3+.7*Math.abs(t-.5)*2);
   sctx.globalAlpha=fade*random()**1.6;
   point(x,y,Math.floor(random()*4.6),unit*(.83+2*random()**4))
  }
  geometry();prepared=true;render(1);
 }
 // Each band of light rotates at a different speed. The far arc passes behind the silhouette.
 const violet=buffer();violet.width=violet.height=64;
 const vc=violet.getContext('2d'),violetGlow=vc.createRadialGradient(32,32,0,32,32,32);
 for(const [u,col] of [[0,'#fff'],[.1,'#f1e5ff'],[.24,'#be9fff98'],[.57,'#ac68ff39'],[1,'#b678ff00']])violetGlow.addColorStop(u,col);
 vc.fillStyle=violetGlow;vc.fillRect(0,0,64,64);
 const tracks=[
  {a:600,b:205,angle:-.45,dy:25,omega:.39,n:455,sun:true,offset:1.30},
  {a:495,b:358,angle:.61,dy:8,omega:-.295,n:345,sun:false,offset:3.3},
  {a:470,b:467,angle:-.20,dy:-10,omega:.21,n:245,sun:false,offset:.12}
 ];
 for(const lane of tracks){
  lane.ca=Math.cos(lane.angle);lane.sa=Math.sin(lane.angle);
  lane.bits=Array.from({length:lane.n},(_,i)=>{
   const cluster=i%5<2, pos=cluster?-Math.sign(lane.omega)*random()**1.5*.64:TAU*random();
   const fuzzy=cluster?6:19;
   return [pos,(random()-.5)*fuzzy,(random()-.5)*fuzzy,cluster?1:random()*.76+.13,random()*TAU]
  })
 }
 function orbitLight(opacity){
  const ctx=flight;
  ctx.save();ctx.globalCompositeOperation='lighter';
  ctx.setTransform(unit,0,0,unit,dim/2,dim/2);
  for(const lane of tracks){
   const {a,b,ca,sa,dy,sun}=lane,q=lane.offset+phase*lane.omega;
   ctx.fillStyle=sun?'#ffba82':'#d0afff';
   for(let [offset,jx,jy,k,shine] of lane.bits){
    const r=q+offset, u=(a+jx)*Math.cos(r),v=(b+jy)*Math.sin(r);
    const x=u*ca-v*sa,y=u*sa+v*ca+dy;
    const faceMask=ramp(Math.abs(x),160,245),behind=ramp(Math.abs(x),y<0?155:262,y<0?232:418);
    const alpha=(v<0?behind:(y<85?faceMask:1))*(.61+.38*Math.sin(phase*2.3+shine));
    if(alpha<.02)continue;
    const z=(1.4+1.4*k)*(1+.19*v/b);
    ctx.globalAlpha=opacity*k*alpha;ctx.fillRect(x,y,z,z)
   }
   const u=a*Math.cos(q),v=b*Math.sin(q),x=u*ca-v*sa,y=u*sa+v*ca+dy;
   ctx.globalAlpha=opacity*(v<0?ramp(Math.abs(x),165,253):y<90?ramp(Math.abs(x),160,215):1);
   const r=41+5*Math.sin(phase*2+lane.offset);
   ctx.drawImage(sun?sprite:violet,x-r,y-r,2*r,2*r);
   ctx.beginPath();ctx.arc(x,y,3.7,0,TAU);ctx.fill()
  }
  ctx.restore()
 }
 function render(p){
  // Native image layer: retain the source detail instead of resampling and recoloring facial pixels.
  photo.style.opacity=String(ramp(p,.36,.90));
  body.clearRect(0,0,dim,dim);body.globalAlpha=ramp(p,.37,1);body.drawImage(ambient,0,0);
  body.globalAlpha=1;
 }
 function draw(t){
  frame=0;if(!visible||!active||!prepared||(stopped&&!forming))return;
  if(!forming&&t-last<(reduced.matches?75:33)){if(!stopped)frame=requestAnimationFrame(draw);return}
  const dt=prev?Math.min(120,t-prev):16;
  phase+=dt*(reduced.matches?.00014:.001);prev=last=t;
  if(forming)elapsed+=dt;
  const p=forming?clamp(elapsed/2620):1;
  flight.clearRect(0,0,dim,dim);
  if(forming){
   render(p);
   flight.globalAlpha=(.56+.44*ramp(p,0,.3))*(1-ramp(p,.68,1));
   const palette=tones.concat(['#4c3968','#937abd','#d9bfe1','#fff0ec']);
   for(let j=0;j<groups.length;j++){
    flight.fillStyle=palette[j];
    for(let a of groups[j]){
     let q=1-ramp(p,a.delay*.86,a.delay+.50),c=Math.cos(q*a.turn),d=Math.sin(q*a.turn);
     let x=a.x+q*(c*a.sx-d*a.sy),y=a.y+q*(c*a.sy+d*a.sx);
     let radius=a.r*(1.52-q*.57);flight.fillRect(x,y,radius,radius)
    }
   }
   if(p===1){forming=false;drift=0}
  }else if(!reduced.matches){
   // Keep the central facial features clear while the peripheral cloud leaves and returns.
   drift=(drift+dt)%14800;
   const q=ramp(drift,10400,12100)*(1-ramp(drift,12100,14750));
   if(q>0){
    reconverging=true;
    body.clearRect(0,0,dim,dim);
    photo.style.opacity='1';
    body.globalAlpha=1-q*.85;body.drawImage(ambient,0,0);body.globalAlpha=1;
    for(let j=0;j<groups.length;j++){
     flight.fillStyle=tones[j%6];
     flight.globalAlpha=q*(j%2?.5:.8);
     const pool=groups[j];
     for(let i=0;i<pool.length;i+=3){
      const a=pool[i],sx=(a.x-dim/2)/side,sy=(a.y-padding)/side;
      if(sy<.68&&Math.abs(sx)<.28)continue;
      const fade=Math.max(ramp(Math.abs(sx),.23,.37),ramp(sy,.62,.84));
      if(fade<.08)continue;
      const travel=q*fade*(.09+a.delay*.38);
      const xx=a.x+travel*(a.sx+side*sx*.95), yy=a.y+travel*(a.sy*.58-side*sx*.56);
      flight.fillRect(xx,yy,a.r*1.22,a.r*1.22)
     }
    }
   }else if(reconverging){render(1);reconverging=false}
  }
  flight.fillStyle='#ffe3c9';
  for(let [x,y,z,v,dir] of dust){
   let a=phase*.65+v;
   x+=unit*(Math.sin(a*1.44)*19+dir*9);y+=unit*Math.cos(a*1.3)*16;
   let dx=x-mouse.x,dy=y-mouse.y,d2=dx*dx+dy*dy;
   if(d2<unit*unit*18000){let repulse=(1-d2/(unit*unit*18000))**2*1.5;x+=dx*repulse;y+=dy*repulse}
   flight.globalAlpha=.5+.46*Math.sin(2*a);flight.fillRect(x,y,z,z)
  }
  flight.globalAlpha=1;
  orbitLight(ramp(p,.26,.91));
  if(!stopped||forming)frame=requestAnimationFrame(draw);
 }
 function start(){if(!frame&&active&&visible&&prepared&&(!stopped||forming))frame=requestAnimationFrame(draw)}
 function replay(){if(!prepared)return;elapsed=prev=last=drift=0;forming=true;reconverging=false;start()}
 function setStopped(s){
  stopped=s;prev=0;
  if(s){cancelAnimationFrame(frame);frame=0;
   if(prepared&&forming){forming=false;render(1);flight.clearRect(0,0,dim,dim)}
  }else start()
 }
 function toggle(s){
  if(active===s)return;
  active=s;prev=0;
  if(s){prep();start()}else if(frame){cancelAnimationFrame(frame);frame=0}
 }
 holder.addEventListener('pointermove',e=>{let r=particles.getBoundingClientRect();mouse.x=(e.clientX-r.left)*dim/r.width;mouse.y=(e.clientY-r.top)*dim/r.height});
 holder.addEventListener('pointerleave',()=>mouse.x=mouse.y=-2000);
 starfield();
 photo.onload=()=>{
  holder.classList.add('photo-ready');prepared=false;
  prep();
  if(!reduced.matches&&!stopped)replay();else start()
 };
 photo.onerror=()=>{
  if(!photo.dataset.fallback){photo.dataset.fallback='1';photo.src='assets/profile-transparent.webp';return}
  holder.classList.add('failed');el('repeat').hidden=true;
 };
 photo.src='assets/profile-hd.webp';
 let resizeTimer;
 addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{starfield();prep();start()},110)});
 function refreshMotion(){
  visible=!document.hidden;prev=0;
  if(!visible){cancelAnimationFrame(frame);frame=0}
  else {if(!prepared)prep();start()}
 }
 document.addEventListener('visibilitychange',refreshMotion);
 addEventListener('pageshow',refreshMotion);
 reduced.addEventListener?.('change',()=>{if(prepared&&reduced.matches){forming=false;render(1)}start()});
 return {replay,toggle,setStopped,get paused(){return stopped}}
})();

