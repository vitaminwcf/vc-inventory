const powerLab=(()=>{
  const n=(v,d=2)=>v.toFixed(d);
  const labControls={
    "volt-second":[["D","占空比 D",20,80,.5,37.5,"%"]],
    "amp-second":[["D","占空比 D",20,80,.5,37.5,"%"]],
    buck:[["D","占空比 D",5,90,.5,37.5,"%"],["R","负载 R",4,160,.5,4.5," Ω"]],
    ldo:[["vin","输入电压",2.5,6,.1,5," V"],["r1","上臂 R₁",6,36,.5,21," kΩ"],["mA","负载电流",0,1000,10,500," mA"]]
  };
  function controls(id){
    const rows=labControls[id];
    if(!rows)return "";
    return '<div class="power-tools">'+rows.map(([k,title,min,max,step,val,unit])=>
      '<label>'+title+' <output for="param-'+k+'">'+val+unit+'</output><input type="range" id="param-'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></label>').join("")+
      '<div class="power-numbers"></div><div class="power-detail"></div></div>';
  }
  function computeBuck(D,R){
    const M=2/(1+Math.sqrt(1+80/(R*D*D)));
    const gain=Math.max(D,M);
    const V=24*gain, I=V/R, ripple=(24-V)*D/10;
    const delta=D*(1-gain)/gain;
    const min=Math.max(0,I-ripple/2);
    return {V,I,ripple,min,max:min+ripple,delta,idle:Math.max(0,1-D-delta),
      mode:M>D+1e-9?"DCM":min>1e-9?"CCM":"临界"};
  }
  function computeLDO(vin,r1,mA){
    const v=1.2*(1+r1/12), io=mA/1000;
    const margin=vin-v-.2, ok=margin>=-1e-9;
    const watts=(vin-v)*(io+.0001)+vin*.00005;
    return {v,margin,ok,p:ok?watts:null,eff:ok?100*v*io/(vin*(io+.00015)):null,tj:ok?25+60*watts:null};
  }
  const txt=(x,y,value,align="middle")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'">'+value+'</text>';
  const path=(d,c="line")=>'<path class="wave-'+c+'" d="'+d+'"/>';
  function graph(id,d,r){
    const {V,I,ripple,min,max,delta}=computeBuck(d,r);
    const x=t=>69+500*t, a=x(0),b=x(d),e=x(Math.min(1,d+delta)),z=x(1);
    const voltage=id==="volt-second", current=id==="amp-second";
    const names=voltage?["uL","iL"]:current?["iC","ΔuC"]:["uL","iL"];
    const up=current?57:105*(1-V/24),down=current?57:105*V/24;
    const mid=current?93:39+up;
    const grid=path("M69 22V312M569 22V312M"+b+" 22V312"+(e<z-.1?"M"+e+" 22V312":""),"grid");
    let upper="",lower="";
    if(current){
      const p=x(d/2),q=x((1+d)/2);
      upper=path("M"+a+" "+mid+"v57L"+p+" "+mid+"Z M"+q+" "+mid+"L"+z+" "+(mid+57)+"V"+mid+"Z","neg")+
        path("M"+p+" "+mid+"L"+b+" "+(mid-57)+"L"+q+" "+mid+"Z","pos")+
        path("M"+a+" "+(mid+57)+"L"+b+" "+(mid-57)+"L"+z+" "+(mid+57));
      // Integral of the triangular capacitor current, normalized to its peak-to-peak value.
      const base=208+89*(1-d);
      lower=path("M69 "+base+"H569","axis")+path("M69 "+base+"Q"+x(d/2)+" "+(base+178*d)+" "+b+" "+base+"Q"+x((1+d)/2)+" "+(base-178*(1-d))+" "+z+" "+base,"response")+
        path("M"+p+" "+mid+"V297M"+q+" "+mid+"V208","grid")+
        txt(p,319,"最低")+txt(q,198,"最高");
    }else{
      upper=path("M69 "+mid+"V39H"+b+"V"+mid+"Z","pos")+path("M"+b+" "+mid+"V144H"+e+"V"+mid+"Z","neg")+
        path("M69 39H"+b+"V144H"+e+"V"+mid+"H569");
      const low=300-95*min/max;
      lower=path("M69 300H569","axis")+path("M69 "+low+"L"+b+" 205L"+e+" "+low+"H569","response")+
        txt(Math.max(114,Math.min(520,b)),192,n(max,3)+" A")+txt(565,320,n(min,3)+" A","end");
      if(e<z-62)lower+=txt((e+z)/2,258,"零流");
    }
    return '<svg viewBox="0 0 610 359" class="balance-graph" role="img" aria-label="'+(current?"电容电流及相对周期起点的电压变化":"一个周期中的电感电压与电流")+'">'+
      grid+upper+path("M69 "+mid+"H569","axis")+lower+txt(8,mid+6,names[0],"start")+txt(8,245,names[1],"start")+
      txt(69,346,"0")+txt(b,346,"DTₛ")+txt(569,346,"Tₛ")+'</svg>';
  }
  function deck(id){
    const volt=id==="volt-second";
    return '<figure class="drawing balance"><div class="drawing-head"><div class="drawingTitle">'+
      (volt?"伏秒平衡 · 电感":"安秒平衡 · 电容")+'</div><div class="area-key"><span>正面积</span><span>负面积</span></div></div><div class="signal-plot"></div><figcaption>'+
      (volt?"电感电压的正、负面积相抵，电感电流在周期末回到起点。":"电容电流为正时电压上升，为负时电压下降。下图画出电容电压相对周期起点的变化。")+'</figcaption></figure>'+controls(id);
  }
  function mount(root,id){
    if(!labControls[id])return;
    const tools=root.querySelector(".power-tools");
    const values={};
    const metrics=rows=>tools.querySelector(".power-numbers").innerHTML=rows.map(([a,b])=>'<span>'+a+'<strong>'+b+'</strong></span>').join("");
    const detail=tools.querySelector(".power-detail");
    function change(){
      for(const [k,,,,,,unit] of labControls[id]){
        const input=tools.querySelector("#param-"+k);
        values[k]=Number(input.value);
        input.parentElement.querySelector("output").textContent=input.value+unit;
      }
      if(id==="ldo"){
        const m=computeLDO(values.vin,values.r1,values.mA);
        metrics([["设定输出",n(m.v)+" V"],["压差裕量",n(Math.abs(m.margin)<1e-9?0:m.margin)+" V"],["芯片损耗",m.ok?n(m.p,4)+" W":"—"],["负载效率",m.ok?n(m.eff,1)+"%":"—"],["估算结温",m.ok?n(m.tj,1)+" ℃":"—"]]);
        detail.textContent=(m.ok?"按稳压状态估算。":"输入压差不足，设定值无法保证，暂停显示稳压状态的计算结果。")+"基准 1.2 V，R₂ = 12 kΩ，压差按 0.2 V，地脚电流按 50 μA。环境 25 ℃，热阻 60 ℃/W。";
        return;
      }
      const d=values.D/100,r=values.R||4.5;
      const m=computeBuck(d,r);
      root.querySelector(".signal-plot").innerHTML=graph(id,d,r);
      if(id==="buck"){
        const buttons=root.querySelectorAll(".phase-select button");
        buttons[2].hidden=m.mode!=="DCM";
        if(buttons[2].hidden&&buttons[2].getAttribute("aria-pressed")==="true")buttons[0].click();
        metrics([["导电模式",m.mode],["输出电压",n(m.V)+" V"],["输出电流",n(m.I,3)+" A"],["零流时间",n(m.idle*10,3)+" μs"]]);
        detail.textContent="24 V 输入，100 kHz，100 μH。"+(m.mode==="DCM"?"电流提前降为零，续流时间 "+n(m.delta*10,3)+" μs。":"调大负载电阻，观察电流谷值何时触及零。")+" 电压和电流分别按量程绘制。";
      }else{
        const volt=id==="volt-second", area=volt?(24-m.V)*d*10:m.ripple*10/8;
        const unit=volt?" V·μs":" μC";
        metrics([[volt?"正伏秒":"充入电荷","+"+n(area,3)+unit],[volt?"负伏秒":"放出电荷","−"+n(area,3)+unit],[volt?"电流峰峰值":"电压峰峰值",volt?n(m.ripple,4)+" A":n(area*10,2)+" mV"]]);
        detail.textContent="理想 Buck，输入 24 V，开关频率 100 kHz，L = 100 μH，C = 100 μF，R = 4.5 Ω。此时输出 "+n(m.V)+" V。图线自动缩放。";
      }
    }
    for(const [k] of labControls[id])tools.querySelector("#param-"+k).oninput=change;
    change();
  }
  return {controls,deck,mount,computeBuck,computeLDO,graph};
})();
