"use strict";

// A stream read may contain part of a frame or many frames. Decode before
// display throttling and keep transmission, demonstration and acquisition separate.
(() => {
  const $ = id => document.getElementById(id);
  const colors = ["#65ddff","#ba9fff","#ffbf80","#ec98ca","#729cff","#a6e67a","#ff9080","#70f6bd"];
  const capacity = 4096;
  const channels = colors.length;
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  class Samples {
    constructor() {
      this.frames = new Array(capacity);
      this.total = this.width = this.invalid = 0;
    }
    push(frame) {
      if (!frame.length || frame.length > channels ||
          !frame.every(n => Number.isFinite(n) && Math.abs(n) <= 1e100)) {
        this.invalid++;
        return;
      }
      this.width = Math.max(this.width,frame.length);
      this.frames[this.total % capacity] = frame;
      this.total++;
    }
    get first() { return Math.max(0,this.total-capacity); }
    at(index) { return this.frames[index % capacity]; }
    snapshot() {
      const copy = Object.assign(new Samples(),this);
      copy.frames = this.frames.slice();
      return copy;
    }
  }

  function textStream(data) {
    const buf = new Uint8Array(1024);
    const decoder = new TextDecoder();
    let size = 0;
    function line() {
      if (size > buf.length) { data.invalid++; return; }
      let s = decoder.decode(buf.subarray(0,size)).trim();
      if (!s) return;
      const colon = s.indexOf(":");
      if (colon >= 0) {
        if (s.slice(0,colon).trim().toLowerCase() === "image") { data.invalid++; return; }
        s = s.slice(colon+1).trim();
      }
      const parts = s.split(",");
      if (parts.length > channels || !parts.every(p => numeric.test(p.trim()))) {
        data.invalid++;
        return;
      }
      data.push(parts.map(Number));
    }
    return bytes => {
      for (const byte of bytes) {
        if (byte === 10) { line(); size = 0; }
        else if (size < buf.length) buf[size++] = byte;
        else size = buf.length + 1;
      }
    };
  }

  function floatStream(data) {
    const raw = new Uint8Array(4*channels+4);
    const view = new DataView(raw.buffer);
    let size = 0, tail = 0;
    return bytes => {
      for (const byte of bytes) {
        tail = (tail << 8) | byte;
        if (size < raw.length) raw[size] = byte;
        size = Math.min(size+1,raw.length+1);
        // The marker can straddle reads. A corrupt frame is skipped up to its marker.
        if (tail !== 0x0000807f || size < 4) continue;
        if (size >= 8 && size <= raw.length && size % 4 === 0) {
          const frame = [];
          for (let offset=0;offset<size-4;offset+=4) frame.push(view.getFloat32(offset,true));
          data.push(frame);
        } else data.invalid++;
        tail = size = 0;
      }
    };
  }

  const canvas = $("traces");
  const ctx = canvas.getContext("2d");
  const muted = new Set();
  let inputs, feedText, feedBinary, frozen, example, timer;
  let shown=false, active=false, cursor=null, geometry=null, pending=0;
  const series = () => frozen || example || inputs[$("protocol").value];
  function reset() {
    inputs = {text:new Samples(),binary:new Samples()};
    feedText = textStream(inputs.text);
    feedBinary = floatStream(inputs.binary);
    resetView();
  }
  function resetView() {
    frozen=null;
    cursor=null;
    muted.clear();
    $("offset").value = 0;
    $("hold").textContent="暂停波形";
    $("hold").setAttribute("aria-pressed","false");
    schedule();
  }
  function schedule() {
    if (!shown || pending) return;
    pending = setTimeout(() => {
      pending=0;
      if (shown) draw();
    },40);
  }
  function toggleView(wave) {
    shown=wave;
    if (!wave && example) stopExample();
    for (const id of ["wave","waveTools","waveActions"]) $(id).hidden=!wave;
    for (const id of ["screen","logTools","logActions","trim"]) $(id).hidden=wave;
    $("waveView").setAttribute("aria-pressed",String(wave));
    $("logView").setAttribute("aria-pressed",String(!wave));
    if (wave) draw();
    else refresh();
  }
  function stopExample() {
    clearInterval(timer);
    example=null;
    $("demo").textContent="演示波形";
    $("demo").setAttribute("aria-pressed","false");
    $("protocol").disabled=false;
    resetView();
  }
  function simulate(count) {
    for (let n=0;n<count;n++) {
      const t=example.total*Math.PI/60;
      example.push([Math.sin(t),0.68*Math.sin(t-Math.PI/3),0.43*Math.cos(2*t)]);
    }
    if (!frozen) schedule();
  }
  $("demo").onclick=()=>{
    if (active) return;
    if (example) { stopExample(); return; }
    example=new Samples();
    $("demo").textContent="结束演示";
    $("demo").setAttribute("aria-pressed","true");
    $("protocol").disabled=true;
    resetView();
    simulate(300);
    timer=setInterval(()=>simulate(3),50);
  };
  $("hold").onclick=()=>{
    if (frozen) frozen=null;
    else frozen=series().snapshot();
    cursor=null;
    $("hold").textContent=frozen?"继续波形":"暂停波形";
    $("hold").setAttribute("aria-pressed",String(Boolean(frozen)));
    $("offset").value=0;
    draw(true);
  };
  $("resetData").onclick=()=>{ if (!example) reset(); };
  $("logView").onclick=()=>toggleView(false);
  $("waveView").onclick=()=>toggleView(true);
  $("protocol").onchange=resetView;
  $("span").onchange=()=>{cursor=null;draw(true)};
  $("offset").oninput=()=>{cursor=null;draw()};
  $("saveData").onclick=()=>{
    const data=series();
    if (!data.total) return;
    const lines=["sample,"+Array.from({length:data.width},(_,i)=>"CH"+i).join(",")];
    for (let n=data.first;n<data.total;n++) {
      const row=data.at(n);
      lines.push((n+1)+","+Array.from({length:data.width},(_,i)=>row[i]??"").join(","));
    }
    const url=URL.createObjectURL(new Blob(["\uFEFF",lines.join("\r\n")],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");
    a.download=(example?"volt-demo-":"volt-samples-")+Date.now()+".csv";
    a.href=url;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  };

  function fmt(v) {
    if (v===undefined) return "—";
    return String(Number(v.toPrecision(5)));
  }
  function legend(data,index) {
    const box=$("channels");
    if (box.children.length!==data.width) {
      box.replaceChildren();
      for (let i=0;i<data.width;i++) {
        const label=document.createElement("label");
        label.style.setProperty("--trace",colors[i]);
        const check=document.createElement("input");
        check.type="checkbox";
        check.setAttribute("aria-label","显示 CH"+i);
        check.onchange=()=>{
          if (check.checked) muted.delete(i);
          else muted.add(i);
          draw();
        };
        label.append(check,"CH"+i,document.createElement("output"));
        box.append(label);
      }
    }
    for (let i=0;i<data.width;i++) {
      const item=box.children[i];
      item.firstElementChild.checked=!muted.has(i);
      item.lastElementChild.textContent=fmt(data.at(index)[i]);
    }
  }

  function draw(toEnd=false) {
    if(!shown) return;
    const data=series();
    const span=Number($("span").value);
    const available=data.total-data.first;
    const travel=Math.max(0,available-span);
    $("historyBar").hidden=!frozen || !travel;
    $("offset").max=travel;
    if (toEnd || !frozen) $("offset").value=travel;
    const start=data.first+(frozen?Math.min(travel,Number($("offset").value)):travel);
    const end=Math.min(start+span,data.total);
    const selected=cursor===null ? end-1 : Math.min(end-1, Math.max(start,start+Math.round(cursor*(span-1))));
    $("hold").disabled=!available;
    $("saveData").disabled=!available;
    $("resetData").disabled=!!example || !(available || data.invalid);
    const status=example?"演示数据":active?"串口接收":"未连接";
    $("traceInfo").textContent=status+(frozen?" · 已暂停":"")+" · "+data.width+" 路 · "+
      (cursor!==null && available?"读数 #"+(selected+1):data.total+" 点")+
      (data.invalid?" · 跳过 "+data.invalid+" 帧":"");
    legend(data,selected);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    const visible=Array.from({length:data.width},(_,i)=>i).filter(i=>!muted.has(i));
    let lo=Infinity,hi=-Infinity;
    for (let n=start;n<end;n++) for (const c of visible) {
      const v=data.at(n)[c];
      if (v!==undefined) {lo=Math.min(lo,v);hi=Math.max(hi,v)}
    }
    const hint=$("waveHint");
    hint.hidden=Number.isFinite(lo);
    if(!hint.hidden) {
      hint.textContent=available ? "请勾选当前有数据的通道" :
        ($("protocol").value==="binary"?"等待小端 Float32 数据\n每帧以 00 00 80 7F 结束":"等待串口数值，每行一组\n例如 3.30,1.25,0.86 后加换行");
      lo=-1;hi=1;
    }
    const pad=(hi-lo)*.10 || Math.abs(hi)*.1 || 1;
    lo-=pad;hi+=pad;
    ctx.font="12px Consolas, monospace";
    ctx.textBaseline="middle";
    const labels=Array.from({length:5},(_,i)=>fmt(hi-(hi-lo)*i/4));
    const left=Math.max(42,...labels.map(s=>ctx.measureText(s).width+12));
    const right=w-14,top=14,bottom=h-29;
    geometry={left,right,span,start,end};
    const x=n=>left+(n-start)/(span-1)*(right-left);
    const y=v=>top+(hi-v)/(hi-lo)*(bottom-top);
    function rule(x1,y1,x2,y2,color) {
      ctx.strokeStyle=color;
      ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    ctx.fillStyle="#b9c1dd";
    ctx.textAlign="right";
    for(let i=0;i<=8;i++){
      const py=top+(bottom-top)*i/8;
      rule(left,py,right,py,i%2?"#1a1e35":"#2b3050");
      if(i%2===0) ctx.fillText(labels[i/2],left-8,py);
    }
    const divisions=w<480?4:8;
    for(let i=0;i<=divisions;i++){
      const n=start+Math.round(i*(span-1)/divisions);
      const px=x(n);
      rule(px,top,px,bottom,"#252940");
      ctx.textAlign=i===0?"left":i===divisions?"right":"center";
      if(i%2===0)ctx.fillText("#"+(n+1),px,bottom+17);
    }
    if (lo<0 && hi>0) rule(left,y(0),right,y(0),"#545b82");
    ctx.lineJoin="round";
    ctx.lineCap="round";
    for (const c of visible) {
      ctx.strokeStyle=ctx.fillStyle=colors[c];
      ctx.lineWidth=1.8;
      ctx.beginPath();
      let connected=false;
      for (let n=start;n<end;n++) {
        const v=data.at(n)[c];
        if(v===undefined){connected=false;continue}
        if(connected) ctx.lineTo(x(n),y(v));
        else {ctx.moveTo(x(n),y(v));ctx.fillRect(x(n)-1.5,y(v)-1.5,3,3)}
        connected=true;
      }
      ctx.stroke();
    }
    if (cursor!==null && available) rule(x(selected),top,x(selected),bottom,"#cadbed99");
    if (available) for (const c of visible) {
      const v=data.at(selected)[c];
      if (v===undefined) continue;
      ctx.beginPath();
      ctx.fillStyle=colors[c];
      ctx.arc(x(selected),y(v),3.4,0,2*Math.PI);
      ctx.fill();
    }
  }
  canvas.onpointerdown=canvas.onpointermove=e=>{
    if(!geometry) return;
    const {left,right}=geometry;
    cursor=Math.max(0,Math.min(1,(e.clientX-canvas.getBoundingClientRect().left-left)/(right-left)));
    schedule();
  };
  canvas.onpointerleave=canvas.onblur=()=>{cursor=null;schedule()};
  canvas.onkeydown=e=>{
    if(!geometry || !["ArrowLeft","ArrowRight","Escape"].includes(e.key)) return;
    e.preventDefault();
    const {span,start,end}=geometry;
    const last=(end-start-1)/(span-1);
    cursor=e.key==="Escape"?null:Math.max(0, Math.min(last,(cursor??last)+(e.key==="ArrowLeft"?-1:1)/(span-1)));
    schedule();
  };
  window.addEventListener("resize",schedule);
  if(window.ResizeObserver) new ResizeObserver(schedule).observe(canvas);
  window.addEventListener("pagehide",()=>{if(example)stopExample()});
  window.voltScope={
    receive(bytes) {
      feedText(bytes);
      feedBinary(bytes);
      if (!frozen) schedule();
    },
    connection(state) {
      active=state!=="idle";
      $("demo").hidden=active;
      if (active && example) stopExample();
      if (state==="connected") reset();
      schedule();
    }
  };
  reset();
  if(location.hash==="#wave") toggleView(true);
})();
