// Ideal continuous-conduction converter and sampled PID demonstration models.
const models=(()=>{
  function converter({vin,out,L,frequency}){
    const ratio=out/vin;
    const buck=ratio<0.9, boost=ratio>1.1;
    const mode=buck?"Buck 降压":boost?"Boost 升压":"双桥升降压";
    const duty=buck?ratio:boost?1-1/ratio:ratio/(1+ratio);
    const first=buck?[1,4]:[1,3],second=boost?[1,4]:[2,4];
    const T=1000/frequency; // microseconds
    const pos=buck?vin-out:vin,neg=boost?vin-out:-out;
    const ripple=pos*duty*T/L;
    const mean=buck?2:2/(1-duty);
    function sample(f){
      const up=f<duty;
      const on=up?first:second;
      const amp=mean+ripple*((up?f/duty:(1-f)/(1-duty))-.5);
      return {up,on,amp,volt:up?pos:neg,a:on.includes(1)?vin:0,b:on.includes(4)?out:0};
    }
    return {mode,duty,first,second,T,pos,neg,ripple,mean,sample,
      rule:buck?"D = Uₒ / Uᵢ":boost?"D = 1 − Uᵢ / Uₒ":"D = Uₒ / (Uᵢ + Uₒ)"};
  }
  function response({kp,ki,kd,ref,disturb}){
    const dt=.001, steps=10000;
    const points=[];
    let y=0,v=0,I=0,peak=0,lastOutside=-1,first10=null,first90=null,limited=false;
    const perturb=disturb?5:0;
    for(let j=0;j<=steps;j++){
      const t=j*dt, e=ref-y;
      const p=kp*e, d=-kd*v;
      const command=p+I+d;
      const u=Math.min(4,Math.max(-4,command));
      if(command!==u) limited=true;
      if(j%10===0)points.push({t,y,u,p,i:I,d});
      if(y>peak)peak=y;
      if(y>=.1*ref&&first10===null)first10=t;
      if(y>=.9*ref&&first90===null)first90=t;
      if(t>=perturb&&Math.abs(e)>.02*ref)lastOutside=j;
      if(j===steps)break;
      if(command===u||e*(command-u)<0)I+=dt*ki*e;
      const du=disturb&&t>=5?-.35:0;
      const a=9*(u+du-y)-1.6*v;
      y+=dt*v;
      v+=dt*a;
    }
    return {points,limited,ref,disturb,error:ref-y,overshoot:100*Math.max(0,peak/ref-1),
      rise:first90===null?null:first90-first10,
      settle:lastOutside===steps?null:Math.max(0,(lastOutside+1)*dt-perturb)};
  }
  return {response,converter};
})();