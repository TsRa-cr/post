/* Fine weather and tangible details. The motion system runs in CSS pixels.
   Particles are deliberately separate from the brushwork of the landscapes. */
(() => {
  'use strict';
  const {sin,cos,PI,sqrt,abs,pow,exp}=Math;
  const F=Faraway,{clamp}=F,tau=PI*2;
  let seed=0xb67245;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const table=Array.from({length:218},()=>Array.from({length:7},rand));
  const fract=x=>x-Math.floor(x);
  function light(r,g,b){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=88;
    const c=canvas.getContext('2d');
    const grad=c.createRadialGradient(44,44,0,44,44,44);
    for(let [d,a] of [[0,1],[.08,.78],[.22,.38],[.56,.109],[1,0]])grad.addColorStop(d,'rgba('+[r,g,b,a]+')');
    c.fillStyle=grad;c.fillRect(0,0,88,88);return canvas;
  }
  const honey=light(255,187,86),snow=light(224,247,255),aqua=light(70,255,208);
  function paperLantern(){
    let canvas=document.createElement('canvas');canvas.width=180;canvas.height=250;
    const c=canvas.getContext('2d');c.translate(90,102);
    const shade=c.createRadialGradient(0,74,12,0,38,131);
    shade.addColorStop(0,'#fff6a3');shade.addColorStop(.18,'#ffb139');shade.addColorStop(.59,'#ff5826');shade.addColorStop(1,'#a42118');
    c.beginPath();c.moveTo(-43,76);c.lineTo(-67,-62);c.bezierCurveTo(-58,-99,56,-97,67,-62);c.lineTo(43,76);c.closePath();
    c.fillStyle=shade;c.fill();c.save();c.clip();
    c.strokeStyle='#5e13083b';c.lineWidth=2.5;
    for(let n=-5;n<6;n++){c.beginPath();c.moveTo(n*16,-90);c.lineTo(n*9.3,81);c.stroke()}
    for(let n=-65;n<75;n+=19){c.beginPath();c.moveTo(-70,n);c.quadraticCurveTo(0,n-20,70,n);c.stroke()}
    c.fillStyle='#ffef7066';
    for(let a=0;a<1800;a++)c.fillRect(rand()*140-70,rand()*170-90,1,1);
    c.restore();
    c.strokeStyle='#a33222';c.lineWidth=3;c.fillStyle='#fff8a1';c.beginPath();c.ellipse(0,75,43,12,0,0,tau);c.fill();c.stroke();
    c.strokeStyle='#ffd241';c.lineWidth=2;c.beginPath();c.moveTo(-40,76);c.lineTo(0,91);c.lineTo(37,76);c.stroke();
    c.fillStyle='#ba2014';c.fillRect(-3,91,6,36);
    return canvas;
  }
  const lamp=paperLantern();
  function flyer(c,x,y,size,rot,roll){
    c.save();c.translate(x,y);c.rotate(rot);c.scale(size/65,size/65);
    // Two wing panels, a folded belly and a keel, projected at the current bank angle.
    const vertices=[[42,0,1],[-31,26,2],[-17,2,3],[-19,0,-10],[-17,-2,3],[-31,-26,2]];
    const pts=vertices.map(([a,b,z])=>{
      const y=b*cos(roll)-z*sin(roll),d=z*cos(roll)+b*sin(roll);
      const lens=208/(208-d);
      return [a*lens,y*lens];
    });
    const faces=sin(roll)>0?[[0,4,5,'#e7bf86'],[0,3,4,'#b57846'],[0,2,3,'#f3d29c'],[0,1,2,'#fff6db']]:
                          [[0,2,1,'#e5c696'],[0,3,2,'#ad7144'],[0,4,3,'#ffdda3'],[0,5,4,'#fff9e0']];
    for(let [a,b,d,col] of faces){
      c.fillStyle=col;c.beginPath();c.moveTo(...pts[a]);c.lineTo(...pts[b]);c.lineTo(...pts[d]);c.closePath();c.fill();
    }
    c.restore();
  }
  function gull(c,x,y,r,t,rot,near){
    c.save();c.translate(x,y);c.rotate(rot);
    const a=sin(t),b=sin(t-.75);
    const flap=(.38+.62*pow(.5+.5*sin(t*.26),3.5));
    const shoulder=(-.23+.48*a*flap)*r;
    const wrist=(-.16+.48*b*flap)*r;
    c.beginPath();c.moveTo(-r,wrist);c.quadraticCurveTo(-r*.44,shoulder-r*.19,0,0);
    c.quadraticCurveTo(r*.44,shoulder-r*.19,r,wrist);
    c.quadraticCurveTo(.43*r,shoulder-.018*r,r*.085,.085*r);
    c.lineTo(.018*r,.165*r);c.lineTo(-.09*r,.08*r);c.quadraticCurveTo(-.48*r,shoulder-.02*r,-r,wrist);c.fillStyle=near?'#ffe8b7':'#fff5de';c.fill();
    c.restore();
  }
  F.makeWeather=function(canvas,fixed){
    const c=canvas.getContext('2d',{alpha:true});
    let w=1,h=1,pixel=1,S=1,scene=0,time=0,events=[],trail=[];
    let reduced=F.reduce.matches,lastPoint=0;
    const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};
    function shine(x,y,r,sprite=honey){
      c.drawImage(sprite,x-r,y-r,r*2,r*2);
    }
    function spark(x,y,r,col='#ffe9a6'){
      c.fillStyle=col;c.beginPath();c.moveTo(x-r,y);
      c.quadraticCurveTo(x,y,x,y-r*1.35);c.quadraticCurveTo(x,y,x+r,y);
      c.quadraticCurveTo(x,y,x,y+r*1.35);c.quadraticCurveTo(x,y,x-r,y);c.fill();
    }
    function resize(){
      w=fixed?.w||canvas.clientWidth||1;h=fixed?.h||canvas.clientHeight||1;
      S=clamp(Math.min(w/1100,h/700),.69,1.7);
      pixel=fixed?1:Math.min(devicePixelRatio||1,2,sqrt(2600000/(w*h)));
      canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
      c.setTransform(pixel,0,0,pixel,0,0);
    }
    function layer(f){
      const {clock:t,x:mx,y:my,cue:accent}=f;
      const compact=f.portrait;
      c.save();c.globalCompositeOperation='lighter';
      const lightColor=scene===3?snow:honey;
      const n=compact?57:104;
      for(let i=0;i<n;i++){
        const [a,b,d,e,g,k,l]=table[i];
        let x=w*fract(a+t*(.0024+e*.008)+.016*sin(t*.63+e*49))-mx*e*29;
        let y=h*fract(b-t*(.011*k+.003)+.012*cos(.7*t+l*18))-my*d*26;
        const r=S*(.55+pow(g,5)*1.52);
        let blink=.62+.38*sin(13*d+t*(.85+e*2.6));
        let alpha=(.16+pow(k,3)*.58)*blink*(y<h*.08?.42:1);
        if(scene===1)alpha*=.72;
        c.globalAlpha=clamp(alpha*(1+accent*.58));
        if(r>1.11)shine(x,y,r*7,lightColor);
        if(i%9===0&&e>.2)spark(x,y,r*2.88,scene===3?'#c3fff8':'#ffdf94');
        else dot(x,y,r,scene===3?'#e4ffff':'#ffe5a1');
      }
      c.restore();
    }
    function whaletail(f){
      const [x,y,W,H]=f.ship,t=f.clock;
      c.save();
      c.translate(x+W*.5,y+H*.5);c.rotate(f.angle);c.translate(-W*.5,-H*.5);
      c.globalCompositeOperation='lighter';
      for(let i=0;i<(f.portrait?69:145);i++){
        const [a,b,d,e,g,k,l]=table[i];
        const v=fract(t*(.04+.15*d)+a),u=v*1.06;
        const xx=(.65+.365*u+.018*sin(18*d+1.3*t))*W;
        const yy=(.755-.225*u-.37*pow(u,3)+sin(6.7*u+t+11*d)*.015+(b+e-1)*(.04+.17*u))*H;
        const r=(.38+.86*g+.48*f.cue)*S;
        c.globalAlpha=clamp(.87*pow(sin(v*PI),.88)*(.62+.38*sin(2.7*t+l*32)));
        if(k>.64)shine(xx,yy,10*r);
        if(k>.91)spark(xx,yy,3.2*r);else dot(xx,yy,r,'#ffd67b');
      }
      const stars=[[.47,.461],[.626,.468],[.311,.443],[.724,.417],[.424,.354],[.372,.481],[.767,.448],[.536,.118]];
      stars.forEach(([sx,sy],i)=>{
        let g=pow(.5+.5*sin(i*13.65+t*1.65),5),r=(2.6+6*g+f.cue*2)*S;
        c.globalAlpha=.26+.72*g;
        shine(W*sx,H*sy,r*2.3);spark(W*sx,H*sy,r,'#ffe8c7');
      });
      c.restore();
      if(reduced)return;
      for(let i=0;i<7;i++){
        let [a,b,d,e,g]=table[145+i],u=fract(a+t*(.026+.018*g));
        let xx=x+(.43-.65*u)*W;
        let yy=y+(.14+.096*b+.053*sin(t*.41+g*7)-.09*u)*H;
        c.globalAlpha=clamp(sin(PI*u)*2)*(.66+.32*e);
        gull(c,xx,yy,(4.5+6.7*d)*S,4.2*t+i*1.64,.57*(e-.5)+.06*sin(t+g),d>.52);
      }
      c.globalAlpha=1;
    }
    function petal(x,y,r,a,roll,k){
      c.save();c.translate(x,y);c.rotate(a);c.scale(r,Math.max(.1,abs(sin(roll)))*r);
      c.fillStyle=k>.73?'#ff7151':k>.41?'#ffdb75':'#fff5c6';
      c.beginPath();c.moveTo(1,0);c.bezierCurveTo(.4,-.5,-.67,-.8,-1,-.1);c.quadraticCurveTo(-.6,.87,1,0);c.fill();
      c.fillStyle='#fff6d866';c.beginPath();c.moveTo(.9,.03);c.quadraticCurveTo(-.18,-.46,-.89,-.11);c.quadraticCurveTo(-.31,.07,.9,.03);c.fill();
      c.restore();
    }
    function blooms(f,box){
      const [x,y,W,H]=box;
      let t=f.clock;
      const ox=x+W*(f.portrait?.255:.502),oy=y+H*(f.portrait?.312:.386);
      c.save();
      for(let n=0;n<24;n++){
        const [a,b,d,e,g]=table[n+116];
        const k=fract(a+.31*t+.025*sin(t*1.06));
        c.globalAlpha=.35*(1-k)*sin(k*PI);
        const xx=ox+S*(k*k*180+k*(b-.34)*81), yy=oy-S*(k*79+k*(d-.41)*22);
        shine(xx,yy,S*(21+37*k)*(.8+e*.3),snow);
      }
      for(let i=0;i<(f.portrait?36:62);i++){
        const [a,b,d,e,g,k,l]=table[67+i];
        const u=fract(a+t*(.018+.061*d));
        const xx=w*(u*1.18-.09)+sin(t*.55+e*25)*51*S-f.x*g*32;
        const yy=h*fract(b+t*(.026+.020*g)+sin(t*1.45+e*45)*.019)-f.y*g*31;
        if(yy<.09*h&&d<.7)continue;
        c.globalAlpha=.42+.48*d;
        petal(xx,yy,(2.2+pow(g,5)*8)*S,e*12+t*(.66+d),t*2.14+k*19,l);
      }
      c.restore();
    }
    function lantern(x,y,r,ang,alpha){
      c.save();c.translate(x,y);c.rotate(ang);c.globalAlpha=alpha;
      c.globalCompositeOperation='lighter';shine(0,r*.45,r*2.96);c.globalCompositeOperation='source-over';
      c.drawImage(lamp,-r*.9,-r*1.02,r*1.8,r*2.5);c.restore();
    }
    function lanterns(f,box){
      const [x,y,W,H]=box;
      const t=f.clock;
      for(let i=0;i<(f.portrait?9:16);i++){
        const [a,b,d,e,g]=table[i+65];
        const u=fract(a+t*(.021+.014*e));
        const xx=x+W*((f.portrait?.28:.41)+.33*b-.065*u+.024*sin(6*e+t*.38));
        const yy=y+H*((f.portrait?.31:.45)-u*.55);
        const r=(4+pow(d,3)*12)*(1-u*.39)*S;
        lantern(xx,yy,r,.14*sin(t*1.2+24*g),Math.min(.97,u*6,(1-u)*5));
      }
    }
    function flurry(f){
      const t=f.clock;
      const n=f.portrait?98:203;
      c.save();
      for(let i=0;i<n;i++){
        const [a,b,d,e,g,k,l]=table[i];
        const z=d*d;
        let x=fract(a+(.013+.036*z)*t+.018*sin(t*.82+e*5.1)+.043*sin(1.07*t+b*3)+.011*f.x)*w;
        let y=fract(b+t*(.036+.054*z)+.012*sin(.64*t+g*44))*h;
        let r=(.55+1.9*z)*S;
        c.globalAlpha=.32+.64*l;
        if(k>.87)shine(x,y,r*5,snow);
        else dot(x,y,r,'#e5fffe');
      }
      const v=fract((t+3.62)/9.9);
      if(v<.176){
        const p=v/.176;
        const X=w*(.57-.34*p),Y=h*(.05+.19*p);
        const gradient=c.createLinearGradient(X,Y,X+.107*w,Y-.06*h);
        gradient.addColorStop(0,'#e9ffed');gradient.addColorStop(1,'#b1ffeb00');
        c.strokeStyle=gradient;c.globalAlpha=sin(p*PI);c.lineWidth=S*1.37;
        c.beginPath();c.moveTo(X,Y);c.lineTo(X+.107*w,Y-.06*h);c.stroke();
        shine(X,Y,16*S,snow);
      }
      c.restore();
    }
    function flight(e,f,u){
      const [x,y,W,H]=f.ship;
      const X=x+W*.537,Y=y+H*.146;
      const arc=Math.min(h*.34,Math.hypot(X-e.x,Y-e.y)*.47);
      const bend=e.x<X?-1:1;
      const a=sqrt(u)*.31+u*.69;
      function pos(k){
        const m=sin(k*PI);
        return [e.x+(X-e.x)*k+bend*arc*.42*m*cos(.68*tau*k),e.y+(Y-e.y)*k-arc*.85*m+.19*arc*sin(k*tau)];
      }
      const [xx,yy]=pos(a),[tx,ty]=pos(a+.002);
      c.save();c.globalAlpha=clamp((1-u)*4);
      c.beginPath();
      for(let d=0;d<46;d++){let b=a*(.26+.74*d/45);c.lineTo(...pos(b))}
      c.lineWidth=1.8*S;c.setLineDash([3*S,7*S]);c.strokeStyle='#fff7ceca';c.stroke();
      c.setLineDash([]);shine(xx,yy,(22+sin(a*PI)*23)*S);
      flyer(c,xx,yy,(19+44*(1-a)+13*sin(a*PI))*S,Math.atan2(ty-yy,tx-xx),sin(a*tau*2)*.94);
      c.restore();
    }
    function wave(e,u){
      const X=e.x,Y=e.y;
      c.save();c.globalCompositeOperation='lighter';
      for(let i=0;i<22;i++){
        let [a,b,d,k]=table[e.seed+i];
        const angle=tau*a,r=S*(27+72*d)*pow(u,.59);
        const xx=X+cos(angle)*r,yy=Y+sin(angle)*r-u*43*S;
        c.globalAlpha=pow(1-u,2);
        shine(xx,yy,10*S,scene===3?aqua:honey);spark(xx,yy,S*(2.3+3.6*k));
      }
      c.restore();
    }
    function ribbon(e,u){
      const span=(202+u*491)*S,ox=e.x-.5*span,oy=e.y-u*119*S;
      const opacity=sin(u*PI);
      const veil=c.createLinearGradient(ox,0,ox+span,0);
      veil.addColorStop(0,'#53ffb800');veil.addColorStop(.24,'#5affc8cf');
      veil.addColorStop(.54,'#a8f9ff');veil.addColorStop(.8,'#77ffbbd4');veil.addColorStop(1,'#4d9aff00');
      const contour=[];
      for(let k=0;k<=64;k++){
        const m=k/64;
        let y=oy+S*(sin(m*8+2.75*u)*28+sin(m*13-u*1.6)*8);
        let h=S*(41+89*pow(sin(m*6+2.4*u),2)+34*pow(cos(m*9+4*u),2));
        contour.push([ox+m*span,y,h]);
      }
      c.save();c.globalCompositeOperation='lighter';
      c.fillStyle=c.strokeStyle=veil;
      // Translucent sheets of light share a single, gently curling lower edge.
      for(let i=12;i>=1;i--){
        let q=i/12;
        c.globalAlpha=opacity*(.018+.045*pow(1-q,2));
        c.beginPath();
        for(const [x,y] of contour)c.lineTo(x,y+q*4*S);
        for(let j=64;j>=0;j--){
          const [x,y,h]=contour[j];c.lineTo(x+q*h*.136,y-q*h);
        }
        c.closePath();c.fill();
      }
      c.beginPath();for(const [x,y] of contour)c.lineTo(x,y);
      for(const [width,strength] of [[14,.043],[6,.076],[1.4,.22]]){
        c.lineWidth=width*S;c.globalAlpha=opacity*strength;c.stroke();
      }
      c.restore();
    }
    function action(e,f){
      const u=clamp((time-e.t)/e.life);
      if(u===1)return false;
      if(reduced){
        if(performance.now()>=e.until)return false;
        shine(e.x,e.y,24*S,scene===3?aqua:honey);spark(e.x,e.y,6*S,'#fff9dd');return true;
      }
      if(time-e.t<.92)wave(e,(time-e.t)/.92);
      if(e.mode===0)flight(e,f,u);
      if(e.mode===1){
        c.save();
        for(let i=0;i<27;i++){
          const [a,b,d,g,k]=table[e.seed+i];
          const r=(62+325*a)*S*sqrt(u);
          const x=e.x+cos(tau*b)*r+u*(98+117*k)*S;
          const y=e.y+sin(tau*b)*r*.73+u*u*209*S-153*S*u;
          c.globalAlpha=clamp((1-u)*2);
          petal(x,y,S*(4+9*d),3.6*a+5.5*u+3*g,9*u+21*b,k);
        }
        c.restore();
      }
      if(e.mode===2){
        const xx=e.x+sin(u*7)*26*S-u*70*S;
        const yy=e.y-(e.y+112)*(.27*u+.73*pow(u,1.65));
        const r=S*(24+10*sin(u*PI*1.7))*clamp(u*10,.18,1);
        lantern(xx,yy,r,.085*sin(u*17),clamp((1-u)*7));
      }
      if(e.mode===3)ribbon(e,u);
      return true;
    }
    function emit(i,x,y){
      if(events.length>=14)events.shift();
      events.push({x,y,seed:Math.floor(rand()*107),t:time,mode:i,until:performance.now()+390,life:reduced?.38:[2.43,2.78,6.44,4.76][i]});
    }
    function track(x,y,swirl=false){
      if(reduced||time-lastPoint<.012)return;
      lastPoint=time;
      if(!swirl&&rand()<.34)return;
      const k=swirl?3:1;
      for(let j=0;j<k;j++){
        if(trail.length>=82)trail.shift();
        trail.push({x,y,t:time,dx:rand()-.5,dy:rand()-.5,r:.51+rand()*1.7,bright:swirl});
      }
    }
    function draw(f){
      time=f.clock;
      if(reduced!==(!fixed&&F.reduce.matches)){events=[];trail=[];lastPoint=0}
      reduced=!fixed&&F.reduce.matches;
      let previous=scene;scene=f.wipe<.48?f.src:f.dest;
      if(previous!==scene){events=[];trail=[]}
      c.clearRect(0,0,w,h);
      let box=f.wipe<.48?f.b0:f.b1;
      const alpha=f.src===f.dest?1:clamp(2*abs(.5-f.wipe));
      canvas.style.opacity=String(alpha);
      if(alpha<.02)return;
      layer(f);
      if(scene===0)whaletail(f);
      if(scene===1)blooms(f,box);
      if(scene===2)lanterns(f,box);
      if(scene===3)flurry(f);
      events=events.filter(e=>action(e,f));
      if(!reduced){
        c.save();c.globalCompositeOperation='lighter';
        trail=trail.filter(e=>{
          let u=clamp((time-e.t)/.78);
          if(u===1)return false;
          let x=e.x+u*34*e.dx,y=e.y+u*39*e.dy-u*18;
          c.globalAlpha=(1-u)*.76;
          const r=S*e.r*(1-u*.6);
          shine(x,y,r*6,scene===3?aqua:honey);
          if(e.bright||e.r>1.88)spark(x,y,r*2.1,scene===3?'#b4ffef':'#ffefba');
          return true;
        });
        c.restore();
      }
    }
    resize();return {draw,emit,track,resize};
  };
})();
