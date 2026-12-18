// All coordinates are in SVG user units. Diodes point from anode to cathode.
const circuits=(()=>{
  const wire=(d,c="")=>'<path class="'+c+'" d="'+d+'"/>';
  const label=(x,y,s,c="")=>'<text x="'+x+'" y="'+y+'" class="'+c+'">'+s+'</text>';
  const dot=(x,y,r=4)=>'<circle class="node" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  const ground=(x,y)=>wire('M'+x+' '+y+'v14m-15 0h30m-24 7h18m-13 7h8');
  const coil='c0 -25 25 -25 25 0'.repeat(4);
  const frame=(name,body,height=290)=>'<svg class="schematic" role="img" aria-label="'+name+'" viewBox="0 0 680 '+height+'">'+body+'</svg>';
  function source(x,top,base,mid){
    return wire('M'+x+' '+top+'V'+(mid-29)+'M'+x+' '+(mid+29)+'V'+base)+
      '<circle cx="'+x+'" cy="'+mid+'" r="29"/>'+
      wire('M'+(x-8)+' '+(mid-10)+'h16m-8 -8v16m-8 13h16')+label(x+51,mid+8,"Uᵢ");
  }
  function cap(x,top,base,mid,name){
    return wire('M'+x+' '+top+'V'+(mid-6)+'m-20 0h40m-40 12h40m-20 0V'+base)+
      dot(x,top)+dot(x,base)+label(x-31,mid-22,name);
  }
  const load=(x,top,base,mid)=>wire('M'+x+' '+top+'V'+(mid-34)+'m-12 0h24v68h-24zM'+x+' '+(mid+34)+'V'+base)+label(x+32,mid+7,'R');
  function symbol(x,y,angle,type,closed){
    const active=type==="switch"?closed===true:type==="diode"&&closed===false;
    const shape={
      diode:'M-46 0H-16M-16 -17V17L16 0ZM16 -17V17M16 0H46',
      switch:closed?'M-46 0H46':'M-46 0H-26M-26 0L20 -22M26 0H46',
      inductor:'M-50 0'+coil
    };
    return '<g class="'+(active?"conduct":"")+'" transform="translate('+x+' '+y+') rotate('+angle+')">'+wire(shape[type])+
      (type==="switch"?dot(-26,0,5)+dot(26,0,5):"")+'</g>';
  }
  const names={buck:"Buck 降压",boost:"Boost 升压",invert:"Buck-Boost",cuk:"Cuk",fsbb:"FSBB 四开关升降压",ldo:"LDO 线性稳压"};
  const captions={
    fsbb:"Q1、Q2 构成左半桥，Q4、Q3 构成右半桥。图中用理想开关表示功率管，电感电流参考方向为 A → B。",
    ldo:"可调式 LDO（Low-Dropout Regulator）。青色线路标出调整管的栅极驱动和反馈路径。误差放大器 EA（Error Amplifier）比较反馈电压与基准电压。"
  };
  function regulator(){
    // PMOS pass device, source on the left. Increasing FB raises the gate voltage.
    return frame("可调 LDO 的 PMOS 调整管、误差放大器、基准源、反馈分压、输入输出电容与负载",
      wire("M40 43H240V79M320 79V43H616M40 368H616M40 43V178M40 230V368")+
      '<circle cx="40" cy="204" r="26"/>'+wire("M32 194h16m-8 -8v16M32 215h16")+
      label(78,158,"Uᵢ")+cap(130,43,368,204,"Cᵢ")+
      wire("M235 79H325M242 92H318M280 108V146","signal")+
      '<circle cx="280" cy="100" r="8" class="signal"/>'+
      label(280,35,"PMOS","signal")+label(218,68,"S")+label(343,68,"D")+label(303,128,"G")+
      wire("M280 146L202 252H358Z M239 252V296M239 340V368")+
      label(239,244,"−")+label(321,244,"+")+label(280,214,"EA")+
      '<circle cx="239" cy="318" r="22"/>'+wire("M232 310h14m-7 -7v14M232 328h14")+
      label(178,326,"Uref")+dot(239,368)+
      wire("M425 43V105h-13v77h26v-77h-13M425 182V279h-13v59h26v-59h-13M425 338V368")+
      label(388,151,"R₁")+label(388,316,"R₂")+
      wire("M321 252V266H377V222H425","signal")+label(395,212,"FB","signal")+
      dot(425,43)+dot(425,222,5)+dot(425,368)+cap(528,43,368,232,"Cₒ")+
      load(616,43,368,206)+label(573,29,"Uₒ","signal")+
      ground(305,368)+dot(305,368)+label(367,401,"GND"),420);
  }
  function cuk(closed){
    const body=source(58,65,235,150)+wire('M58 235H604M58 65H82M182 65H263M277 65H362M462 65H604M263 44V86M277 44V86M202 65V104M202 196V235M338 65V104M338 196V235')+
      ground(270,235)+dot(270,235)+dot(202,65)+dot(338,65)+dot(202,235)+dot(338,235)+
      symbol(132,65,0,"inductor")+symbol(412,65,0,"inductor")+
      symbol(202,150,90,"switch",closed)+symbol(338,150,90,"diode",closed)+
      cap(508,65,235,150,"C₂")+load(604,65,235,150)+
      label(132,28,"L₁")+label(412,28,"L₂")+label(270,28,"C₁")+
      label(242,51,"+")+label(298,51,"−")+label(202,48,"A")+label(338,48,"B")+
      label(171,158,"S")+label(296,158,"VD")+label(555,43,"−","signal")+label(555,219,"＋")+label(555,158,"Uₒ");
    return frame(names.cuk,body);
  }
  function diagram(key,closed=false){
    if(key==="ldo")return regulator();
    if(key==="cuk")return cuk(closed);
    if(key==="fsbb")return bridge();
    const common=source(58,65,235,150)+wire('M58 235H604')+ground(292,235)+
      cap(486,65,235,150,"C")+load(604,65,235,150)+
      label(551,45,key==="invert"?"−":"＋","signal")+label(551,158,"Uₒ")+label(551,221,key==="invert"?"＋":"−");
    const buck=key==="buck",boost=key==="boost";
    const left=boost?"inductor":"switch",right=buck?"inductor":"diode";
    const leg=buck?"diode":boost?"switch":"inductor";
    const a=boost?50:46,b=buck?50:46,c=leg==="inductor"?50:46;
    return frame(names[key],common+
      wire('M58 65H'+(172-a)+'M'+(172+a)+' 65H'+(388-b)+'M'+(388+b)+' 65H604M292 65V'+(150-c)+'M292 '+(150+c)+'V235')+
      symbol(172,65,0,left,closed)+symbol(388,65,key==="invert"?180:0,right,closed)+symbol(292,150,buck?-90:90,leg,closed)+
      dot(292,65)+dot(292,235)+label(172,28,boost?"L":"S")+label(388,28,buck?"L":"D")+label(244,158,buck?"VD":boost?"S":"L"));
  }
  function bridge(state){
    let body=source(54,36,282,159)+wire('M54 36H174M438 36H612M54 282H612M174 159H256'+coil+'H438')+
      cap(532,36,282,159,"C")+load(612,36,282,159)+ground(306,282)+
      label(575,23,"＋Uₒ","signal")+label(198,146,"A")+label(415,146,"B")+label(306,119,"L")+
      wire('M269 186H343l-11 -7m11 7-11 7',"signal")+label(305,216,"iL","signal");
    for(const [x,y,n] of [[174,97.5,1],[174,220.5,2],[438,220.5,3],[438,97.5,4]]){
      const on=state?.on.includes(n);
      body+='<g class="'+(on?"conduct":"")+'">'+wire('M'+x+' '+(y-61.5)+'v37.5m0 48v37.5M'+x+' '+(y-24)+(on?'v48':'l-23 44'))+
        dot(x,y-24,5)+dot(x,y+24,5)+label(x+(x===174?-58:42),y+7,"Q"+n)+'</g>';
    }
    for(const x of [174,438])body+=dot(x,159)+dot(x,282);
    if(state){
      const from=state.on.includes(1)?'M54 282V36H174V159':'M174 282V159';
      const to=state.on.includes(4)?'V36H612V282':'V282';
      const loop=from+'H256'+coil+'H438'+to+'Z';
      body+=wire(loop,'flow-base')+wire(loop,'flow');
      if(state.on.includes(3)){
        const capLoop='M532 153V36H612V282H532V165';
        body+=wire(capLoop,'supply')+wire(capLoop,'flow');
      }
    }
    return frame(names.fsbb+(state?"，导通 Q"+state.on.join("、Q"):""),body,328);
  }
  function figure(key){
    return '<figure class="drawing"><div class="drawingTitle">'+names[key]+'</div>'+diagram(key)+
      '<figcaption>'+captions[key]+'</figcaption>'+(key==="fsbb"?'<a href="./fsbb.html">打开 FSBB 交互演示 ↗</a>':'')+'</figure>';
  }
  const tabs=[
    ["volt-second","伏秒平衡"],["amp-second","安秒平衡"],
    ["buck","Buck"],["boost","Boost"],["buck-boost","Buck-Boost"],
    ["cuk","Cuk"],["fsbb","FSBB"],["ldo","LDO"]
  ];
  const switches={
    buck:["输入经 S、L 向负载供电，电感电流上升。","电流从地经 VD、L 续流，电感电流下降。"],
    boost:["输入给 L 储能，C 单独给负载供电。","输入与 L 经 VD 向输出供电。"],
    invert:["输入给 L 储能，负载由电容供电。","L 中的电流向下，经公共地、负载和 VD 续流，输出上端为负。"],
    cuk:["A 点接地，B 点为负。L₁ 储能，C₁ 向 L₂ 和负载放能。","B 点接近地电位。输入经 L₁ 给 C₁ 充电，L₂ 维持负载电流。"]
  };
  function panel(slug){
    const key=slug==="buck-boost"?"invert":slug;
    const menu=tabs.map(([id,name])=>'<a href="#note-'+id+'"'+(id===slug?' aria-current="page"':'')+'>'+name+'</a>').join("");
    const start='<section class="gallery" aria-label="DC-DC 电路"><div class="choice" role="group" aria-label="选择原理或电路">'+menu+'</div>';
    if(slug==="volt-second"||slug==="amp-second")return start+powerLab.deck(slug)+'</section>';
    const controls=switches[key]?'<div class="phase-select" role="group" aria-label="开关状态"><button type="button" aria-pressed="true">S 闭合</button><button type="button" aria-pressed="false">S 断开</button>'+(slug==="buck"?'<button type="button" aria-pressed="false" hidden>零流</button>':"")+'</div>':"";
    return start+'<figure class="drawing"><div class="drawing-head"><div class="drawingTitle">'+names[key]+'</div>'+controls+
      '</div><div class="diagram-slot">'+diagram(key,true)+'</div><figcaption aria-live="polite">'+
      (switches[key]?"VD 截止。"+switches[key][0]:captions[key])+'</figcaption>'+
      (key==="fsbb"?'<a href="./fsbb.html">打开 FSBB 交互演示 ↗</a>':'')+'</figure>'+
      (slug==="buck"?'<figure class="drawing balance"><div class="drawingTitle">开关周期内的电感电压与电流</div><div class="signal-plot"></div></figure>':"")+
      powerLab.controls(slug)+'</section>';
  }
  function bind(article,slug){
    powerLab.mount(article,slug);
    const key=slug==="buck-boost"?"invert":slug;
    if(!switches[key])return;
    const buttons=article.querySelectorAll(".phase-select button");
    buttons.forEach((button,i)=>button.onclick=()=>{
      buttons.forEach((el,j)=>el.setAttribute("aria-pressed",String(j===i)));
      article.querySelector(".diagram-slot").innerHTML=diagram(key,i===2?null:i===0);
      article.querySelector(".drawing figcaption").textContent=i===2?"S 与 VD 均关断，电感电流保持为零，输出电容暂时向负载供电。":(i===0?"VD 截止。":"VD 导通。")+switches[key][i];
    });
  }
  function mount(article,id){
    if(id==="note-commutation")article.querySelector(".lead").insertAdjacentHTML("afterend",figure("fsbb"));
  }
  return {bridge,diagram,panel,bind,tabs,mount};
})();