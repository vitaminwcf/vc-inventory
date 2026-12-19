(()=>{
  "use strict";
  // Oblique projection of the winding and field lines. Units are in a 660 × 500 plane.
  function drawCoil(ctx,dark,n,yaw,tilt) {
    ctx.clearRect(0,0,660,500);
    const wire=ctx.createLinearGradient(124,130,535,348);
    wire.addColorStop(0,dark?"#c1a0ff":"#7436dc");
    wire.addColorStop(.44,dark?"#929fff":"#5154e3");
    wire.addColorStop(1,dark?"#45e7ff":"#008cbd");
    const {cos,sin,PI}=Math, tau=2*PI;
    const ca=cos(yaw), sa=sin(yaw), ct=cos(tilt), st=sin(tilt);
    const zoom=Math.min(1,244/(174*Math.hypot(sa,ca*ct)+102));
    function point(t,u,r=76) {
      const a=174+r*cos(u), x=a*cos(t), y=a*sin(t), z=r*sin(u);
      const h=y*ct-z*st;
      return [330+(x*ca-h*sa)*zoom,250+(x*sa+h*ca)*zoom];
    }
    function line(points,color,width=1,alpha=1) {
      ctx.globalAlpha=alpha;
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
      ctx.stroke();
    }
    const ring=(t,r)=>Array.from({length:65},(_,j)=>point(t+j/64*tau/n,j*tau/64,r));
    const loop=(u,r)=>Array.from({length:201},(_,i)=>point(i*tau/200,u,r));
    const turns=Array.from({length:n},(_,i)=>i*tau/n).sort((a,b)=>sin(a)-sin(b));
    ctx.lineJoin="round";
    for(let i=0;i<18;i++) line(loop(i*tau/18,94+8*cos(i*4)),wire,.8,dark ? .25:.19);
    for(let i=0;i<16;i++) line(loop(i*tau/16,74),wire,10,dark ? .029:.016);
    for(const t of turns){
      const path=ring(t,76);
      const light=.5+.5*cos(t+.3);
      ctx.fillStyle=dark?"#0b0d21":"#f8faff";
      ctx.globalAlpha=dark ? .1:.15;
      ctx.beginPath();
      for(const p of path) ctx.lineTo(...p);
      ctx.fill();
      line(path,wire,5,dark ? .06:.035);
      line(path,wire,1.55,.65+.33*light);
      line(ring(t+.016,73),wire,.8,.28+.24*light);
    }
    for(let i=0;i<16;i++) line(loop(i*tau/16,77),dark?"#e6f4ff":wire,.8,dark ? .29:.16);
    ctx.globalAlpha=1;
  }

  const coil=document.getElementById("coil"), ctx=coil.getContext("2d");
  const turns=document.getElementById("turns"), count=document.getElementById("turn-count");
  const reset=document.getElementById("reset-coil");
  const startYaw=-.45, startTilt=.84;
  let yaw=startYaw, tilt=startTilt, drag=null, frame=null;
  if(!ctx)return;
  ctx.scale(2,2);
  function paint(){
    frame=null;
    drawCoil(ctx,document.documentElement.dataset.theme==="dark",Number(turns.value),yaw,tilt);
  }
  function schedule(){
    if(frame===null)frame=requestAnimationFrame(paint);
  }
  function rotate(angle,incline){
    yaw=angle;
    tilt=Math.max(.24,Math.min(1.46,incline));
    schedule();
  }
  function changeWinding(){
    count.textContent=turns.value+" 匝";
    turns.setAttribute("aria-valuetext",count.textContent);
    schedule();
  }
  turns.addEventListener("input",changeWinding);
  reset.onclick=()=>{
    turns.value=turns.defaultValue;
    rotate(startYaw,startTilt);
    changeWinding();
  };
  coil.addEventListener("pointerdown",e=>{
    if(drag||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:yaw,incline:tilt};
    coil.setPointerCapture(e.pointerId);
  });
  coil.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const unit=1/Math.max(coil.clientWidth,1);
    rotate(drag.angle+(e.clientX-drag.x)*unit*4,drag.incline+(e.clientY-drag.y)*unit*2.9);
  });
  function release(e){if(drag?.id===e.pointerId)drag=null}
  for(const type of ["pointerup","pointercancel","lostpointercapture"])coil.addEventListener(type,release);
  coil.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    switch(e.key){
      case "ArrowLeft":rotate(yaw-.12,tilt);break;
      case "ArrowRight":rotate(yaw+.12,tilt);break;
      case "ArrowUp":rotate(yaw,tilt-.08);break;
      case "ArrowDown":rotate(yaw,tilt+.08);break;
      case "Home":rotate(startYaw,startTilt);break;
      default:return;
    }
    e.preventDefault();
  });
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  changeWinding();
})();
