function mountStudio(root){
  "use strict";
  const $=s=>root.querySelector(s);
  const pid=root.dataset.demo==="pid";
  const knobs=Array.from(root.querySelectorAll(".knob input"));
  const presets=Array.from(root.querySelectorAll("[data-preset]"));
  const settings=pid?[[3,0,0],[3,3,0],[3,5,.55],[3,3,.8]]:[[24,12],[12,12],[12,24]];
  const scrub=$("#scrub"), play=$("#play"), chart=$("#chart");
  const fix=(x,d=2)=>x.toFixed(d).replace(/^-0\.(0+)$/,"0.$1");
  const line=(x,y,a,b,c="gridline")=>'<path class="'+c+'" d="M'+x+' '+y+'L'+a+' '+b+'"/>';
  const txt=(x,y,s,anchor="middle")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+s+'</text>';
  let model,baseline=null,raf=null,previous=0,position=+scrub.value,scaleY,phase="",left,right,width;
  function stats(rows){
    $(".stats").innerHTML=rows.map(([key,val])=>'<div><span>'+key+'</span><b>'+val+'</b></div>').join("");
  }
  function render(){
    const params={};
    for(const input of knobs){
      params[input.id]=Number(input.value);
      const o=input.parentElement.querySelector("output");
      o.textContent=input.value+o.dataset.unit;
    }
    if(pid)params.disturb=$("#disturb").checked;
    model=pid?models.response(params):models.converter(params);
    presets.forEach((button,i)=>button.setAttribute("aria-pressed",String(pid?
      settings[i].every((v,j)=>+knobs[j].value===v):i===(model.mode==="Buck 降压"?0:model.mode==="Boost 升压"?2:1))));
    if(pid){
      const seconds=value=>value===null?"未达到":fix(value)+" s";
      $("#status").textContent=model.limited?"控制量已触及限幅":"控制量未限幅";
      $("#baseline").hidden=!baseline;
      stats([["上升时间",seconds(model.rise)],["超调量",fix(model.overshoot,1)+"%"],
        [params.disturb?"扰动恢复时间":"调节时间",seconds(model.settle)],["末端误差",fix(model.error,3)]]);
    }else{
      $("#status").textContent=model.mode;
      $("#conversion").textContent=model.rule;
      $("#ratio").textContent="上升段 "+fix(model.T*model.duty)+" μs · 下降段 "+fix(model.T*(1-model.duty))+" μs";
      stats([["占空比 D",fix(100*model.duty,1)+"%"],["电感平均电流",fix(model.mean)+" A"],["峰峰纹波",fix(model.ripple,3)+" A"],["峰值电流",fix(model.mean+model.ripple/2)+" A"]]);
    }
    phase="";
    plot();
  }
  function plot(){
    width=Math.max(300,Math.round(chart.clientWidth));
    left=pid?50:43;right=width-18;
    const x=f=>left+(right-left)*f;
    const H=pid?(width<480?250:302):190;
    let svg="";
    if(pid){
      const values=model.points.map(p=>p.y);
      if(baseline)for(const p of baseline.points)values.push(p.y);
      const max=Math.max(model.ref,...values),min=Math.min(0,...values);
      const hi=Math.ceil((max+.055*(max-min))*10)/10,lo=Math.floor(min*10)/10;
      const y=v=>H-30-(v-lo)/(hi-lo)*(H-47);
      scaleY=y;
      for(let i=0;i<=4;i++){
        const z=lo+i*(hi-lo)/4;
        svg+=line(left,y(z),right,y(z))+txt(left-8,y(z)+4,fix(z),"end");
      }
      for(let t=0;t<=10;t+=2)svg+=line(x(t/10),15,x(t/10),H-30)+txt(x(t/10),H-9,t===10?"10 s":t);
      const trace=(pts,c)=>'<polyline class="'+c+'" points="'+pts.map((p,j)=>fix(x(j/1000),1)+','+fix(y(p.y),1)).join(" ")+'"/>';
      svg+='<rect x="'+left+'" y="'+y(model.ref*1.02)+'" width="'+(right-left)+'" height="'+(y(model.ref*.98)-y(model.ref*1.02))+'" fill="#65ddff22"/>';
      if(model.disturb)svg+=line(x(.5),10,x(.5),H-30,"event")+txt(x(.5)+6,14,"扰动","start");
      if(baseline)svg+=trace(baseline.points,"comparison");
      svg+=line(left,y(model.ref),right,y(model.ref),"target")+trace(model.points,"actual");
    }else{
      const t=x(model.duty);
      svg+='<rect x="'+left+'" y="4" width="'+(t-left)+'" height="155" fill="#65ddff0b"/>';
      for(const a of [left,t,right])svg+=line(a,4,a,H-29);
      for(let n=1;n<=4;n++){
        const y=n*26-3;
        const a=model.first.includes(n)?y-14:y,b=model.second.includes(n)?y-14:y;
        svg+=txt(4,y,"Q"+n,"start")+line(left,y,right,y)+
          '<path class="gate" d="M'+left+' '+a+'H'+t+'V'+b+'H'+right+'"/>';
      }
      svg+=txt(4,144,"iL","start")+line(left,139,right,139)+
        '<path class="actual" d="M'+left+' 159L'+t+' 119L'+right+' 159"/>'+
        txt(left,H-9,"0")+txt(t,H-9,"DT")+txt(right,H-9,"T");
    }
    chart.innerHTML='<svg viewBox="0 0 '+width+' '+H+'" role="img" aria-label="'+(pid?"目标值和输出随时间变化":"四路门极逻辑和电感电流，纵轴归一化")+'">'+svg+
      '<path class="cursor" d="M0 5V'+(H-29)+'"/><circle class="sample" r="5"/></svg>';
    inspect();
  }
  function inspect(){
    const n=Number(scrub.value), f=n/1000, x=left+f*(right-left);
    chart.querySelector(".cursor").setAttribute("transform","translate("+x+" 0)");
    const marker=chart.querySelector(".sample");
    marker.setAttribute("cx",x);
    if(pid){
      const pt=model.points[n];
      marker.setAttribute("cy",scaleY(pt.y));
      $("#time").textContent=fix(pt.t)+" s";
      $("#point").textContent="输出 y = "+fix(pt.y,3);
      $("#command").textContent="控制 u = "+fix(pt.u,3);
      $("#parts").innerHTML=[["P",pt.p],["I",pt.i],["D",pt.d]].map(([name,v])=>
        '<span>'+name+' <b>'+fix(v)+'</b></span>').join("");
    }else{
      const state=model.sample(f);
      marker.setAttribute("cy",159-40*(state.up?f/model.duty:(1-f)/(1-model.duty)));
      if(phase!==state.up){
        $("#circuit").innerHTML=circuits.bridge(state);
        phase=state.up;
        $("#explanation").textContent="A = "+state.a+" V，B = "+state.b+" V。"+(state.on.includes(3)?
          "电感从输入储能，紫色回路由输出电容独立供电。":state.on.includes(2)?
          "输入断开，电感经 Q2、Q4 向输出放能。":state.up?
          "输入经 Q1、Q4 给负载供电，同时为电感储能。":
          "输入与电感共同经 Q1、Q4 向输出供电。");
      }
      $("#time").textContent=fix(model.T*f,3)+" μs";
      $("#point").textContent="Q"+state.on.join("、Q")+" 导通 · "+(state.up?"储能":"放能");
      $("#command").textContent="uL "+(state.volt>0?"+":"")+state.volt+" V　iL "+fix(state.amp,3)+" A";
    }
    scrub.setAttribute("aria-valuetext",$("#time").textContent);
  }
  function pause(){
    if(raf!==null)cancelAnimationFrame(raf);
    raf=null;previous=0;
    play.textContent="播放";
    $(".monitor").classList.remove("running");
  }
  function tick(now){
    if(previous)position+=Math.min(100,now-previous)/(pid?10:5);
    previous=now;
    if(position>=1000){
      if(pid){position=1000;scrub.value=position;inspect();pause();return}
      position%=1000;
    }
    scrub.value=Math.round(position);inspect();
    raf=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    if(raf!==null){pause();return}
    position=scrub.value>=1000?0:+scrub.value;
    play.textContent="暂停";
    $(".monitor").classList.add("running");
    raf=requestAnimationFrame(tick);
  };
  scrub.oninput=()=>{pause();inspect()};
  chart.onclick=e=>{
    const box=chart.getBoundingClientRect();
    scrub.value=Math.round(1000*((e.clientX-box.left)*width/box.width-left)/(right-left));
    scrub.oninput();
  };
  knobs.forEach(input=>input.oninput=render);
  presets.forEach((button,i)=>button.onclick=()=>{
    settings[i].forEach((v,j)=>knobs[j].value=v);
    render();
  });
  function clearBaseline(){
    baseline=null;
    $("#compare").textContent="保留曲线";
  }
  if(pid){
    $("#disturb").onchange=render;
    $("#compare").onclick=()=>{
      if(baseline)clearBaseline();
      else{baseline=model;$("#compare").textContent="清除对照"}
      render();
    };
  }else{
    $("#step").onclick=()=>{
      pause();
      scrub.value=Math.round(1000*((+scrub.value/1000<model.duty?1:0)+model.duty)/2);
      inspect();
    };
  }
  $("#reset").onclick=()=>{
    pause();scrub.value=scrub.defaultValue;
    for(const input of knobs)input.value=input.defaultValue;
    if(pid){clearBaseline();$("#disturb").checked=false}
    render();
  };
  function onVisibility(){if(document.hidden)pause()}
  document.addEventListener("visibilitychange",onVisibility);
  window.addEventListener("resize",plot);
  render();
  return ()=>{
    pause();
    document.removeEventListener("visibilitychange",onVisibility);
    window.removeEventListener("resize",plot);
  };
}
if(document.body.dataset.demo==="pid")mountStudio(document.body);
