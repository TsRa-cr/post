/* A little generative score, built from oscillators, filtered air, delay and
   a stereo space. Nothing is streamed and audio always starts with a gesture. */
(() => {
  'use strict';
  const {sin,cos,PI,pow}=Math;
  const scales=[
    [50,57,62,66,69,73,76,78,81,85],
    [48,55,60,64,67,69,72,74,76,79],
    [45,52,57,60,64,67,69,72,76,79],
    [43,50,55,59,62,66,69,71,74,78]
  ];
  const tunes=[
    [4,-1,5,6,7,-1,5,4,3,-1,4,-1,5,-1,-1,-1,2,4,6,-1,5,4,3,-1,4,-1,6,5,4,-1,-1,-1],
    [3,4,5,-1,4,6,5,4,2,-1,3,4,5,-1,-1,-1,7,6,4,5,6,-1,4,3,5,4,3,2,4,-1,-1,-1],
    [5,-1,6,7,6,-1,4,3,4,-1,5,-1,2,-1,-1,-1,5,-1,4,2,3,4,5,-1,6,7,6,4,3,-1,-1,-1],
    [6,-1,7,-1,8,7,6,4,5,-1,-1,4,2,-1,-1,-1,7,-1,8,9,6,-1,4,3,4,-1,3,-1,2,-1,-1,-1]
  ];
  const beat=[.573,.375,.51,.656];
  const toHz=m=>440*pow(2,(m-69)/12);
  Faraway.makeSound=function(external){
    let ac=external,master,room,space,noise,bed,solo,place=0,live=false,until=-1;
    let timer=0,seq=0,interval=0,rendered=0,roomBuf,paused=false;
    let s=31935;
    function random(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
    function g(value=1){const node=ac.createGain();node.gain.value=value;return node}
    function stream(channels,len,fn){
      const buf=ac.createBuffer(channels,Math.floor(ac.sampleRate*len),ac.sampleRate);
      for(let i=0;i<channels;i++){
        const a=buf.getChannelData(i);
        for(let j=0;j<a.length;j++)a[j]=fn(j/ac.sampleRate);
      }
      return buf;
    }
    function connect(){
      const comp=ac.createDynamicsCompressor();
      comp.threshold.value=-13;comp.knee.value=14;comp.ratio.value=7;comp.attack.value=.005;comp.release.value=.31;
      const trim=g(.82);
      master=g();master.connect(comp).connect(trim).connect(ac.destination);
      noise=stream(1,7,()=>random()*2-1);
      room=ac.createConvolver();
      roomBuf=stream(2,3.65,t=>t<.021?0:(random()*2-1)*Math.min(1,(t-.021)*84)*Math.exp(-t*1.75));
      room.buffer=roomBuf;
      space=g(.31);room.connect(space).connect(master);
    }
    async function wake(){
      try{
        if(!ac){
          const AC=window.AudioContext||window.webkitAudioContext;
          ac=new AC({latencyHint:'interactive'});
        }
        if(!ac.startRendering&&ac.state==='suspended')await ac.resume();
        if(!master)connect();
        return true;
      }catch{return false}
    }
    function mixer(level,wet,at,fade=.04){
      const out=g(.0001);
      out.gain.setValueAtTime(.0001,at);
      out.gain.linearRampToValueAtTime(level,at+fade);
      out.connect(master);if(wet)out.connect(g(wet)).connect(room);
      return out;
    }
    function drop(node,t,d=.62){
      if(!node)return;
      if(node.gain.cancelAndHoldAtTime)node.gain.cancelAndHoldAtTime(t);
      else{node.gain.cancelScheduledValues(t);node.gain.setValueAtTime(node.gain.value,t)}
      node.gain.linearRampToValueAtTime(.00001,t+d);
      if(!external)setTimeout(()=>{try{node.disconnect()}catch{}},(d+.35)*1000);
    }
    function channel(parent,pan){
      if(!pan||!ac.createStereoPanner)return parent;
      const stereo=ac.createStereoPanner();stereo.pan.value=Math.max(-1,Math.min(1,pan));stereo.connect(parent);
      return stereo;
    }
    function env(target,amp,t,attack,duration,curve=.43){
      target.setValueAtTime(.000001,t);
      target.linearRampToValueAtTime(amp,t+attack);
      target.exponentialRampToValueAtTime(Math.max(.000001,amp*curve),t+attack+(duration-attack)*.28);
      target.exponentialRampToValueAtTime(.000001,t+duration);
    }
    function tone(parent,t,freq,amp,att,dur,pan=0,knots=null,type='sine',curve=.43){
      if(t<0||amp<=0||dur<=att)return;
      const o=ac.createOscillator(),vol=g();
      o.type=type;o.frequency.setValueAtTime(freq,t);
      if(knots)for(const [dt,hz] of knots)o.frequency.exponentialRampToValueAtTime(hz,t+dt);
      env(vol.gain,amp,t,att,dur,curve);
      o.connect(vol).connect(channel(parent,pan));o.start(t);o.stop(t+dur+.012);
    }
    function air(parent,t,duration,attack,vol,hz,Q=1,pan=0,end=hz){
      const wind=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=g();
      wind.buffer=noise;wind.loop=true;
      filter.type='bandpass';filter.Q.value=Q;
      filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
      env(gain.gain,vol,t,attack,duration,.73);
      wind.connect(filter).connect(gain).connect(channel(parent,pan));
      wind.start(t,random()*5);wind.stop(t+duration+.01);
    }
    function felt(parent,t,freq,v,pan=0,d=3.85,glass=false){
      tone(parent,t,freq,v,.013,d,pan);
      tone(parent,t,freq*1.0024,v*.38,.029,d*1.11,-pan*.86);
      tone(parent,t,freq*2.002,v*(glass?.36:.19),.004,d*.76,pan);
      tone(parent,t,freq*(glass?2.71:3.005),v*(glass?.19:.054),.002,d*.43,pan);
      tone(parent,t+.381,freq,v*.107,.062,d*.79,-pan);
    }
    function schedule(bus,i,t,j){
      const line=tunes[i],note=line[j%32],pulse=beat[i],scale=scales[i];
      if(note>=0){
        const level=(j%8===0?.11:.074)*(.89+.16*random());
        felt(bus,t,toHz(scale[note]),level,sin(j*.91)*.5,i===1?3.1:4.58,i===3);
      }
      if(j%8===0){
        let key=Math.floor(j/8)%4;
        const root=scale[0]+[0,-5,-3,-7][key];
        for(let [add,volume,s] of [[0,.11,0],[7,.055,.3],[12,.045,.45],[19,.019,.6]]){
          tone(bus,t+s,toHz(root+add),volume,.83,pulse*15,(s-.3)*1.5,null,'sine',.84);
        }
        air(bus,t,pulse*18,pulse*4.4,.15,i===2?440:245,.74,.35*sin(j),i===1?1070:620);
        if(i===1){
          const f=1450+420*random();
          for(let k=0;k<(j%16===0?3:2);k++){
            tone(bus,t+1.42+k*.17,f,.019,.028,.18,-.66,[[.037,f*1.36],[.122,f*.91]]);
          }
        }
        if(i===2)water(bus,t+.15,.33,.7);
        if(i===3&&key===2)felt(bus,t+1.8,toHz(86),.025,.71,5.74,true);
      }
    }
    function water(bus,t,v,x){
      air(bus,t,2.3,.28,.24*v,395,1.23,x,1060);
      air(bus,t+.064,1.68,.103,.099*v,3480,.75,x,926);
      for(let j=0;j<37;j++){
        const hz=258+random()*1592,at=t+.07+pow(random(),1.8)*1.23;
        tone(bus,at,hz,(.005+random()*.018)*v,.003,.08+random()*.15,x+random()*.22-.11,[[.067,hz*(1.12+random()*.36)]]);
      }
    }
    function call(bus,t,f,d,v,pan){
      const points=[[0,1],[.08,1.2],[.24,1.48],[.4,1.63],[.51,1.52],[.7,1.13],[.83,1.04],[1,.86]];
      for(let [partial,k] of [[1,.22],[2,.076],[3.01,.037],[4.005,.013],[5,.007]]){
        let osc=ac.createOscillator(),lvl=g(),vib=ac.createOscillator(),width=g(partial*1.95);
        vib.frequency.value=3.74;vib.connect(width).connect(osc.frequency);
        points.forEach(([u,r])=>osc.frequency.exponentialRampToValueAtTime(f*partial*r,t+d*u));
        env(lvl.gain,k*v,t,d*.26,d,.8);
        osc.connect(lvl).connect(channel(bus,pan));osc.start(t);osc.stop(t+d+.05);vib.start(t);vib.stop(t+d+.06);
      }
    }
    function feature(bus,i,t){
      if(i===0){
        air(bus,t,6.52,1.7,.32,98,1.45,-.24,490);
        call(bus,t+.12,112,4.23,.85,-.28);
        call(bus,t+2.82,153,3.94,.54,.26);
        felt(bus,t+.07,toHz(73),.069,.16,4.4,true);
        felt(bus,t+4.35,toHz(69),.085,-.25,3.68,true);
      }else if(i===1){
        air(bus,t,6.36,1.3,.17,367,.64,0,1986);
        const bells=[[0,76],[.3,84],[.56,81],[1.05,79],[1.67,72],[1.79,76],[2.81,84],[3.49,88],[4.12,81],[4.62,79]];
        for(let [dt,n] of bells)felt(bus,t+dt,toHz(n),.061+random()*.033,random()*1.3-.65,3.6,true);
        for(let f of [392,493.88,587.33])tone(bus,t+2.61,f,.024,.35,2.43,-.51,[[.3,f*1.005],[2.21,f*.973]],'sine',.9);
      }else if(i===2){
        air(bus,t,7.3,1.35,.24,630,.41,0,890);
        water(bus,t+.02,1.24,-.39);water(bus,t+1.96,1.04,.32);water(bus,t+4.03,.83,-.41);
        tone(bus,t+.08,96,.17,.009,.62,-.28,[[.19,62]]);
        felt(bus,t+1.25,329.63,.042,.55,6.1,true);
        felt(bus,t+3.4,493.88,.054,.27,4.6,true);
      }else{
        air(bus,t,7.2,1.6,.31,108,.9,.04,450);air(bus,t,6.7,2.1,.045,2300,.67,-.28,5600);
        for(let j=0;j<58;j++){
          const at=t+5.8*random(),x=random()*1.6-.8;
          air(bus,at,random()*.23+.08,.007,.019+random()*.055,2400+random()*6200,1.26,x,3800);
        }
        for(let [a,b] of [[.1,83],[.91,78],[2.48,74],[3.74,71],[4.52,78]])felt(bus,t+a,toHz(b),.051,cos(a)*.65,4.2,true);
        for(let j=0;j<3;j++)air(bus,t+1.53+j*1.38,.68,.085,.13,1270,.78,j%2?.23:-.23,3900);
      }
    }
    function pump(){
      if(!live||paused||!ac||!bed)return;
      if(interval<ac.currentTime-.3)interval=ac.currentTime+.04;
      while(interval<ac.currentTime+.35){schedule(bed,place,interval,seq++);interval+=beat[place]}
    }
    function begin(i,at=ac.currentTime){
      place=i;drop(bed,at,.85);bed=mixer(.87,.91,at,.66);
      interval=at+.045;seq=0;
      if(!external){clearInterval(timer);timer=setInterval(pump,140);pump()}
      return bed;
    }
    let intent=0;
    async function toggle(i){
      const req=++intent;
      if(live){live=false;drop(bed,ac.currentTime,.32);bed=null;clearInterval(timer);return false}
      if(!await wake())throw new Error('audio');
      if(req!==intent)return live;
      live=true;begin(i);return true;
    }
    function hush(){
      rendered++;
      if(solo&&ac)drop(solo,ac.currentTime,.18);
      solo=null;until=-1;
    }
    async function listen(i){
      if(solo&&ac&&ac.currentTime<until){hush();return false}
      const token=++rendered;
      if(!await wake())throw new Error('audio');
      if(rendered!==token)return false;
      const t=ac.currentTime+.018;
      solo=mixer(.96,1.43,t,.032);feature(solo,i,t);until=t+7.17;
      return true;
    }
    function journey(i){
      hush();place=i;if(live)begin(i);
    }
    function effect(kind,i=place,x=.4){
      if(!ac||!live||paused)return;
      const t=ac.currentTime+.008;
      if(kind==='stamp'){
        tone(master,t,152,.246,.003,.21,.03,[[.061,67]]);
        air(master,t,.18,.006,.117,970,1.08,0,220);
        air(master,t+.094,.109,.002,.07,3600,.45,.19,670);
      }else if(kind==='fold'){
        air(master,t,.43,.032,.052,650,.84,-.31,3220);air(master,t+.097,.28,.094,.067,2800,.84,.19,870);
      }else{
        const n=Math.max(0,Math.min(6,Math.floor(x*7)));
        felt(bed,t,toHz(scales[i][n+3]),.09,x*1.54-.77,2.35,i!==2);
        if(i===2)water(bed,t,.24,x-.5);
      }
    }
    function pause(val){
      paused=val;
      if(!ac||external)return;
      if(val){ac.suspend().catch(()=>{})}
      else if(live||solo)ac.resume().catch(()=>{});
    }
    async function scorePass(list){
      if(!external||!await wake())return;
      for(const e of list){
        if(e.kind==='music'){
          const out=begin(e.id,e.t);
          for(let j=0;j*beat[e.id]<e.duration;j++)schedule(out,e.id,e.t+.05+j*beat[e.id],j);
        }else if(e.kind==='listen')feature(mixer(.96,1.43,e.t,.04),e.id,e.t+.02);
        else if(e.kind==='fold'){
          air(master,e.t,.43,.032,.052,650,.84,-.31,3220);air(master,e.t+.097,.28,.094,.067,2800,.84,.19,870);
        }else if(e.kind==='stamp'){
          tone(master,e.t,152,.246,.003,.21,.03,[[.061,67]]);
          air(master,e.t,.18,.006,.117,970,1.08,0,220);
        }else if(e.kind==='tap'){
          const n=Math.max(0,Math.min(6,Math.floor(e.x*7)));felt(bed,e.t,toHz(scales[e.id][n+3]),.09,e.x*1.54-.77,2.35,e.id!==2);
        }
      }
    }
    return {toggle,listen,journey,effect,pause,hush,scorePass,get live(){return live},get active(){return !!solo&&ac.currentTime<until}};
  };
})();
