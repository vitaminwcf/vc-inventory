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
  function symbol(x,y,angle,type){
    const shape={
      diode:'M-46 0H-16M-16 -17V17L16 0ZM16 -17V17M16 0H46',
      switch:'M-46 0H-26M-26 0L20 -22M26 0H46',
      inductor:'M-50 0'+coil
    };
    return '<g transform="translate('+x+' '+y+') rotate('+angle+')">'+wire(shape[type])+
      (type==="switch"?dot(-26,0,5)+dot(26,0,5):"")+'</g>';
  }
  const names={buck:"Buck 降压",boost:"Boost 升压",invert:"反相 Buck-Boost",fsbb:"四开关 Buck-Boost",ldo:"LDO 线性稳压"};
  const captions={
    buck:"S 闭合时电流从输入经 L 到达输出。S 断开后，电流从地经 D 回到 L 左端，方向保持不变。",
    boost:"S 闭合时电感储能，C 给负载供电。S 断开时，输入和电感经 D 一起向输出供电。",
    invert:"输出上端相对公共地为负。S 闭合时 L 储能，断开后电流从公共地经负载、D、L 返回公共地。",
    fsbb:"Q1、Q2 构成左半桥，Q4、Q3 构成右半桥。图中用理想开关表示功率管，电感电流参考方向为 A → B。",
    ldo:"固定输出 LDO 的典型接法。调整管工作在线性调节状态，输入和输出电容按芯片手册选择。"
  };
  function diagram(key){
    if(key==="fsbb")return bridge();
    const common=source(58,65,235,150)+wire('M58 235H604')+ground(292,235)+
      cap(486,65,235,150,key==="ldo"?"Cₒ":"C")+load(604,65,235,150)+
      label(551,45,key==="invert"?"−Uₒ":"＋Uₒ","signal")+label(551,221,key==="invert"?"＋":"−");
    if(key==="ldo")return frame(names[key],common+wire('M58 65H219M369 65H604M292 111V235')+
      '<rect x="219" y="21" width="150" height="90" rx="8"/>'+
      label(294,72,"LDO")+label(334,144,"GND")+cap(156,65,235,150,"Cᵢ")+dot(292,235));
    const buck=key==="buck",boost=key==="boost";
    const left=boost?"inductor":"switch",right=buck?"inductor":"diode";
    const leg=buck?"diode":boost?"switch":"inductor";
    const a=boost?50:46,b=buck?50:46,c=leg==="inductor"?50:46;
    return frame(names[key],common+
      wire('M58 65H'+(172-a)+'M'+(172+a)+' 65H'+(388-b)+'M'+(388+b)+' 65H604M292 65V'+(150-c)+'M292 '+(150+c)+'V235')+
      symbol(172,65,0,left)+symbol(388,65,key==="invert"?180:0,right)+symbol(292,150,buck?-90:90,leg)+
      dot(292,65)+dot(292,235)+label(172,28,boost?"L":"S")+label(388,28,buck?"L":"D")+label(250,158,buck?"D":boost?"S":"L"));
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
  function gallery(article){
    const block=document.createElement("section");
    block.className="gallery";
    block.innerHTML='<div class="choice" role="group" aria-label="选择电路">'+["Buck","Boost","反相升降压","FSBB","LDO"].map(s=>'<button type="button">'+s+'</button>').join("")+'</div><div class="diagram-slot"></div>';
    const buttons=block.querySelectorAll("button");
    function select(i){
      buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
      block.querySelector(".diagram-slot").innerHTML=figure(Object.keys(names)[i]);
    }
    buttons.forEach((b,i)=>b.onclick=()=>select(i));
    select(0);
    article.querySelector("h1").after(block);
  }
  function mount(article,id){
    const slug=id.slice(5);
    const insert=(where,key)=>where.insertAdjacentHTML("afterend",figure(key));
    if(slug==="fsbb"){
      const heads=article.querySelectorAll("h2");
      insert(heads[0],"invert");
      insert(heads[1],"fsbb");
    }else if(["buck","boost","ldo","commutation"].includes(slug)){
      insert(article.querySelector(".lead"),slug==="commutation"?"fsbb":slug);
    }
  }
  return {bridge,diagram,gallery,mount};
})();