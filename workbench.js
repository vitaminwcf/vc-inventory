const hardwareLessons = `devices|diodes|同一只二极管，为什么有时串联，有时反并联？|从电流路径区分防反接、续流和钳位。
先把电流方向画出来
正向导通时，常规电流从阳极 A 流向阴极 K。用二极管做串联防反接时，正常供电的负载电流都要流过它。假设正向压降 0.45 V，电流 2 A，仅二极管就要耗散 0.9 W。
线圈断电的那一刻
以低侧开关控制直流继电器为例。线圈上端接正电源，下端接开关。续流管的阴极接线圈上端，阳极接下端。通电时它反偏，开关断开后，线圈下端电位升高，二极管导通。电流依旧从上往下穿过线圈，再从下往上经二极管返回。
=E<sub>L</sub> = ½LI² = ½ × 0.1 H × (0.2 A)² = 2 mJ
这 2 mJ 最终消耗在线圈电阻及续流支路中。钳位电压低，电流衰减往往较慢，继电器的释放也会延迟。
稳压管和 TVS 怎么分？
稳压二极管在规定的反向电流范围内提供近似稳定的电压，需要限流。TVS 主要吸收短时浪涌，选择时要对应脉冲波形看钳位电压和峰值电流。把反向工作电压当作实际钳位电压，容易低估后级承受的尖峰。
devices|bjt|一只三极管怎样点亮 LED？|从截止、放大到饱和，算出两个限流电阻。
先确定负载电流
把 LED 和电阻串联到 5 V，另一端接 NPN 的集电极，发射极接地。假设 LED 正向压降为 2 V，目标电流为 10 mA，管子饱和时集电极与发射极间压降为 0.2 V。
=R = (5 − 2 − 0.2) / 0.01 = 280 Ω
选 300 Ω，电流约为 9.3 mA。若基极没有足够的正向偏置，管子接近截止，LED 熄灭。
基极电阻怎么定？
在正向放大区，集电极电流近似为 β 倍基极电流。进入饱和区后，外电路限制了负载电流。做开关设计时可从手册的饱和压降测试条件反推驱动需求。
假设按 10 mA 集电极电流、1 mA 基极电流估算，控制高电平为 3.3 V，饱和时基射压降取 0.8 V。
=R<sub>B</sub> ≈ (3.3 − 0.8) / 0.001 = 2.5 kΩ
还要核对控制脚在该输出电流下能维持的高电平。若换成 PNP 做高侧开关，发射极接正电源，基极相对发射极拉低才会导通。
devices|gate|米勒平台上，栅极电流去了哪里？|沿着栅电荷曲线，估算开关时间与驱动功率。
平台前、平台中、平台后
以感性负载硬开通为例。刚开始充电，栅源电压上升，沟道逐渐承担负载电流。随后漏源电压快速下降，栅源电压在一段时间内变化很小。等漏源电压降到低位，栅源电压继续升到驱动电压。
C<sub>gs</sub> 在栅极与源极之间。米勒平台主要与栅漏电容 C<sub>gd</sub> 的反馈有关。它随漏源电压变化，估算平台时间时，可直接读相近工况的栅漏电荷 Q<sub>gd</sub>。
=Δt ≈ Q<sub>gd</sub> / I<sub>g</sub> = 12 nC / 0.30 A = 40 ns
平均电流为什么这么小？
一只管子每周期充电一次。若总栅电荷为 40 nC，频率 100 kHz，驱动电源平均供给约 4 mA。用 10 V 驱动，平均功率约 40 mW。平台期间却可能需要数百毫安，这正是驱动器要解决的问题。
栅电阻旁的二极管
驱动器输出阻抗、外部栅电阻和器件内部栅电阻共同限制瞬时电流。可用二极管串小电阻后并联在开通电阻两端，让关断电流走较低阻抗的支路。先看二极管方向，再判断它影响哪个边沿。过快的边沿会加重振铃。
devices|smd|贴片元件立起来了，怎么找到原因？|从焊盘受热、润湿和锡量排查立碑与连锡。
小电容为什么会立碑？
两端焊料熔化时间不一致时，先润湿的一端会把元件拉起。检查两侧铜皮散热、焊膏量、贴装偏移和预热是否均匀。若每次都是同一个焊盘先熔，优先查布局和热容量。
焊锡膏、助焊剂和吸锡带
焊锡膏含有焊料粉末和助焊剂，适合贴装后回流。单独的助焊剂帮助去除氧化膜、改善润湿，本身不提供连接所需的金属。吸锡带靠编织铜丝的毛细作用带走多余熔锡。
工具怎样分工？
手焊小阻容可先给一个焊盘上少量锡，对齐并固定一端，再焊另一端，最后复查第一端。多引脚器件先核对方向和对角定位。热风适合同时加热多处焊点，加热台可减小板上温差。温度和时间按焊料、封装和板材的工艺窗口确定。
返修前断开所有电源并确认储能已释放。使用局部抽烟设备，避免吸入助焊剂烟雾。保护邻近塑料件，待各端焊料完全熔化再取件，遇到阻力先停下检查，防止撕掉焊盘。
wiring|loom|一根一分二电源线，哪一段最容易热？|从分支电流、焊杯和热缩管检查整条线束。
先算主干
两个支路同时取 2 A 和 3 A，汇合处和主干都流过 5 A。若主干接点有 20 mΩ 接触电阻，只这一个点就会损失 0.1 V，局部耗散 0.5 W。
=I<sub>总</sub> = I₁ + I₂　　P<sub>接点</sub> = I<sub>总</sub>² R<sub>接点</sub>
焊杯与压接端子
先断电，逐端标记极性，按端子尺寸剥线，检查是否伤到铜丝。焊杯式接头要先套好热缩管并移远，固定两件，适量预上锡，再让焊杯和导体共同受热。先撤锡丝，再撤烙铁，冷却前保持静止。
压接式端子按厂商指定线径、剥线长度和压模加工。导体压接区和绝缘支撑区各有用途，随意给铜丝浸锡会改变压接后的受力。
把弯折留在柔软段
焊锡沿多股铜丝爬得太远，会形成一截刚性线段，反复弯折容易在硬软交界处断裂。热缩管覆盖裸露金属，另外设置线夹承受拉力。最后断电核对两端针脚、极性、各支路通断和正负间绝缘。
wiring|slip|导电滑环怎样让线束连续旋转？|把转速、通路和动态接触电阻放在一起看。
把导线分成固定端与旋转端
定子接固定线束，转子随机构运动。电刷贴着导电环滑动，电流跨过这个接触面，外部导线就不用随轴一直缠绕。需要穿轴时看过孔式，轴向空间紧时看盘式，小型装置也常见帽式。
两路电源线加一对差分线
供电和回流各占一路，差分信号再占两路，至少需要四条独立通路。若还需要参考地或屏蔽，要按实际接法另计。额定转速、寿命、每路电流和信号带宽需分别核对。
转起来才掉数据
假设回流触点电阻在旋转中变化 15 mΩ，电流为 4 A，参考电位就可能变化 60 mV。停转时测通断，很容易漏掉这类问题。可分别比较静止与转动、空载与带载时的误码率，再判断是否与接触变化有关。
wiring|usb-check|Type-C 母座焊好后，为什么只能单面用？|从两种插入方向定位接触、焊接与电路问题。
先分清外壳和信号脚
外壳固定脚承受插拔力，细小的触点传输电源、配置和数据。手焊前先核对封装与定位孔，对齐整排触点再固定。外壳焊得牢，不能证明背排触点也已润湿。
把现象分成两类
以简单 USB 2.0 受电设备为例。如果翻面后连供电也消失，先查 CC1、CC2 各自到下拉电阻或端口控制器的连接。若两面都供电，只有一面能传数据，就沿两组 D+、D− 触点检查对应网络。
断电检查顺序
拔掉线缆并断开其他电源。放大观察锡桥和偏移，按原理图逐一检查焊脚到测试点的连续性。相邻脚可能本来就同网，蜂鸣声要结合网络表判断。清洁时按助焊剂说明选择兼容的清洁方法，完全干燥后再测试。
dc|bootstrap|高侧 NMOS 能一直开着吗？|从栅源电压算出自举电容的压降。
先找电压的参考点
在相近工艺和耐压下，N 沟道 MOSFET 通常能以较小芯片面积获得较低的导通电阻，代价是高侧驱动要跟随源极浮动。若高侧源极升至 24 V，需要 10 V 栅源电压，栅极对地约为 34 V。
=V<sub>GS</sub> = V<sub>G</sub> − V<sub>S</sub> = 34 − 24 = 10 V
自举电容怎样跟着升高？
当开关节点被拉低，自举二极管导通，驱动电源给电容补充电荷。高侧导通后，电容下端随开关节点升高，上端也随之升高，给浮动驱动器供电。
一次高侧导通需要多少电荷？
总消耗包括栅电荷、驱动器静态电流积分和漏电等。假设合计 50 nC，允许自举电压下降 0.5 V。
=C<sub>boot</sub> ≥ Q<sub>总</sub> / ΔV = 100 nF
这是有效容量的下限估计。还要检查偏压降容、二极管压降、驱动欠压锁定和最短充电时间。普通自举电路若长期维持高侧导通，就会失去刷新机会。持续导通可考虑带电荷泵的驱动或独立浮动电源。
dc|commutation|四开关升降压，哪两只管子在切换？|沿着两座半桥追踪电感电流和死区。
在两个中点之间接入电感
左桥臂上、下管为 Q1、Q2，右桥臂上、下管为 Q4、Q3。左中点为 A，右中点为 B。约定正电流从 A 流向 B，电感电压取 u<sub>A</sub> − u<sub>B</sub>。
降压与升压
从 24 V 降到 12 V，右侧上管 Q4 保持导通。左侧 Q1 导通时电感电压为 +12 V，换到 Q2 时为 −12 V。两段等长，电流回到起点。
从 12 V 升到 24 V，左侧上管 Q1 保持导通。右侧 Q3 导通时 B 端接地，电感电压为 +12 V。换到 Q4 后，B 端接输出，电感电压为 −12 V。
死区里电流走哪里？
同一桥臂先关断原来的管子，稍等再开另一只，避免上下管同时导通。死区开始时电感电流会给开关节点寄生电容充放电。若正电流持续且节点完成换向，左桥臂死区可经 Q2 体二极管续流，右桥臂死区可经 Q4 体二极管向输出送电。电流反向时路径也会改变。
死区太短可能直通，过长则可能增加体二极管损耗。实际设置还取决于器件开关时间、驱动延迟和工况。图中的常通状态假定高侧驱动供电充足。
dc|buffer|超级电容还能撑几秒？|把串并联、转换效率和限流放进同一道题。
串并联后的容量
把一只 34 F 和一只 10 F 单体并联，得到 44 F。将十组相同的并联单元串联，等效电容为 4.4 F。假设整组由 24 V 放到 18 V。
=ΔE = ½ × 4.4 × (24² − 18²) = 554.4 J
负载只需要补足缺口
负载需要 80 W，主电源能提供 50 W，缺口为 30 W。假设变换效率固定为 90%，忽略电容内部损耗，储能端需提供约 33.3 W。
=t = ηΔE / ΔP ≈ 0.9 × 554.4 / 30 = 16.63 s
为什么可能提前退出？
电容电压从 24 V 降到 18 V 时，维持这份功率所需电流由 1.39 A 增至 1.85 A。若变换器的电容侧电流上限为 1.6 A，电压降至约 20.83 V 就无法完全补足缺口。按这个电压重算，满额补偿只能持续约 9.37 s。
实际还要检查单组电压、均衡、内阻压降与温升。总电压适合估算剩余能量，单组电压决定是否接近某个单体的边界。
wireless|mutual|用两次串联测量求互感|从串联顺接、反接读数算出 M 和 k。
两次读数怎样取得？
在断电、脱离补偿电容和负载的条件下，用相同的测试频率与等效模型分别测两只线圈的自感。保持间距和角度不动，把两只线圈串联测一次，再交换其中一只的两根线测一次。
取较大的串联电感为 L₊，较小的为 L₋。两只线圈流过相同电流，互感项在各自的磁链中都出现一次。
=L₊ = L₁ + L₂ + 2M<br>L₋ = L₁ + L₂ − 2M<br>M = (L₊ − L₋) / 4
为什么要除以四？
一次多出 2M，另一次减少 2M，两次相减就得到 4M。这里求的是互感幅值。若 L₁ = L₂ = 14 μH，测得 33.6 μH 和 22.4 μH，则 M = 2.8 μH。
=k = M / √(L₁L₂) = 2.8 / 14 = 0.20
把测量变成一条曲线
按横向偏移距离记录每组读数，再画出 k 随偏移的变化。若算出 k 大于 1，检查单位、接线、位置变化和测试频率是否过于接近自谐振点。磁片与附近金属也会改变测量结果。
wireless|tuning|用一对 14 μH 线圈算 LCC-S 参数|从目标增益反推补偿电感和三只电容。
从交流端口出发
取原副边自感均为 14 μH，互感为 2.8 μH，工作频率 100 kHz。原边输入 U₁ 是逆变桥输出的基波有效值，副边输出 U₂ 是等效交流负载上的有效值。采用理想调谐、忽略损耗的基波模型。
若想从 24 V 得到 12 V，目标增益为 0.5。先由增益确定原边串联补偿电感，再核对它小于原边自感。
=G = U₂ / U₁ ≈ M / L<sub>f</sub><br>L<sub>f</sub> = 2.8 / 0.5 = 5.6 μH
三个电容分别补偿什么？
令 ω = 2πf。原边并联电容 Cₚ 与 Lf 满足调谐条件，原边串联电容 Cₛ₁ 补偿 L₁ 与 Lf 的差值，副边串联电容 Cₛ₂ 补偿 L₂。
=Cₚ = 1 / (ω²L<sub>f</sub>) ≈ 452.3 nF<br>Cₛ₁ = 1 / [ω²(L₁ − L<sub>f</sub>)] ≈ 301.6 nF<br>Cₛ₂ = 1 / (ω²L₂) ≈ 180.9 nF
为什么还要算元件两端的电压？
原边线圈电流约为 24 / (ωLf) = 6.82 A。原边串联电容容抗约 5.28 Ω，乘以电流得到约 36 V 有效值，已高于输入基波有效值。选型还要核对峰值电压、纹波电流、等效串联电阻、温升和容差。
若线圈偏移使 k 降到 0.10，其他条件不变，理想交流输出约为 6 V。这个例子也解释了为什么固定互感下的恒压特性无法抵消错位。
wireless|carrier|接收端怎样把数据传回去？|从反射阻抗读懂负载调制与载波通信。
先区分识别和调节
独立 RFID 模块可以完成识别，但还要安排天线、供电和接口。若想让接收端持续上报电压或功率需求，可以把信息调制到已有的功率通道上。
把一个比特变成两种阻抗
以调谐的串联副边为例，取 ωM = 4 Ω。接收端切换一个小支路，使副边等效总电阻在 8 Ω 和 10 Ω 之间变化。反射到原边的电阻随之改变。
=R′₀ = 4² / 8 = 2 Ω　　R′₁ = 4² / 10 = 1.6 Ω
发射端可以从电压或电流包络中提取这种有节奏的变化，再按约定恢复数据。实际检测哪一个量，要看补偿网络和控制环如何响应。
线圈移动也会改变幅度
如果只判断幅度高低，负载阶跃和偏移也可能被当成数据。可以用已知前导序列建立参考，再按位定时采样并校验数据帧。调制深度增加通常有利于检测，也会加重输出扰动。
接收端发回的是调节请求。发射端仍需独立检查工作边界，在数据过期或反馈中断时退出原来的功率指令。`;

// Widgets are mounted only while their article is open.
const workbench = (() => {
  function coilDrawing() {
    function winding(y,color,id) {
      return '<g class="'+id+'" fill="none" stroke="'+color+'">'+
        Array.from({length:10},(_,i)=>'<ellipse cx="210" cy="'+y+'" rx="'+(78+6*i)+'" ry="'+(21+1.65*i)+'" stroke-width="2.4" opacity="'+(.56+.044*i)+'"/>').join('')+'</g>';
    }
    return '<svg class="pair" viewBox="0 0 420 230" fill="none" aria-hidden="true">'+
      '<path d="M210 14V216" stroke="#d4fbff" stroke-dasharray="3 6" opacity=".45"/>'+
      winding(164,"#5ab9ff","tx")+
      '<g class="flux" stroke="#85e8ee" stroke-width="1.3" stroke-dasharray="4 5">'+
      [28,64,103,141].map(r=>'<ellipse cx="210" cy="115" rx="'+r+'" ry="91"/>').join("")+
      '</g>'+winding(66,"#71f1cf","rx")+'</svg>';
  }
  function coupling(panel) {
    panel.className="instrument coupling";
    panel.innerHTML='<div>'+coilDrawing()+'</div><div class="dial"><label for="couple">耦合系数 k <output for="couple"></output></label>'+
      '<input type="range" id="couple" min="0" max="0.40" step="0.01" value="0.2">'+
      '<div class="meters"><span>互感 M<b></b></span><span>交流输出 U₂<b></b></span></div></div>'+
      '<figcaption>两只线圈均为 14 μH，Lf = 5.6 μH，U₁ = 24 V。理想 LCC-S 调谐，显示基波有效值。图中虚线亮度表示耦合强弱。</figcaption>';
    const slider=panel.querySelector("input");
    const [m,u]=panel.querySelectorAll("b");
    slider.oninput=()=>{
      const k=Number(slider.value);
      const mutual=k*14;
      panel.querySelector("output").textContent=k.toFixed(2);
      m.textContent=mutual.toFixed(2)+" μH";
      u.textContent=(24*mutual/5.6).toFixed(2)+" V";
      panel.querySelector(".flux").style.opacity=2*k;
      panel.querySelector(".rx").style.transform="translateX("+((.4-k)*145)+"px)";
    };
    slider.oninput();
  }
  function bridge(panel) {
    panel.className="instrument bridge";
    panel.innerHTML='<div class="modes"><button type="button">降压</button><button type="button">升压</button></div>'+
      '<svg viewBox="0 0 440 203" aria-label="左桥臂 Q1、Q2 与右桥臂 Q4、Q3 的中点之间连接电感" role="img">'+
      '<g stroke="#84a7c4" fill="none" stroke-width="2"><path d="M24 30H105V174H335V30H416 M105 102H170 q10 -30 20 0 q10 -30 20 0 q10 -30 20 0 q10 -30 20 0 q10 -30 20 0 H335"/>'+
      '<path d="M194 62h52l-9 -6m9 6-9 6" stroke="#71f1cf"/></g>'+
      '<g fill="#d2e4f0" font-size="16" text-anchor="middle"><text x="39" y="20">输入</text><text x="401" y="20">输出</text><text x="133" y="94">A</text><text x="307" y="94">B</text><text x="220" y="49">电流</text><text x="220" y="196">GND</text>'+
      [105,335].map(x=>'<circle cx="'+x+'" cy="102" r="4"/>').join("")+'</g>'+
      [[105,65,1],[105,138,2],[335,138,3],[335,65,4]].map(([x,y,n])=>'<g class="fet" transform="translate('+x+' '+y+')"><rect x="-35" y="-17" width="70" height="34" rx="8"/><text y="6" text-anchor="middle">Q'+n+'</text></g>').join("")+'</svg>'+
      '<figcaption aria-live="polite"></figcaption>';
    const modes=panel.querySelectorAll("button"), switches=panel.querySelectorAll(".fet");
    function show(boost) {
      const states=boost?["on","off","pwm","pwm"]:["pwm","pwm","off","on"];
      switches.forEach((el,i)=>el.setAttribute("class","fet "+states[i]));
      modes.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===boost)));
      panel.querySelector("figcaption").textContent=boost?
        "12 V → 24 V　Q1 常通，Q2 关断。Q3 与 Q4 互补切换，理想情况下 Q3 占空比为 50%。":
        "24 V → 12 V　Q4 常通，Q3 关断。Q1 与 Q2 互补切换，理想情况下 Q1 占空比为 50%。";
    }
    modes.forEach((b,i)=>b.onclick=()=>show(i));
    show(0);
  }
  function reserve(panel){
    panel.className="instrument reserve";
    panel.innerHTML='<div class="dial"><label for="limit">电容侧电流上限 <output for="limit"></output></label>'+
      '<input type="range" min="1.2" step="0.05" max="2.2" value="1.6" id="limit">'+
      '<div class="meters"><span>满额补偿时间<b></b></span><span>结束电压<b></b></span></div></div>'+
      '<figcaption>4.4 F，电压范围 24 V 至 18 V，补偿 30 W，效率 90%。<span></span></figcaption>';
    const slider=panel.querySelector("input");
    const [t,u]=panel.querySelectorAll("b");
    slider.oninput=()=>{
      const i=Number(slider.value);
      const v=Math.min(24,Math.max(18,30/(.9*i)));
      panel.querySelector("output").textContent=i.toFixed(2)+" A";
      t.textContent=(.9*2.2*(576-v*v)/30).toFixed(2)+" s";
      u.textContent=v===24?"—":v.toFixed(2)+" V";
      panel.querySelector("figcaption span").textContent=v===24?"初始电流已超限，无法补足功率。":v===18?"达到放电电压下限。":"先达到电流上限。";
    };
    slider.oninput();
  }
  function mount(note,article) {
    const sources={
      "note-gate":["Texas Instruments · 栅极驱动与米勒平台","https://www.ti.com/lit/an/slua105/slua105.pdf"],
      "note-bootstrap":["Texas Instruments · 栅极驱动电路基础","https://www.ti.com/lit/ml/slua618a/slua618a.pdf"],
      "note-commutation":["Texas Instruments · 四开关升降压控制","https://www.ti.com/lit/an/slyt765/slyt765.pdf"],
      "note-smd":["HSE · 焊接烟雾防护","https://www.hse.gov.uk/asthma/solderers.htm"],
      "note-tuning":["TU Delft · SS 与 LCC-S 补偿元件电压分析","https://pure.tudelft.nl/ws/portalfiles/portal/163085716/An_Improved_Peak_Voltage_Calculation_Method_for_Compensation_Components_in_S_S_and_LCC_S_Compensated_Wireless_Power_Transfer_Systems.pdf"]
    };
    if(sources[note.id]){
      const source=document.createElement("a");
      source.className="reference";
      const [label,href]=sources[note.id];
      source.href=href;
      source.textContent=label+" ↗";
      article.querySelector(".next").before(source);
    }
    const render={"note-commutation":bridge,"note-tuning":coupling,"note-buffer":reserve}[note.id];
    if(render){
      const panel=document.createElement("figure");
      render(panel);
      article.querySelector("h1").after(panel);
    }
  }
  return {mount,coilDrawing};
})();
