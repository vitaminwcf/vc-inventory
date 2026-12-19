// Sinusoidal equivalent circuit at 100 kHz. All voltages and currents are RMS.
const wirelessLab=(()=>{
  "use strict";
  const topologies=[
    {id:"SS",p:"S",s:"S",name:"串联 · 串联",en:"Series–Series",mode:"定耦合恒流",
     eq:"I₂ = U₁ / (ωM)",why:"两侧串联电抗分别抵消。原边电压由互感产生的反电动势平衡，因而固定输入和互感时，负载电流由 U₁ 和 ωM 决定。",
     use:"只需两只补偿电容，适合先验证传能链路。轻载或严重错位时，反射电阻可能很小，需核对原边电流。"},
    {id:"SP",p:"S",s:"P",name:"串联 · 并联",en:"Series–Parallel",mode:"设计耦合下恒压",
     eq:"U₂ = (L₂ / M₀) U₁　(k = k₀)",why:"副边电容跨接负载，反射阻抗中含有容性分量。原边串联电容按 L₁ − M₀² / L₂ 设计，才能在设计耦合下抵消剩余电抗。",
     use:"适合耦合较稳定、希望交流端电压随负载变化较小的场合。改变间距后，固定的 C₁ 可能不再匹配。"},
    {id:"PS",p:"P",s:"S",name:"并联 · 串联",en:"Parallel–Series",mode:"原边分流",
     eq:"U₂ = ωM Iₚ　　I₂ = U₂ / R",why:"电流源在 C₁ 和发射线圈支路间分流。副边串联调谐后，线圈电流全部流经负载。式中 Iₚ 是发射线圈电流，不能直接代入源电流。",
     use:"适合分析电流馈电与串联接收。负载改变会影响原边分流和输入相角，需要同时校核并联电容的电流。"},
    {id:"PP",p:"P",s:"P",name:"并联 · 并联",en:"Parallel–Parallel",mode:"两侧分流",
     eq:"I₂ = (M / L₂) Iₚ　　U₂ = I₂ R",why:"副边并联电容与负载分流，副边线圈电流和负载电流不同。原边也有分流，所以即便源电流不变，Iₚ 仍会随工况变化。",
     use:"两侧都要评估环流。若按一个负载调到输入同相，换负载后须重新检查相角和元件应力。"},
    {id:"LCC-S",p:"LCC",s:"S",name:"原边 LCC · 副边串联",en:"Inductor–Capacitor–Capacitor / Series",mode:"定耦合恒压",
     eq:"U₂ = ωM Iₚ = (M / Lf₁) U₁",why:"原边 Lf₁ 与 Cf₁ 调谐后，发射线圈电流 Iₚ = U₁ / (ωLf₁)。副边串联电容抵消线圈电抗，因此感应电压直接落在交流负载上。",
     use:"接收侧只增加一只电容，便于减轻接收端负担。负载变化时电压较稳，但错位使 M 下降，后级仍需留出稳压余量。"},
    {id:"LCC-LCC",p:"LCC",s:"LCC",name:"双边 LCC",en:"Double-Sided Inductor–Capacitor–Capacitor",mode:"定耦合恒流",
     eq:"I₂ = ωM Iₚ / (ωLf₂) = M U₁ / (ωLf₁ Lf₂)",why:"发射线圈电流仍由原边 Lf₁ 决定。副边再加一组 LCC，将感应电压转换成负载电流，电流大小可由两只补偿电感共同设定。",
     use:"可分别选择两侧补偿电感，代价是两侧各有三个补偿元件。负载电阻升高时要校核输出电压，并考虑开路保护。"}
  ];
  const w=2*Math.PI*100e3,L=14e-6,Lf=5.6e-6,X=w*L,Xf=w*Lf,k0=.2,R0=8;
  const cap=x=>1e9/(w*x);
  const fixed=(n,d=2)=>n.toFixed(d);
  // Impedances are [resistance, reactance]. Secondary load and capacitor
  // are reduced before reflecting the loop back to the transmitting coil.
  const add=([a,b],[c,d])=>[a+c,b+d];
  const inv=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)];
  const parallel=(a,b)=>inv(add(inv(a),inv(b)));
  const mag=z=>Math.hypot(...z);
  function secondary(type,R,r){
    const branch=[R,type==="LCC"?Xf:0];
    const shunt=type==="S"?branch:parallel(branch,[0,type==="P"?-X:-Xf]);
    const loop=add(shunt,[r,type==="P"?X:type==="LCC"?Xf:0]);
    return {loop,ratio:mag(shunt)/mag(branch)};
  }
  function primary(sec,k,r){
    const [a,b]=inv(sec.loop),m2=(k*X)**2;
    return [r+m2*a,X+m2*b];
  }
  function solve(t,k,R,r){
    const {p,s}=t;
    const sec=secondary(s,R,r),[a,b]=primary(sec,k,r);
    // C1 is chosen once at the nominal coupling and load, without losses.
    const [a0,b0]=primary(secondary(s,R0,0),k0,0);
    let ip,xc;
    if(p==="LCC"){
      ip=24/Xf;
    }else if(p==="S"){
      xc=b0;
      ip=24/Math.hypot(a,b-xc);
    }else{
      xc=(a0*a0+b0*b0)/b0;
      ip=2/Math.hypot(1-b/xc,a/xc);
    }
    const i=k*X*ip/mag(sec.loop)*sec.ratio,u=i*R;
    return {u,i,ip,power:u*i,c1:xc?cap(xc):null};
  }

  function diagram(t){
    const path=d=>'<path d="'+d+'"/>';
    const label=(x,y,value)=>'<text x="'+x+'" y="'+y+'">'+value+'</text>';
    const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="currentColor" stroke="none"/>';
    function side(kind,right){
      const sign=right?-1:1,x=v=>right?720-v:v,n=right?"₂":"₁";
      const line=(a,b)=>path("M"+x(a)+" 66H"+x(b));
      let body=path("M"+x(32)+(right?" 125":" 132")+"V66M"+x(32)+(right?" 189":" 182")+"V224H"+x(311)+"V185M"+x(311)+" 66V113");
      if(right){
        body+=path("M676 125h24v64h-24Z");
        body+=label(690,104,"R");
      }else{
        body+='<circle cx="32" cy="157" r="25"/>';
        body+=path(kind==="P"?"M32 172v-30m-8 9 8-9 8 9":"M15 157q8-23 17 0t17 0");
        body+=label(33,104,kind==="P"?"Iₛ":"U₁");
      }
      const mainCoil=path("M"+x(311)+" 113"+("q"+(-sign*34)+" 9 0 18").repeat(4));
      body+=dot(x(311),95)+label(x(258),159,"L"+n);
      let parts="";
      if(kind==="LCC"){
        body+=line(32,74)+line(146,231)+line(247,311);
        parts+=path("M"+x(74)+" 66"+("q"+(sign*9)+" -32 "+(sign*18)+" 0").repeat(4));
        parts+=label(x(110),29,"Lf"+n);
      }else if(kind==="S"){
        body+=line(32,231)+line(247,311);
      }else body+=line(32,311);
      if(kind!=="P"){
        parts+=path("M"+x(231)+" 47v38M"+x(247)+" 47v38");
        parts+=label(x(239),29,(kind==="LCC"?"Cs":"C")+n);
      }
      if(kind!=="S"){
        const q=x(178);
        body+=dot(q,66)+dot(q,224)+path("M"+q+" 66V140M"+q+" 156V224");
        parts+=path("M"+(q-21)+" 140h42M"+(q-21)+" 156h42");
        parts+=label(x(121),155,(kind==="LCC"?"Cf":"C")+n);
      }
      return body+'<g class="wp-tank">'+parts+'</g><g class="wp-magnet">'+mainCoil+'</g>';
    }
    return '<svg class="wp-circuit" viewBox="0 0 720 266" role="img" aria-label="'+t.id+' 补偿电路，'+t.name+'，互感 M 耦合两侧线圈">'+
      side(t.p,false)+side(t.s,true)+'<g class="wp-magnet">'+label(360,129,"M")+
      '<path d="M332 149h56m-8-7 8 7-8 7m-40-14-8 7 8 7" stroke-width="2"/></g>'+
      label(173,258,"发射端")+label(547,258,"接收端")+'</svg>';
  }

  const drive=t=>t.p==="P"?"2 A 电流源":"24 V 电压源";
  function values(t,m){
    const lc="Lf = 5.6 μH，Cf = "+fixed(cap(Xf),1)+" nF，Cs = "+fixed(cap(X-Xf),1)+" nF";
    return (t.p==="LCC"?"原边 "+lc:"原边 C₁ = "+fixed(m.c1,1)+" nF")+"<br>"+
      (t.s==="LCC"?"副边 "+lc:"副边 C₂ = "+fixed(cap(X),1)+" nF");
  }
  function render(){
    return '<section class="wp" aria-label="补偿网络交互对比">'+
      '<div class="wp-tabs" role="group" aria-label="切换拓扑">'+topologies.map(t=>'<button type="button" data-wp="'+t.id+'">'+t.id+'</button>').join("")+'</div>'+
      '<div class="wp-panel"><div class="wp-head"><strong></strong><span></span></div>'+
      '<div class="wp-diagram"></div><div class="wp-formula"></div>'+
      '<div class="wp-given"></div>'+
      '<div class="wp-controls"><label>耦合系数 k <output for="wp-k"></output><input id="wp-k" type="range" min=".1" max=".4" step=".01" value=".2"></label>'+
      '<label>交流负载 R <output for="wp-r"></output><input id="wp-r" type="range" min="4" max="20" step=".5" value="8"></label></div>'+
      '<div class="wp-switch"><label><input id="wp-loss" type="checkbox">每只线圈串入 0.15 Ω</label><button type="button">重置参数 ↺</button></div>'+
      '<div class="wp-meters" aria-live="polite"></div></div>'+
      '<div class="wp-hint"></div>'+
      '<h2>六种拓扑对照</h2><p class="wp-small">整张表共用上面的耦合系数与负载。点击名称查看对应电路。激励类型不同，输出大小不能用来比较效率。</p>'+
      '<div class="wp-table"><table aria-label="六种拓扑的交流输出"><thead><tr><th>拓扑</th><th>激励</th><th>U₂ / V</th><th>I₂ / A</th><th>补偿件</th></tr></thead><tbody>'+
      topologies.map(t=>'<tr><th scope="row"><button type="button" data-wp="'+t.id+'">'+t.id+'<small>'+t.mode+'</small></button></th><td>'+(t.p==="P"?"2 A":"24 V")+'</td><td></td><td></td><td>'+(t.p==="LCC"?(t.s==="LCC"?6:4):2)+'</td></tr>').join("")+
      '</tbody></table></div><p class="wp-small">补偿件只计额外的电感与电容。表中 U₂ 和 I₂ 均为交流负载端基波有效值。</p>'+
      '<h2>对照电路读公式</h2><div class="wp-reading"></div></section>';
  }
  function bind(article){
    const root=article.querySelector(".wp"),q=s=>root.querySelector(s);
    const k=q("#wp-k"),R=q("#wp-r"),loss=q("#wp-loss");
    const buttons=root.querySelectorAll("[data-wp]"),rows=root.querySelectorAll("tbody tr");
    const displays=root.querySelectorAll(".wp-controls output");
    let active;
    function update(){
      const coupling=+k.value,load=+R.value;
      const models=topologies.map(t=>solve(t,coupling,load,loss.checked ? .15 : 0));
      displays[0].textContent=coupling.toFixed(2);
      displays[1].textContent=load+" Ω";
      rows.forEach((row,i)=>{
        const cells=row.querySelectorAll("td");
        cells[1].textContent=fixed(models[i].u);
        cells[2].textContent=fixed(models[i].i);
        row.classList.toggle("wp-selected",topologies[i]===active);
      });
      const m=models[topologies.indexOf(active)];
      q(".wp-meters").innerHTML=[["互感 M",fixed(14*coupling)+" μH"],["负载电压 U₂",fixed(m.u)+" V"],["负载电流 I₂",fixed(m.i)+" A"],["负载功率",fixed(m.power,1)+" W"]].map(([l,v])=>'<div>'+l+'<b>'+v+'</b></div>').join("");
      q(".wp-given").textContent="100 kHz · L₁ = L₂ = 14 μH · "+(loss.checked?"含线圈铜阻":"理想基波模型");
      const guide={
        SS:"保持耦合不变，调大 R。观察 I₂ 和 U₂ 哪一个保持不变。再减小 k，留意理想模型中电流反而升高的现象。",
        SP:"先把 k 设为 0.20，再改变 R。接着把 k 降到 0.10，重复同样的操作，看看原来的恒压条件还成立吗？",
        PS:"源电流固定为 2 A，此时发射线圈电流为 "+fixed(m.ip)+" A。调节 R，观察并联支路的电流变化。",
        PP:"源电流固定为 2 A，此时发射线圈电流为 "+fixed(m.ip)+" A。比较 PS 和 PP，留意副边并联支路对 I₂ 的影响。",
        "LCC-S":"先调节 R，观察 U₂。再将 k 从 0.20 降至 0.10，理想输出会从 12 V 降到 6 V。",
        "LCC-LCC":"保持 k 不变，调大 R。对照 LCC-S 那一行，看看两种电路各自维持了哪个量。"
      };
      const detuned=active.id==="SP" && Math.abs(coupling-k0)>1e-6;
      q(".wp-hint").textContent=loss.checked?"已计入两只线圈的铜阻，读数来自含损耗的等效电路。关闭铜阻可与理想公式对照。":
        detuned?"当前互感偏离设计值，C₁ 没有随之重调。表中使用实际互感计算，不能直接套用设计点恒压公式。":guide[active.id];
    }
    function choose(t){
      active=t;
      buttons.forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.wp===t.id)));
      q(".wp-head strong").textContent=t.name;
      q(".wp-head span").textContent=drive(t);
      q(".wp-diagram").innerHTML=diagram(t);
      q(".wp-formula").textContent="理想关系　"+t.eq;
      q(".wp-reading").innerHTML='<h3>'+t.id+'（'+t.en+'）</h3><p>'+t.why+'</p>'+
        '<div class="wp-caps">'+values(t,solve(t,k0,R0,0))+'</div><p>'+t.use+'</p>'+
        '<a href="#note-'+(t.p==="LCC"?"lcc":"compensation")+'">查看'+(t.p==="LCC"?" LCC 增益":"基础补偿")+'推导 →</a>';
      update();
    }
    buttons.forEach(btn=>btn.onclick=()=>{
      choose(topologies.find(t=>t.id===btn.dataset.wp));
      if(btn.closest("table")){
        q(".wp-tabs [aria-pressed=true]").focus({preventScroll:true});
        root.scrollIntoView({block:"start"});
      }
    });
    k.oninput=R.oninput=loss.onchange=update;
    q(".wp-switch button").onclick=()=>{k.value=k0;R.value=R0;loss.checked=false;update()};
    choose(topologies[4]);
  }
  const entry=`<a class="wp-entry" href="#note-topologies">
    <div><strong>拓扑对比<span>↗</span></strong><small>SS · SP · PS · PP · LCC-S · LCC-LCC</small><small>改变耦合和负载，比较六种电路的输出</small></div>
    <svg viewBox="0 0 180 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.5">
      <path d="M9 32H23V16H40M49 16H69V26q-21 6 0 12q-21 6 0 12q-21 6 0 12q-21 6 0 12V84H23V68H9M40 6v20M49 6v20" stroke="var(--accent)"/>
      <path d="M111 26V16H158V45M111 26q21 6 0 12q21 6 0 12q21 6 0 12q21 6 0 12V84H158V55M146 45h24M146 55h24"/>
      <path d="M82 36v28M98 36v28" stroke-dasharray="3 6" opacity=".7"/>
    </svg></a>`;
  const notes=`<h2>选型先看接收端</h2>
    <p>如果接收端希望少放元件，又要给后级降压电路供电，可以先看 LCC-S。若希望在固定耦合下让负载电流更稳定，对照 SS 和 LCC-LCC。改变耦合时，前者的理想电流与 M 成反比，后者与 M 成正比。</p>
    <p>恒压、恒流描述的是输入和耦合固定时，负载变化对交流输出的影响。实际充电还要考虑整流、滤波和闭环控制。计算采用理想源，弱耦合下的高电压、大电流反映模型缺少限流与损耗，不能当作额定能力。</p>
    <details class="wp-notes"><summary>调谐条件与计算方法</summary>
    <p>采用基波近似 FHA（First Harmonic Approximation）。原边和副边依次标记为 S（Series，串联）或 P（Parallel，并联）。LCC（Inductor–Capacitor–Capacitor）由一只补偿电感和两只补偿电容组成。R 代表整流器前的等效交流电阻。Iₚ 是发射线圈电流，I₂ 是负载电流。</p>
    <p>设计点为 k₀ = 0.20、R₀ = 8 Ω。ω = 2πf，M = k√(L₁L₂)，M₀ = 2.8 μH。SS、SP 和两种 LCC 方案采用 24 V 基波电压源，PS、PP 采用 2 A 基波电流源。所有补偿值按无损设计点计算，拖动滑杆时不重新调谐。</p>
    <p>基础四种拓扑的副边均取 C₂ = 1/(ω²L₂)。副边串联时，Z₂ = r + jωL₂ + 1/(jωC₂) + R。并联时，将最后两项替换成 1/(1/R + jωC₂)。原边线圈支路阻抗 Zₚ = r + jωL₁ + (ωM)²/Z₂。r 是每只线圈的串联电阻，默认取零。</p>
    <p>令设计点 Zₚ = a + jb。原边串联时抵消阻抗虚部，C₁ = 1/(ωb)。原边并联时抵消导纳虚部，C₁ = b/[ω(a² + b²)]。调节负载后，PS、PP 的原边未必保持零相位角。</p>
    <p>每个 LCC 侧按 Cf = 1/(ω²Lf)、Cs = 1/[ω²(L − Lf)] 调谐。双边 LCC 的副边由线圈向负载依次为串联 Cs₂、并联 Cf₂、串联 Lf₂。勾选铜阻后仍按复阻抗求解，只计两只耦合线圈的电阻，补偿件与电源保持理想。</p></details>
    <details class="wp-notes"><summary>参考资料与延伸阅读</summary>
    <p>郑广策《感应式无线电能传输系统的建模与控制》（2024），图 1-5、图 1-6 及第 2.2 节。对照基础接法、高阶补偿与双边 LCC 的交流等效模型。</p>
    <p>Wang、Covic 与 Stielau，Power Transfer Capability and Bifurcation Phenomena of Loosely Coupled Inductive Power Transfer Systems（2004），图 2 和表 I。对照四种补偿网络的反射阻抗和设计点。</p>
    <p>Erickson 与 Maksimović，Fundamentals of Power Electronics（第 3 版），谐振变换器的正弦近似。另见<a href="https://chrismi.sdsu.edu/publications/090.pdf#page=7">四种基础补偿电路图 7</a>。</p>
    <p>延伸阅读可从 Budhia 等的单面磁耦合器研究、Yang 等的主动信标定位研究和 Cheng 等的主动整流延迟补偿研究入手。分别对照<a href="#note-coupling">线圈与位置</a>和<a href="#note-feedback">整流与调节</a>。</p></details>`;
  return {entry,notes,render,bind,solve,topologies,diagram};
})();
