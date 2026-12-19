// Interactive communication lessons. All inputs are local examples.
const protocolLab=(()=>{
const cyan="var(--current)", violet="var(--voltage)", amber="var(--reference)", pale="#cbd3ec";
const bits=(n,len=8)=>Array.from(n.toString(2).padStart(len,"0"),Number);
const hex=(n,len=2)=>"0x"+n.toString(16).toUpperCase().padStart(len,"0");
const round=(n,d=2)=>Number(n.toFixed(d));
const range=(title,value,min,max,unit="",step=1,format=null)=>({title,value,min,max,unit,step,format});
const pick=(title,items,value=0)=>({title,items,value});
const byte=()=>range("发送字节",83,0,255,"",1,n=>hex(n));
const baud=()=>pick("波特率",[9600,19200,38400,57600,115200],4);
const svg=(height,body,label)=>'<svg role="img" aria-label="'+label+'" viewBox="0 0 600 '+height+'">'+body+'</svg>';
const line=(path,stroke=pale,width=2.5)=>'<path d="'+path+'" stroke="'+stroke+'" stroke-width="'+width+'" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
const dot=(x,y,c=cyan,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const txt=(x,y,s,c=pale,size=19)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+size+'">'+s+'</text>';
// One row per signal. Change points are measured in fractions of a bit cell.
function scope(labels,rows,caption,focus=-1){
  const step=505/labels.length, left=80, height=rows.length*64+48;
  let g="";
  for(let i=0;i<=labels.length;i++){
    const x=left+i*step;
    g+=line("M"+x+" 6V"+(height-36),"#b8e1ff28",1);
    if(i===focus)g+='<rect x="'+x+'" y="4" width="'+step+'" height="'+(height-36)+'" fill="#ffbb5526"/>';
    if(i<labels.length)g+=txt(x+step/2,height-10,labels[i],i===focus?amber:pale,Math.min(19,step*.56));
  }
  rows.forEach(([name,values,offset=0,sample,sampleSpan],i)=>{
    const c=[cyan,violet,amber][i], y=22+i*64, w=505/values.length;
    const level=v=>y+(v?0:32);
    let p="M"+left+" "+level(values[0]);
    values.forEach((v,k)=>{if(k)p+="H"+(left+(k+offset)*w)+"V"+level(v)});
    g+=txt(35,y+22,name,c,18)+line(p+"H585",c,3);
    if(sample!=null)values.forEach((v,k)=>{
      if(!sampleSpan||(k>=sampleSpan[0]&&k<sampleSpan[1]))g+=dot(left+(k+sample)*w,level(v),amber,4.6);
    });
  });
  return svg(height,g,caption);
}
function flow(items,active=0){
  return '<div class="bus-flow">'+items.map((s,i)=>'<span'+(i===active?' class="lit"':'')+'>'+s+'</span>').join("")+'</div>';
}
function bars(rows){
  return '<div class="bus-bars">'+rows.map(([label,n,max,value])=>'<div><span>'+label+'</span><i><b style="width:'+Math.max(0,Math.min(n/max*100,100))+'%"></b></i><strong>'+value+'</strong></div>').join("")+'</div>';
}
const modules=[];
function add(id,tab,title,lead,controls,model,...paragraphs){
  const body=paragraphs.map(x=>x.startsWith("=")?'<div class="formula">'+x.slice(1)+'</div>':x.startsWith("#")?'<h3>'+x.slice(1)+'</h3>':'<p>'+x+'</p>').join("");
  modules.push({id,tab,title,lead,controls,model,body});
}

const serialModes=["UART 异步","USART 异步","USART 同步"];
add("uart","UART","UART 与 USART 怎样确定采样时刻？","切换三种模式，观察同一个字节的发送时序。金色圆点标出 8 个数据位的理想采样时刻。",
 [byte(),baud(),pick("校验",["无校验","偶校验","奇校验"]),pick("时钟空闲电平",["低电平","高电平"]),range("采样率",4000,500,10000," 次/秒",500)],
 (n,b,parityMode,idle,f,mode=0)=>{
  // STM32F0 synchronous master example: 8 data bits, no parity, last clock enabled.
  const sync=mode===2,p=sync?0:parityMode;
  const data=bits(n).reverse(),parity=data.reduce((x,y)=>x^y,p===2?1:0);
  const frame=[0,...data,...(p?[parity]:[]),1],capacity=Math.floor(b/frame.length/2);
  const tx=[1,...frame,1], labels=["闲","起",...data,...(p?["校"]:[]),"停","闲"];
  const rows=[["TX",tx,0,.5,[2,10]]];
  if(sync)rows.push(["CK",tx.flatMap((_,i)=>i>=2&&i<10?[idle,1-idle]:[idle,idle])]);
  const timing=sync?"同步主机在 8 个数据位期间输出 8 个时钟脉冲，接收端在"+(idle?"下降沿":"上升沿")+"采样。本例固定无校验。":
    (mode===1?"USART 处于异步模式，时序与 UART 相同。":"接收端检测起始位后，用本地时钟定位各位中心。")+(p?"校验位为 "+parity+"。":"");
  return [scope(labels,rows,serialModes[mode]+"，从低位开始发送 "+hex(n)+(sync?"，时钟与数据对齐":"，无时钟线")),
    ["帧长度",frame.length+" 位","每帧用时",round(1e6*frame.length/b)+" μs","采样上限",capacity+" 次/秒"],
    timing+"每次采样传两字节，需 "+2*f+" 字节/秒。"+(capacity>=f?"理论带宽足够，实际还要预留包头和间隔。":"已超出串口带宽，试试降低采样率或提高波特率。")];
 },
 "#异步模式 · 从起始位开始计时",
 "UART（Universal Asynchronous Receiver/Transmitter，通用异步收发器）不传时钟线。两端约定相同的波特率、数据位、校验和停止位。TX（Transmit，发送）接对方的 RX（Receive，接收），单端连接还要共用参考地并核对电平。",
 "USART（Universal Synchronous/Asynchronous Receiver/Transmitter，通用同步异步收发器）也能用异步模式。试着在前两个选项间切换，波形完全相同。线路空闲为高，起始位拉低，8 位数据从最低位发出，最后用一个高电平停止位收尾。",
 "=每帧时间 = (1 + 8 + 校验位数 + 1) / 波特率<br>115200 波特、无校验时，每秒最多发送 11520 字节。",
 "#USART 同步模式 · 跟着时钟读数",
 "切到同步模式，紫色的 CK（Clock，时钟）由主机输出。以 STM32F0 的同步主机为例，启用最后一位时钟，设置 8 位数据、无校验、1 位停止位。起始位和停止位期间时钟保持空闲，所以一帧占 10 个位时间，只有 8 个时钟脉冲。",
 "本例约定在每个数据位的第一个时钟边沿采样。将时钟空闲电平从低改为高，采样沿会从上升沿变为下降沿，字节内容保持不变。实际连接时先核对双方的时钟极性和相位。",
 "#开发板接电脑，选哪一种？",
 "使用常见的 USB（Universal Serial Bus，通用串行总线）转串口模块时，即使开发板引脚标着 USART，也通常选择异步模式。若外设手册要求主机提供同步时钟，再核对芯片是否支持同步模式，并连接时钟引脚。",
 "#从采样到串口助手",
 "ADC（Analog-to-Digital Converter，模数转换器）采集 12 位数据，若每个码用两字节传输，理论上限是 5760 次/秒。若把结果打印成数字字符串再加换行，所需字节数会增加。可先用固定字节做回显，再用<a href='./serial.html'>串口助手</a>核对原始数据。",
 "轮询需要处理器反复查看接收状态，中断在事件到来时通知程序。连续采样可用 DMA（Direct Memory Access，直接内存访问）批量搬运。空闲事件能提示线路暂停，消息边界仍要按长度或分隔符识别。以 STM32 的 HAL（Hardware Abstraction Layer，硬件抽象层）为例，使用 HAL_UARTEx_ReceiveToIdle_DMA 时，半满、传输完成和空闲都可能触发接收事件。要根据事件类型和已处理位置提取新增数据。");
add("i2c","I²C","I²C 如何寻址和应答？","切换读写方向，观察第 8 位。再模拟设备掉线，比较第 9 个时钟。",
 [range("七位地址",60,8,119,"",1,n=>hex(n)),pick("方向",["写入","读取"]),pick("设备",["有应答","无应答"])],
 (a,d,n)=>{
  const v=a*2+d, data=[...bits(v),n];
  return [scope([...bits(a,7),d,n], [ ["SCL",data.flatMap(()=>[0,1,1,0])],["SDA",data]],"地址与应答的九个时钟",8),
   ["地址字节",hex(v),"方向位",d?"1 · 读":"0 · 写","第九位",n?"NACK":"ACK"],
   "这里只展开地址阶段。"+(n?"数据线保持高，控制器没有收到应答。检查地址、供电和上拉。":"被寻址的器件拉低数据线，下一字节由"+(d?"目标器件发出。":"控制器发出。"))];
 },
 "I²C（Inter-Integrated Circuit，集成电路间总线，也写作 IIC）使用 SCL（Serial Clock，时钟）和 SDA（Serial Data，数据）。常规模式下两线采用开漏输出并用电阻上拉，任一器件拉低都能使线路变低。",
 "时钟为高时，数据线由高变低表示起始，由低变高表示停止。正常数据位在时钟高电平期间保持稳定。每发完 8 位，发送方释放数据线，让接收方给出 ACK（Acknowledge，应答）或 NACK（Not Acknowledge，非应答）。",
 "=地址字节 = 2 × 七位地址 + 方向位<br>地址 0x3C → 写 0x78，读 0x79",
 "#读取一个寄存器",
 "起始 → 写地址 → 寄存器号 → 重复起始 → 读地址 → 返回数据 → 停止。每字节后都有应答时隙，控制器读完最后一字节会主动给出非应答。传入驱动函数之前，先查它接收七位地址还是已左移的地址。");
add("spi","SPI","SPI 在哪个边沿采样？","切换四种模式，金色圆点标出接收端读取数据的时刻。",
 [pick("时钟模式",["模式 0","模式 1","模式 2","模式 3"]),byte(),range("时钟频率",4,1,20," MHz")],
 (m,n,f)=>{
  const idle=m>>1, phase=m&1,data=bits(n),edge=idle===phase?"上升沿":"下降沿";
  return [scope(data,[["SCLK",data.flatMap(()=>[idle,1-idle,1-idle,idle])],["MOSI",data,phase ? .25 : -.25,phase ? .75 : .25]],"时钟和主机发送线，"+edge+"采样"),
   ["CPOL",idle,"CPHA",phase,"8 位耗时",round(8/f,3)+" μs"],"空闲时钟为"+(idle?"高":"低")+"，每周期在第"+(phase?"二":"一")+"个跳变，即"+edge+"采样。图示只画出选中期间的 8 个时钟。"];
 },
 "SPI（Serial Peripheral Interface，串行外设接口）通常由控制器拉低 CS（Chip Select，片选），再输出 SCLK（Serial Clock，串行时钟）。MOSI（Master Out Slave In，主发从收）和 MISO（Master In Slave Out，主收从发）可同时移位。",
 "CPOL（Clock Polarity，时钟极性）决定空闲电平。CPHA（Clock Phase，时钟相位）为 0 时首个边沿采样，为 1 时第二个边沿采样。图中约定最高位先发，首位在采样前有效。",
 "#读数总差一位怎么办？",
 "先确认片选包住整个事务，再对照手册找采样沿和位序。例如模式 0 与模式 3 都在上升沿采样，但空闲电平和首个边沿不同。读取外设时还可能要发送占位字节来产生时钟。");
add("can","CAN","CAN 如何决定谁先发送？","让两个节点同时发标准数据帧，找到首个不同的标识符位。",
 [range("节点 A",288,0,2047,"",1,n=>hex(n,3)),range("节点 B",304,0,2047,"",1,n=>hex(n,3))],
 (a,b)=>{
  const A=bits(a,11),B=bits(b,11), k=A.findIndex((x,i)=>x!==B[i]);
  return [scope(A.map((_,i)=>10-i),[["A",A],["B",B],["总线",bits(Math.min(a,b),11)]],"两帧候选标识符和实际总线",k),
   ["首个差异",k<0?"无":"第 "+(k+1)+" 位","继续发送",k<0?"未分出":a<b?"节点 A":"节点 B","总线标识符",hex(Math.min(a,b),3)],
   k<0?"标识符相同，无法在这 11 位分出胜负。若后续数据冲突会引发错误。":"高亮位上显性 0 覆盖隐性 1。节点 "+(a<b?"B":"A")+" 发 1 却读到 0，立即退出。前两行显示原计划发送的位串，已省略填充位。"];
 },
 "CAN（Controller Area Network，控制器局域网）用 ID（Identifier，标识符）表示消息及其仲裁优先级。两个标准数据帧从最高位开始竞争，数值较小的标识符先发送，其他节点等总线空闲后重试。",
 "#从控制器到双绞线",
 "控制器负责组帧和仲裁，收发器把逻辑电平转换成 CAN_H（CAN High）和 CAN_L（CAN Low）的差分信号。高速总线一般沿干线布线，在两个物理末端各接与线缆匹配的 120 Ω 终端。",
 "=断电测量示例　120 Ω ∥ 120 Ω = 60 Ω",
 "约 60 Ω 仅适用于这两个终端主导的网络。若测到 120 Ω，先查另一端是否漏装。阻值正常仍可能有过长支线或位时序配置问题。");
add("can-fd","CAN FD","CAN FD 能装下多少数据？","拖动消息长度，比较经典帧拆分和可变速率帧的填充开销。",
 [range("消息字节数",18,1,64),pick("数据阶段速率",[500000,1000000,2000000,4000000],2)],
 (n,r)=>{
  const lengths=[0,1,2,3,4,5,6,7,8,12,16,20,24,32,48,64], code=lengths.findIndex(x=>x>=n),size=lengths[code];
  return [bars([["有效数据",n,64,n+" 字节"],["数据字段",size,64,size+" 字节"]]),["经典帧数",Math.ceil(n/8),"DLC",code,"数据段用时",round(8e6*size/r)+" μs"],
   "一帧容纳 "+size+" 字节，还需填充 "+(size-n)+" 字节。用时仅计数据字段原始位，省略帧头、校验和位填充。"];
 },
 "CAN FD（Controller Area Network with Flexible Data-Rate，灵活数据速率控制器局域网）把单帧数据上限从 8 字节扩到 64 字节。DLC（Data Length Code，数据长度码）在 0～8 直接表示字节数，9～15 依次对应 12、16、20、24、32、48、64 字节。",
 "仲裁阶段仍按标称位速率工作。启用 BRS（Bit Rate Switch，位速率切换）后，数据阶段可使用另一档速率。控制器、收发器、线束及其他节点都要支持相应模式。应用层还要约定填充值与真实消息长度。");

add("rs232","RS-232","RS-232 为什么会出现负电压？","调节接收端电压，观察它落在哪个判决区间。",
 [range("接收电压",-8,-15,15," V",.5)],
 v=>{
  const x=300+v*17;
  return [svg(115,line("M45 56H249",cyan,10)+line("M250 56H350",amber,10)+line("M351 56H555",violet,10)+dot(x,56,"white",9)+txt(x,29,v+" V")+txt(145,96,"逻辑 1",cyan)+txt(300,96,"未定义",amber)+txt(455,96,"逻辑 0",violet),"接收器的正负电压判决区"),
  ["负门限","−3 V","当前判决",v<=-3?"1":v>=3?"0":"不确定","正门限","+3 V"],Math.abs(v)<3?"跨过零伏并不能保证翻转，接收器在过渡区的行为因器件而异。":"经过收发器转换后，对应逻辑侧的"+(v<0?"高":"低")+"电平。"];
 },
 "RS-232（Recommended Standard 232，推荐标准 232）规定单端接口。数据线相对信号地为负时表示逻辑 1，为正时表示逻辑 0，接收端要满足图示门限。空闲线路通常为负。",
 "UART（Universal Asynchronous Receiver/Transmitter，通用异步收发器）描述字节如何串行收发。开发板逻辑引脚不可直接接正负电压接口，应通过匹配的电平转换收发器连接。检查线缆时还要确认两端的发送和接收方向。");
add("rs485","RS-485","RS-485 怎样抵消共模干扰？","给两条线叠加相同的电压，再单独改变差分幅度。",
 [range("共模电压",2.5,0,5," V",.1),range("差分电压",1.5,-2,2," V",.05),pick("驱动使能",["仅 A 发送","仅 B 发送","都释放","同时驱动"])],
 (v,d,state)=>{
  if(state>1)return [flow(["节点 A","双绞线","节点 B"],1),["驱动数",state===2?0:2,"总线",state===2?"空闲":"争用风险","判决","待确认"],state===2?"没有驱动时，要看偏置网络和接收器的失效保护。":"两端同时驱动可能发生冲突。先让发送方释放总线，再允许对端应答。"];
  const a=v+d/2,b=v-d/2;
  return [svg(128,[a,b].map((u,i)=>{const y=103-(u+1)*11;return line("M150 "+y+"H450",i?violet:cyan,4)+txt(i?518:80,y+6,(i?"U₋ ":"U₊ ")+round(u,3)+" V",i?violet:cyan)}).join(""),"正、负输入端电位，纵向距离代表差分幅度"),
  ["发送节点",state?"B":"A","两端之差",d+" V","接收逻辑",d>=.2?"1":d<=-.2?"0":"未保证"],"这里按接收器正输入减负输入计算。两线一起平移，差值不变。器件仍有共模输入范围限制。"];
 },
 "RS-485（Recommended Standard 485，推荐标准 485）定义差分电气接口。图中以传统 ±200 mV 门限为例。不同厂家的端子命名可能相反，接线应对照收发器真值表。",
 "#两线半双工如何换向？",
 "拉起 DE（Driver Enable，驱动使能）后发送，等最后一个停止位真正离开移位寄存器，再释放总线。过早释放会截断最后一字节，过迟会挡住应答。长线按特性阻抗在干线两端匹配，控制支线长度并核对参考电位。",
 "接口之上可以运行<a href='#note-modbus'>Modbus RTU（Remote Terminal Unit，远程终端单元）</a>，由上层约定地址和报文格式。");
add("modbus","Modbus RTU","Modbus 怎样读取保持寄存器？","修改设备地址、起始偏移和数量，按字段检查读请求。",
 [range("设备地址",1,1,247),range("起始偏移",0,0,1023),range("寄存器数",2,1,125),baud()],
 (a,s,n,b)=>{
  const pair=x=>hex(x,4).slice(2).replace(/(..)(..)/,"$1 $2");
  return [flow([hex(a).slice(2),"03",pair(s),pair(n),"CRC"],2),["响应数据",n*2+" 字节","正常响应",5+2*n+" 字节","建议帧间隔",b>19200?"1.75 ms":round(38500/b,3)+" ms"],
  "高亮字段是起始偏移。读取 "+s+" 至 "+(s+n-1)+"，请求共 8 字节。图中以字段名占位末尾两字节校验。"];
 },
 "Modbus RTU（Remote Terminal Unit，远程终端单元）常运行于两线差分总线。请求依次是设备地址、功能码、起始地址、数量和 CRC（Cyclic Redundancy Check，循环冗余校验）。03 读取保持寄存器，地址与数量高字节先发，校验字段低字节先发。",
 "=正常响应长度 = 地址 1 + 功能码 1 + 字节数 1 + 数据 2N + 校验 2",
 "按每字符 11 位计算，波特率不高于 19200 时帧间至少静默 3.5 个字符时间。更高速率采用规范推荐的固定间隔。若手册以 40001 表示首个保持寄存器，对应报文偏移通常是 0，先确认厂家编号规则。");
add("lin","LIN","LIN 如何保护帧标识符？","改变六位标识符，观察两个奇偶校验位如何组合。",
 [range("帧标识符",18,0,59),pick("接收测试",["正常","翻转第 0 位","翻转第 4 位"])],
 (id,err)=>{
  function protect(n){const [a,b,c,d,e,f]=bits(n,6).reverse();return n+64*(a^b^c^e)+128*(1^b^d^e^f)}
  const v=protect(id),rx=v^[0,1,16][err],valid=protect(rx&63)===rx;
  return [scope(["0","1","2","3","4","5","P0","P1"],[["发送",bits(v).reverse()],["接收",bits(rx).reverse()]],"受保护标识符的发送与接收",[-1,0,4][err]),["发出 PID",hex(v),"收到 PID",hex(rx),"校验结果",valid?"一致":"出错"],"图中按低位在前排列，只展开受保护标识符。"+(valid?"切换接收测试看看单比特差错。":"接收端重新计算的校验位与收到的值不符。")];
 },
 "LIN（Local Interconnect Network，局部互联网络）采用单线总线。主节点按调度表发送报头，指定发布节点给出数据与校验和。报头包括间隔场、同步字节 0x55 和 PID（Protected Identifier，受保护标识符）。",
 "=P0 = b₀ ⊕ b₁ ⊕ b₂ ⊕ b₄<br>P1 = ¬(b₁ ⊕ b₃ ⊕ b₄ ⊕ b₅)",
 "b₀ 是标识符最低位，⊕ 表示异或，¬ 表示取反。示例只选 0～59 的普通信号帧。报头校验只保护标识符，数据部分另有校验和。");
add("one-wire","1-Wire","1-Wire 一根数据线怎样写 0 和 1？","拖动拉低时间，看释放时刻和器件采样窗口的关系。",
 [range("低电平持续时间",6,1,65," μs"),pick("预期写入",["写 1","写 0"])],
 (n,w)=>{
  const x=52+7*n,ok=w?n>=60:n<15;
  return [svg(142,'<rect x="157" y="12" width="315" height="88" fill="#ba9fff22"/>'+txt(315,40,"器件采样窗口",violet)+line("M20 55H52V89H"+x+"V55H570",cyan,3)+[0,15,60,70].map(t=>txt(52+t*7,127,t+" μs")).join(""),"单总线 70 微秒写时隙示意"),["拉低",n+" μs","释放后",70-n+" μs","时序",ok?"满足":"需调整"],w?"写 0 时，保持低电平覆盖整个采样窗口。":"写 1 时，在窗口开始前释放，让上拉电阻把线路拉高。还要为上升时间留余量。"];
 },
 "以 DS18B20 温度传感器的标准速率为例，1-Wire（单总线）使用一根开漏数据线和参考地。主机先拉低至少 480 μs 复位，释放后检查器件的存在脉冲，再选择器件、发送命令。",
 "每个写时隙先拉低，器件在起点后约 15～60 μs 内采样。图中固定一个 70 μs 时隙，忽略线路上升时间。多器件共线时还需按唯一地址选择，寄生供电模式下转换期间可能需要强上拉。");
add("i2s","I²S","I²S 音频时钟应该设多快？","给左右声道分配时隙，比较有效采样位和线上实际传送位。",
 [pick("采样频率",[16000,44100,48000,96000],2),pick("有效位数",[16,24,32],1),pick("每声道时隙",[16,24,32],2)],
 (f,n,s)=>[bars([["左声道",n,s,n+" / "+s+" 位"],["右声道",n,s,n+" / "+s+" 位"]]),["声道对频率",f+" Hz","位时钟",round(2*f*s/1e6,4)+" MHz","每帧余量",n>s?"不足":2*(s-n)+" 位"],n>s?"时隙装不下采样值，应增大槽宽或减小有效位数。":"每秒传送 "+f+" 对左右声道样本。改变有效位数并保持槽宽，位时钟不会变化。"],
 "I²S（Inter-IC Sound，集成电路间音频总线，IC 即 Integrated Circuit）常用 BCLK（Bit Clock，位时钟）、WS（Word Select，字选择）和 SD（Serial Data，串行数据）三根线。标准格式中，字选择变换后隔一个时钟才是新字的最高位。",
 "=双声道位时钟频率 = 采样频率 × 2 × 每声道时隙位数<br>48 kHz × 2 × 32 = 3.072 MHz",
 "若音频速度异常，先测字选择频率。若声音严重失真，再核对标准格式、左对齐格式及有效位在时隙中的位置。");
add("usb","USB","USB 一次传输会拆成几包？","模拟全速批量传输，改变消息长度和端点的最大包长。",
 [range("数据字节数",130,1,512),pick("最大包长",[8,16,32,64],3),pick("结束条件",["已知长度","以短包结束"])],
 (n,m,t)=>{
  const count=Math.ceil(n/m),tail=n%m,extra=t&&!tail?1:0;
  return [flow([Math.floor(n/m)+" 个满包",...(tail?[tail+" 字节短包"]:extra?["零长度包"]:[]),"结束"],0),["数据包总数",count+extra,"最后一包",extra?"0 字节":(tail||m)+" 字节","纯载荷时间",round(8*n/12)+" μs"],
   extra?"长度刚好整除，接收方仍在等待短包，此时补一个零长度包。":"只计算 12 Mbit/s 下的有效数据位，令牌、握手与调度会额外耗时。"];
 },
 "USB（Universal Serial Bus，通用串行总线）由主机发起事务。连接后，主机通过控制端点读取描述符、分配地址并选择配置。批量端点适合需要可靠交付、又没有固定时限的数据。",
 "全速批量端点最大包长可以是 8、16、32 或 64 字节。选择 64 字节并发送 128 字节，比较两种结束条件。上层消息边界需要双方约定，一次写入和一次读取的长度可以不同。");

add("ethernet","Ethernet","以太网小帧为什么效率低？","比较不同载荷长度下，填充、帧头和帧间间隔占用的时间。",
 [range("上层数据",32,1,1500," 字节"),pick("链路速率",[10,100,1000],1)],
 (n,f)=>{
  const pad=Math.max(0,46-n),size=18+n+pad,cost=size+20;
  return [bars([["上层数据",n,cost,n+" 字节"],["填充",pad,cost,pad+" 字节"],["其余开销",38,cost,"38 字节时间"]]),["帧长度",size+" 字节","占用周期",round(cost*8/f,3)+" μs","载荷占比",round(n/cost*100,1)+"%"],"按全双工、无标签、连续发送估算。"+(pad?"载荷少于 46 字节，需补齐最小帧。":"增大载荷能摊薄固定开销。")];
 },
 "以太网在本地链路上按 MAC（Media Access Control，介质访问控制）地址交付帧。无标签帧中，目的和源地址各占 6 字节，类型字段 2 字节，帧尾 FCS（Frame Check Sequence，帧校验序列）4 字节。",
 "=帧长 = 14 + max(46, 上层字节数) + 4<br>连续发送的周期还要计入 8 字节前导与定界、12 字节时间的帧间隔。",
 "上层数据包含网络层和传输层头部。要估计传感器实际可用的带宽，还要扣除这些字段。");
add("tcp","TCP","TCP 收到乱序数据会确认到哪里？","模拟发送三段等长数据，拿掉其中一段，再观察累计确认号。",
 [range("每段字节数",100,10,1000," 字节",10),pick("首次传输",["全部到达","缺第 1 段","缺第 2 段","缺第 3 段"],2),pick("重传",["尚未重传","缺段已补齐"])],
 (n,l,r)=>{
  const gap=r?0:l,done=gap?gap-1:3;
  return [flow([1,2,3].map(i=>i===gap?"缺失 "+i:1000+(i-1)*n+"～"+(999+i*n)),gap?gap-1:2),
   ["起始序号",1000,"累计确认号",1000+done*n,"连续字节",done*n],gap?"即使后续段已缓存，累计确认号仍停在第一个缺失字节。试试补齐缺段。":"三个数据段已经连续，下一次期望收到序号 "+(1000+3*n)+"。"];
 },
 "TCP（Transmission Control Protocol，传输控制协议）提供可靠、有序的字节流。建立连接后，序号按字节递增，ACK（Acknowledgment，确认）字段给出下一个期望的序号。这里假定后续乱序段都被缓存，省略握手和序号回绕。",
 "#一次发送为什么分几次读到？",
 "字节流不保留应用层写入边界。接收端可先读固定长度的包头，再根据长度字段等待剩余数据。一条消息跨多段，或多个消息同批读出，都应能正确解析。");
add("udp","UDP","UDP 数据报多大才不用分片？","调整路径允许的最大包长，比较两种网络层头部开销。",
 [range("应用数据",1472,1,2000," 字节"),range("路径 MTU",1500,1280,1500," 字节",10),pick("网络层",["IPv4","IPv6"])],
 (n,m,v)=>{
  const h=v?40:20,max=m-h-8;
  return [bars([["报文总长",n+h+8,Math.max(n+h+8,m),n+h+8+" 字节"],["路径上限",m,Math.max(n+h+8,m),m+" 字节"]]),["网络层头",h+" 字节","应用上限",max+" 字节","余量",max-n+" 字节"],n>max?"超过路径上限，尝试在应用层拆成至少 "+Math.ceil(n/max)+" 个数据报，另计自定义头部。":"按照简化头部计算，可以装入一个网络层包。"];
 },
 "UDP（User Datagram Protocol，用户数据报协议）保留报文边界，协议自身不保证送达、去重和顺序。适合能容忍少量丢失的周期测量。可在载荷里放序号和时间戳，让接收端识别过期数据。",
 "MTU（Maximum Transmission Unit，最大传输单元）限制网络层包的大小。这里 IP（Internet Protocol，互联网协议）第 4 版不带选项，第 6 版不带扩展头。",
 "=应用上限 = 路径 MTU − 网络层头 − 8<br>1500 − 20 − 8 = 1472 字节",
 "若传感器还要添加序号，就需要从应用上限中继续扣除相应字节。");
add("ble","BLE","蓝牙低功耗一次能通知多少字节？","给定协商后的传输单元，试着把一批采样值完整送出。",
 [range("采样数据",100,1,512," 字节"),pick("协商后的 MTU",[23,64,128,185,247,517])],
 (n,m)=>{
  const cap=Math.min(512,m-3),count=Math.ceil(n/cap);
  return [bars([["首条通知",Math.min(n,cap),cap,Math.min(n,cap)+" 字节"],["末条通知",n%cap||cap,cap,(n%cap||cap)+" 字节"]]),["单条上限",cap+" 字节","通知条数",count,"字段开销",3*count+" 字节"],"按普通单值通知计算，假定特征允许该长度，分段信息另计。"+(count===1?"首条和末条是同一条通知。":"应用程序需要自行分段和重组。")];
 },
 "BLE（Bluetooth Low Energy，低功耗蓝牙）设备可以广播信息，连接后常用 GATT（Generic Attribute Profile，通用属性配置文件）组织服务与特征。客户端订阅特征后，服务端可以主动推送测量值。",
 "ATT（Attribute Protocol，属性协议）的 MTU（Maximum Transmission Unit，最大传输单元）由两端协商。普通通知含 1 字节操作码和 2 字节句柄，还要满足属性值长度上限。",
 "=默认 23 字节 → 单条最多 20 字节 → 100 字节需 5 条通知",
 "通知没有属性层确认，指示则要求确认。通知条数和底层无线包数可能不同，吞吐还取决于连接间隔和调度。");
add("wifi","Wi-Fi","Wi-Fi 连上了，为什么数据还发不出去？","选择故障场景，沿着设备联网的顺序定位停在哪一步。",
 [pick("连接场景",["找不到热点","认证失败","没有租约","域名解析失败","服务未响应","通信正常"],2)],
 i=>{
  const steps=["扫描","接入","取地址","解析","业务通信"];
  const tips=["核对热点名称、频段和信号强度，检查设备支持的频道。","已发现热点，核对认证方式与凭据是否匹配。","已建立无线链路，等待地址分配完成事件，再检查地址池。","已有地址，核对域名、网关和名称服务器配置。","已解析目标地址，核对服务状态、端口与应用层协议。","已收到业务应答。掉线重连后要重新确认地址和会话状态。"];
  return [flow(steps,i),["无线链路",i<2?"未就绪":"已接入","地址",i<3?"未获取":"已分配","业务",i===5?"已连通":"待检查"],tips[i]];
 },
 "Wi-Fi 是无线局域网技术的品牌名称。示例中 STA（Station，站点）扫描 SSID（Service Set Identifier，服务集标识符）并接入 AP（Access Point，接入点）。无线链路建立后，设备还需要网络配置。",
 "这里假定用 DHCP（Dynamic Host Configuration Protocol，动态主机配置协议）获取 IP（Internet Protocol，互联网协议）地址，再用 DNS（Domain Name System，域名系统）解析服务器名称。静态地址或直接使用数字地址会省略相应步骤。",
 "设备程序可以分别记录接入、获得地址、解析完成和收到应答的时刻。这样即使界面只显示连接超时，也能判断故障发生在哪一段。");
add("mqtt","MQTT","MQTT 发送一次测量值要几步？","改变服务质量等级，比较发布者和消息代理之间的报文往返。",
 [pick("服务质量",["0 · 至多一次","1 · 至少一次","2 · 恰好一次"],1),range("单次往返",40,5,300," ms",5)],
 (q,r)=>{
  const list=[["PUBLISH →"],["PUBLISH →","← PUBACK"],["PUBLISH →","← PUBREC","PUBREL →","← PUBCOMP"]][q];
  return [flow(list,list.length-1),["报文数",list.length,"等待往返",q+" 次","理想确认用时",q?q*r+" ms":"无确认"],["发送端不等确认，无法据此判断是否送达。","确认丢失时可能重发，接收业务可用消息序号去重。","两轮交换保证该段协议交付一次，业务落库仍需处理自身的重复操作。"][q]];
 },
 "MQTT（常释为 Message Queuing Telemetry Transport，消息队列遥测传输）采用发布与订阅模型。采集板向 lab/temperature 发布温度，代理将消息转给匹配该主题的订阅者。图中箭头向右代表发往代理。",
 "QoS（Quality of Service，服务质量）为 0 时只发送发布报文。等级 1 等待 PUBACK（Publish Acknowledgment，发布确认）。等级 2 依次交换 PUBREC（Publish Received，收到发布）、PUBREL（Publish Release，发布释放）和 PUBCOMP（Publish Complete，发布完成）。",
 "这里只估算发布者到代理这一段，连接已建立，忽略处理时间和重传。代理到订阅者是另一次交付。");

function amplifier(mode,v,r,f,rail){
  const inv=mode===1, buffer=mode===2;
  const gain=buffer?1:inv?-f/r:1+f/r, ideal=gain*v;
  const out=Math.min(rail,Math.max(-rail,ideal)), limit=Math.abs(ideal)>rail+1e-10;
  const volts=x=>round(x,3)+" V";
  const ground=(x,y)=>line("M"+x+" "+y+"v14m-15 0h30m-24 7h18m-13 7h8");
  const resistor=(x,y)=>line("M"+x+" "+y+"v-10h72v20h-72z");
  let g=line("M264 70L414 155L264 240Z M205 120H264 M205 190H264 M414 155H560",pale,3)
    +txt(283,127,"−",pale,26)+txt(283,198,"+",pale,26)
    +dot(465,155)+dot(560,155,limit?amber:cyan)+txt(530,128,"输出",cyan)+txt(530,190,volts(out),limit?amber:cyan)
    +line("M205 120V36H"+(buffer?"465V155":"299 M371 36H465V155"),cyan)+dot(205,120);
  if(!buffer){
    g+=resistor(299,36)+txt(335,20,"Rf · "+f+" kΩ",cyan,17)
      +line("M205 120H160 M88 120H42")+resistor(88,120)+txt(124,96,(inv?"Ri":"Rg")+" · "+r+" kΩ",pale,17);
  }
  const y=inv?120:190;
  g+=dot(42,y,violet)+txt(46,y-20,"输入",violet)+txt(81,y+37,volts(v),violet);
  g+=inv?line("M205 190H182")+ground(182,190):line("M42 190H205",violet)+(buffer?"":ground(42,120));
  const formula=buffer?"Aᵥ = 1":inv?"Aᵥ = −Rf / Ri":"Aᵥ = 1 + Rf / Rg";
  g+=txt(316,273,formula,cyan,21);
  return [svg(289,g,["同相放大器","反相放大器","电压跟随器"][mode]+"，输出 "+volts(out)),
    ["闭环增益",round(gain,3)+" 倍","理想输出",volts(ideal),"限幅后",volts(out)],
    "图中省略电源引脚。"+(limit?"理想输出超出 ±"+rail+" V，模型已限幅，虚短条件失效。降低输入幅值或提高供电电压再试。":"按理想轨到轨模型计算，输入幅值上限约 "+volts(rail/Math.abs(gain))+"。实际器件还受共模范围和负载限制。")];
}
add("opamp","运放","运算放大器（运放）· 三种负反馈接法","切换输入端和反馈支路，调节电阻与输入电压，观察增益、极性和饱和。",
 [pick("接法",["同相放大","反相放大","电压跟随器"]),range("输入电压",.5,-3,3," V",.05),range("对地电阻 Rg",10,1,50," kΩ"),range("反馈电阻 Rf",30,1,100," kΩ"),pick("双电源",["±2.5 V","±5 V","±12 V"],1)],
 (m,v,r,f,s)=>amplifier(m,v,r,f,[2.5,5,12][s]),
 "运放（Operational Amplifier，常写作 Op Amp）放大同相端与反相端之间的电压差。把部分输出接回反相端，输出升高时反相端电压也升高，从而减小输入差值。这就是负反馈。",
 "#什么时候能用虚短和虚断？",
 "理想运放输入阻抗无穷大，流入两输入端的电流近似为零，称为虚断。存在稳定负反馈、开环增益足够大且在线性区时，两端电压近似相等，称为虚短。两端没有实际短接，饱和后不能继续套用虚短。",
 "#同相放大 · 先看分压",
 "输入接正端，负端通过 Rg 接地，Rf 接输出。由虚断，反馈分压几乎不带负载。再由虚短，负端电压约等于输入。",
 "=Uᵢ ≈ U₋ = Uₒ × Rg / (Rf + Rg)<br>Uₒ = (1 + Rf / Rg) Uᵢ<br>0.5 V × (1 + 30 / 10) = 2 V",
 "#反相放大 · 列节点电流",
 "正端接地，负端在正常线性工作时接近 0 V，称为虚地。输入电阻 Ri 上的电流几乎全部流过反馈电阻 Rf。",
 "=(Uᵢ − 0) / Ri ≈ (0 − Uₒ) / Rf<br>Uₒ = −(Rf / Ri) Uᵢ<br>同样的输入和电阻，得到 −1.5 V。",
 "#电压跟随器 · 隔离负载",
 "输出直接接负端，故 Uₒ ≈ Uᵢ。跟随器以较高输入阻抗读取传感器电压，再由输出级给后级采样电容供电流。应选单位增益稳定的运放。",
 "#实际选型还要检查什么？",
 "本例用对称双电源，并将电源轨当作理想输出边界。单电源电路处理交流信号时常要设置直流偏置。核对输入共模范围、输出摆幅和驱动能力，再看 GBW（Gain-Bandwidth Product，增益带宽积）与 SR（Slew Rate，压摆率）。",
 "=单主极点近似下，闭环带宽 ≈ GBW / 噪声增益<br>正弦波所需压摆率 ≥ 2π f U峰值",
 "反相接法的噪声增益为 1 + Rf / Ri。例如增益带宽积为 1 MHz，Rf / Ri = 3 时，估算带宽为 250 kHz。若输出峰值为 2 V、频率为 20 kHz，至少需约 0.251 V/μs 的压摆率。");
const opamp=modules.pop();

function panel(m){
  const modes=m.id==="uart"?'<div class="serial-modes" role="group" aria-label="串口工作模式">'+
    serialModes.map((label,i)=>'<button type="button" aria-pressed="'+(i===0)+'">'+label+'</button>').join("")+'</div>':"";
  const fields=m.controls.map(c=>{
    const control=c.items?'<select>'+c.items.map((label,i)=>'<option value="'+i+'"'+(i===c.value?" selected":"")+'>'+label+'</option>').join("")+'</select>':
    '<input type="range" min="'+c.min+'" max="'+c.max+'" step="'+c.step+'" value="'+c.value+'">';
    return '<label><span>'+c.title+'</span><small aria-hidden="true"></small>'+control+'</label>';
  }).join("");
  return '<section class="protocol-lab" aria-label="'+m.tab+' 互动实验"><div class="bus-head"><strong>'+(m.id==='uart'?'UART / USART':m.tab)+' · '+(m===opamp?'负反馈电路':'交互演示')+'</strong><button type="button">重置</button></div>'+modes+
    '<div class="bus-plot"></div><div class="bus-controls">'+fields+'</div><div class="bus-readout" aria-live="polite"></div></section>';
}
function bind(article,m){
  const root=article.querySelector(".protocol-lab");
  const fields=Array.from(root.querySelectorAll("label"));
  const inputs=fields.map(el=>el.querySelector("input,select"));
  const modeButtons=root.querySelectorAll(".serial-modes button");
  let mode=0;
  function update(){
    const values=inputs.map((el,i)=>{
      const c=m.controls[i],v=Number(el.value);
      // Numeric menus pass their selected quantity. Mode menus pass an index.
      if(c.items)return c.items.every(n=>typeof n==="number")?c.items[v]:v;
      const display=c.format?c.format(v):v+c.unit;
      fields[i].querySelector("small").textContent=display;
      el.setAttribute("aria-valuetext",display);
      return v;
    });
    if(m.id==="uart"){
      modeButtons.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===mode)));
      fields[2].hidden=mode===2;
      fields[3].hidden=mode!==2;
      values.push(mode);
    }
    if(m===opamp){
      fields[2].hidden=fields[3].hidden=values[0]===2;
      fields[2].querySelector("span").textContent=values[0]===1?"输入电阻 Ri":"对地电阻 Rg";
    }
    const [plot,data,tip]=m.model(...values);
    root.querySelector(".bus-plot").innerHTML=plot;
    let meters="";
    for(let i=0;i<data.length;i+=2)meters+='<div>'+data[i]+'<b>'+data[i+1]+'</b></div>';
    root.querySelector(".bus-readout").innerHTML='<div class="bus-values">'+meters+'</div><p>'+tip+'</p>';
  }
  inputs.forEach(el=>el.addEventListener("input",update));
  modeButtons.forEach((button,i)=>button.onclick=()=>{mode=i;update()});
  root.querySelector(".bus-head button").onclick=()=>{mode=0;inputs.forEach((el,i)=>el.value=m.controls[i].value);update()};
  update();
}
function read(article,note){
  const i=modules.findIndex(m=>"note-"+m.id===note.id),m=modules[i],next=modules[i+1];
  const tabs=modules.map(x=>'<a href="#note-'+x.id+'"'+(x===m?' aria-current="page"':'')+'>'+x.tab+'</a>').join("");
  article.innerHTML='<a class="back" href="#notes">← 全部主题</a><h1>通信协议</h1><div role="navigation" aria-label="选择通信模块" class="bus-tabs">'+tabs+'</div>'+
    '<div class="dc-copy"><h2>'+m.title+'</h2><p class="bus-lead">'+m.lead+'</p>'+panel(m)+m.body+'</div>'+
    (next?'<a class="next" href="#note-'+next.id+'">下一节 · '+next.tab+' →</a>':'<a class="next" href="#notes">返回全部主题 →</a>');
  bind(article,m);
}
function drawing(){
  let body="";
  for(let i=0;i<16;i++)body+=line("M"+(28+16*i)+" 14v110","#a4def529",.85);
  for(let i=0;i<3;i++){
    let p="M28 "+(44+35*i);
    const values=i===0?[0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]:i===1?[1,1,0,0,0,0,1,1,1,1,0,0,1,1,0]:[0,0,1,1,0,0,0,0,1,1,0,0,1,1,1];
    for(let j=0;j<15;j++)p+="V"+(44+i*35-values[j]*20)+"h16";
    body+=line(p,[cyan,violet,"#7a9cff"][i],2.8);
  }
  return '<svg class="logic-art" viewBox="0 0 296 140" aria-hidden="true">'+body+'</svg>';
}
return {modules,opamp,panel,bind,read,drawing};
})();
