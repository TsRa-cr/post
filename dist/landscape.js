/* The skies are painted plates. Independent planes have their own camera depth,
   the beacon and reflected light are evaluated for every pixel. */
(() => {
  'use strict';
  const F = Faraway;
  const clamp = (x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const ease = x=>x*x*(3-2*x);
  const bank = new Map();
  F.asset = name=>'assets/'+name+'.webp';
  F.picture = function(name){
    if(bank.has(name))return bank.get(name);
    const image=new Image();
    image.decoding='async';
    const task = new Promise((ok,fail)=>{
      image.onload=()=>ok(image);
      image.onerror=()=>{bank.delete(name);fail(new Error('图片未能载入 '+name))};
      image.src=F.asset(name);
    });
    bank.set(name,task);
    return task;
  };
  F.thumb = i=>i===0?'whalewide':F.places[i].id;
  F.clamp=clamp;
  F.reduce = matchMedia('(prefers-reduced-motion: reduce)');
  F.portrait = matchMedia('(max-aspect-ratio: 11/10)');
  const VS=`#version 300 es
  out vec2 uv;
  void main(){
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(p*2.-1.,0.,1.);
    uv=vec2(p.x,1.-p.y);
  }`;
  const FS=`#version 300 es
  precision highp float;
  precision highp int;
  in vec2 uv;
  uniform sampler2D bg0,bg1,whale;
  uniform vec4 box0,box1,ship;
  uniform vec2 size,gesture;
  uniform vec3 touch;
  uniform float angle,clock,cue,wipe,dir;
  uniform int src,dest;
  uniform bool portrait;
  out vec4 frag;
  float sq(float a){return a*a;}
  float sat(float x){return clamp(x,0.,1.);}
  float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
  float hash(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    return fract((h.x+h.y)*h.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  vec2 ratio(vec2 xy){return xy*vec2(size.x/size.y,1.);}
  float flare(vec2 delta,float r){
    vec2 v=delta/r;
    float d=length(v);
    return .52*exp(-d*2.)+.68*exp(-d*11.)+.18*exp(-abs(v.x)*2.8-abs(v.y)*64.);
  }
  vec3 amber=vec3(1.,.71,.25);
  vec3 beam(vec2 p,float scale,float sweep){
    float x=-p.x/scale;
    float y=abs((p.y/scale-x*sweep));
    float mask=smoothstep(-.024,.02,x)*fall(.0,1.,x)*fall(.0,.008+max(0.,x)*.138,y);
    return amber*(mask*.56+flare(p,.17*scale)*1.25);
  }
  float ripple(vec2 p){
    float radius=length(ratio(p-touch.xy));
    return exp(-touch.z*2.1)*sin(125.*(radius-touch.z*.25))*fall(.0,.074,abs(radius-touch.z*.25));
  }
  vec3 painted(sampler2D plate,int id,vec4 box){
    vec2 co=(uv*size-box.xy)/box.zw;
    float t=clock;
    vec2 st=co;
    float glisten=0.;
    float shimmer=0.;
    if(id>=2){
      float water=0.;
      if(id==2){
        float shore=portrait?.409:.633;
        water=smoothstep(shore,shore+.045,co.y);
        vec2 boat=portrait?(co-vec2(.656,.46))*vec2(6.1,17.1):(co-vec2(.66,.734))*vec2(10.,9.);
        water*=smoothstep(.93,1.06,length(boat));
        water*=fall(.79,.97,co.x-.29*(co.y-shore));
      }else{
        if(portrait){
          water=smoothstep(.383,.402,co.y)*fall(.00,.021,co.x-.49+(co.y-.38)*2.16)*fall(.46,.53,co.y);
        }else{
          water=smoothstep(.582,.602,co.y)*fall(.0,.022,co.x-.655+(co.y-.58)*.94)*smoothstep(.03,.28,co.x)*fall(.82,.92,co.y);
        }
      }
      if(water>.004){
        float a=sin(co.y*290.+t*1.9+sin(41.*co.x+co.y*74.+t*.66)*1.6);
        float b=sin(co.y*501.+t*2.75+cos(co.x*47.-co.y*156.-t*.53)*2.5);
        float c=sin(co.y*120.-t*1.42+co.x*21.);
        float click=touch.z<2.?ripple(uv):0.;
        st.y+=water*((a+b*.7+c*.6)*.0015+.006*click);
        st.x+=water*((b+a+c)*.00072+.003*click);
        glisten=water*(.08*(a+b)+.24*pow(max(0.,a*b),4.)+abs(click)*.5);
      }
    }
    vec3 lit=texture(plate,st).rgb;
    if(id==0){
      vec2 q=(uv*size-ship.xy-ship.zw*.5);
      float a=cos(angle),b=sin(angle);
      vec2 shipUV=mat2(a,-b,b,a)*q/ship.zw+.5;
      vec2 bulb=(shipUV-vec2(.537,.117))*vec2(1.,.5);
      vec2 compass=(shipUV-vec2(.626,.468))*vec2(1.,.5);
      float strength=.92+.13*sin(t*1.47)+cue*.65;
      vec4 ink=texture(whale,shipUV);
      float mask=step(0.,min(shipUV.x,shipUV.y))*step(max(shipUV.x,shipUV.y),1.);
      lit=mix(lit,ink.rgb,ink.a*mask);
      lit+=beam(bulb,.315,.026+.045*sin(t*.61))*strength;
      lit+=amber*flare(compass,.039)*(.34+.22*sin(t*2.)+cue*1.26);
      vec2 sun=co-(portrait?vec2(.647,.513):vec2(.788,.707));
      lit+=vec3(1.,.55,.18)*flare(sun*vec2(box.z/box.w,1.),.19)*(.29+.053*sin(t*1.3));
      if(cue>0.){
        float s=length(compass);
        float r=fract(t*.63);
        lit+=vec3(.99,.70,.37)*cue*.18*fall(.001,.004,abs(s-r*.54))*(1.-r);
      }
    }else if(id==1){
      vec2 sun=co-(portrait?vec2(.973,.094):vec2(.992,.002));
      sun.x*=box.z/box.w;
      float rayAngle=atan(sun.y,sun.x);
      float shafts=pow(.62+.23*sin(27.*rayAngle+t*.18)+.15*sin(59.*rayAngle-t*.28),2.);
      lit+=vec3(1.,.86,.47)*(.15+.36*cue)*shafts*fall(.03,.97,length(sun));
      vec2 train=co-(portrait?vec2(.25,.332):vec2(.49,.442));
      lit+=amber*flare(train*vec2(box.z/box.w,1.),.063)*(.31+cue*.94);
    }else{
      lit*=1.+glisten;
      if(id==2){
        float warm=smoothstep(.49,.82,lit.r-lit.b*.57);
        lit+=warm*(.078*sin(63.*co.x+co.y*28.+t*2.8)+.045*cos(52.*co.y-t*1.2)+.06*cue)*vec3(1.,.91,.56);
        vec2 lantern=co-(portrait?vec2(.754,.455):vec2(.722,.724));
        lit+=amber*flare(lantern*vec2(box.z/box.w,1.),.138)*(.55+.11*sin(t*2.)+cue*.7);
      }else{
        float high=fall(portrait?.19:.27,portrait?.31:.44,co.y);
        float emerald=smoothstep(.02,.18,lit.g-lit.r)*sat((lit.g-lit.b+.15)*4.)*high;
        float veil=.47+.19*sin(co.x*28.+co.y*7.+t*.82)+.17*cos(co.x*51.+12.*co.y-t*.66)+.17*sin(co.x*91.+sin(co.y*21.+t*.42)*2.+t*.51);
        lit*=1.+emerald*(veil-.52)*.77;
        lit+=vec3(.07,1.,.75)*emerald*(.09+cue*.26)*veil;
        vec2 beacon=co-(portrait?vec2(.607,.218):vec2(.742,.267));
        lit+=beam(beacon*vec2(box.z/box.w,1.),.62,.1+.055*sin(t*.54))*(.42+.33*sin(t*.88)+cue*.6);
      }
    }
    return lit;
  }
  void main(){
    vec3 rgb;
    if(wipe<=0.||src==dest){rgb=painted(bg0,src,box0);}
    else if(wipe>=1.){rgb=painted(bg1,dest,box1);}
    else{
      vec2 v=vec2(uv.x,uv.y);
      vec2 at=ratio(uv);
      float n=.19*noise(at*4.5+2.4)+.09*noise(at*10.)+.044*noise(at*24.)+.021*noise(at*59.)+.011*noise(at*147.);
      float r=(dir>0.?1.-v.x:v.x)*.65+.22*(1.-v.y)+n;
      float front=mix(-.15,1.38,wipe);
      float mixv=smoothstep(-.118,.113,front-r);
      if(mixv<=0.)rgb=painted(bg0,src,box0);
      else if(mixv>=1.)rgb=painted(bg1,dest,box1);
      else{
        rgb=mix(painted(bg0,src,box0),painted(bg1,dest,box1),mixv);
        rgb+=vec3(.98,.74,.43)*(.135*fall(.0,.102,abs(front-r))+.077*fall(.0,.009,abs(front-r)));
      }
    }
    frag=vec4(rgb,1.);
  }`;
  function device(canvas){
    let gl=canvas.getContext('webgl2',{powerPreference:'low-power',alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
    if(!gl)throw new Error('Canvas 2D');
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=Object.fromEntries('bg0 bg1 whale box0 box1 ship size gesture touch angle clock cue wipe dir src dest portrait'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
    const map=new Map();
    function bind(image,unit){
      gl.activeTexture(gl.TEXTURE0+unit);
      let tex=map.get(image);
      if(!tex){
        tex=gl.createTexture();map.set(image,tex);
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.generateMipmap(gl.TEXTURE_2D);
        if(map.size>7){
          for(const [key,val] of map){
            if(key!==image&&!inUse.includes(key)){gl.deleteTexture(val);map.delete(key);break}
          }
        }
      }else gl.bindTexture(gl.TEXTURE_2D,tex);
    }
    let inUse=[];
    gl.uniform1i(loc.bg0,0);gl.uniform1i(loc.bg1,1);gl.uniform1i(loc.whale,2);
    function draw(f,a,b,whale){
      inUse=[a,b,whale];bind(a,0);bind(b,1);bind(whale,2);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform4fv(loc.box0,f.b0);gl.uniform4fv(loc.box1,f.b1);gl.uniform4fv(loc.ship,f.ship);
      gl.uniform2f(loc.size,f.w,f.h);gl.uniform3fv(loc.touch,f.touch);
      for(let k of ['angle','clock','cue','wipe','dir'])gl.uniform1f(loc[k],f[k]);
      for(let k of ['src','dest','portrait'])gl.uniform1i(loc[k],Number(f[k]));
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    return {draw,release(){gl.getExtension('WEBGL_lose_context')?.loseContext()}};
  }
  function raster(canvas){
    const c=canvas.getContext('2d',{alpha:false});
    function draw(f,a,b,whale){
      c.setTransform(canvas.width/f.w,0,0,canvas.height/f.h,0,0);
      c.imageSmoothingQuality='high';
      function layer(image,rect,index){
        c.drawImage(image,...rect);
        if(index===0){
          const [x,y,w,h]=f.ship;
          c.save();c.translate(x+w*.5,y+h*.5);c.rotate(f.angle);c.drawImage(whale,-w*.5,-h*.5,w,h);
          const ax=w*.037,ay=-h*.383;
          const grad=c.createLinearGradient(ax,ay,ax-w*.31,ay);
          grad.addColorStop(0,'rgba(255,229,145,.84)');grad.addColorStop(1,'rgba(255,200,111,0)');
          c.beginPath();c.moveTo(ax,ay);c.lineTo(ax-w*.31,ay-.024*w);c.lineTo(ax-w*.31,ay+.028*w);c.closePath();c.fillStyle=grad;c.fill();
          c.restore();
        }
      }
      c.globalAlpha=1;layer(a,f.b0,f.src);
      if(f.wipe>0){c.globalAlpha=f.wipe;layer(b,f.b1,f.dest);c.globalAlpha=1}
    }
    return {draw};
  }
  F.makeLand=function(fixed){
    let canvas=fixed?document.createElement('canvas'):document.querySelector('#vista'),engine;
    function initDevice(){
      try{engine=device(canvas);canvas.dataset.mode='gl'}
      catch(err){
        const box=canvas.cloneNode(false);
        if(!fixed)canvas.replaceWith(box);
        canvas=box;
        engine=raster(canvas);canvas.dataset.mode='2d';
      }
    }
    initDevice();
    const images=new Map();
    let cacheReady=false, serial=0;
    const key=(i,portrait)=>[i,Number(portrait)].join('-');
    const bgname=(i,portrait)=>(i===0?'sky':F.places[i].id)+(portrait?'mob':'');
    const data={w:1,h:1,src:0,dest:0,portrait:false,dir:1,wipe:0,angle:0,clock:0,cue:0,ship:[],b0:[],b1:[],touch:[.5,.5,99],x:0,y:0,focus:0};
    let lastTouch=-10,px=.5,py=.5,whale;
    async function load(i,portrait=F.portrait.matches){
      const [img,ship]=await Promise.all([F.picture(bgname(i,portrait)),F.picture('whalecut')]);
      images.set(key(i,portrait),img);whale=ship;
      return img;
    }
    function fit(index,img,w,h,p,x,y,zoom){
      const ar=img.naturalWidth/img.naturalHeight;
      const expand=(1.034+zoom*.049);
      const W=Math.max(w,h*ar)*expand,H=W/ar;
      const anchorX=p?[.62,.54,.61,.59][index]:[.77,.73,.77,.755][index];
      const anchorY=p?[.544,.37,.35,.357][index]:[.63,.51,.55,.516][index];
      let left=(w-W)*anchorX,top=(h-H)*anchorY;
      if(p&&index===0&&W>w*1.32)left=Math.max(w-W,.82*w-.79*W);
      return [left-w*x*.009,top-h*y*.012,W,H];
    }
    function resize(){
      const w=fixed?.w||canvas.clientWidth,h=fixed?.h||canvas.clientHeight;
      if(!w||!h)return;
      const scale=fixed?1:Math.min(2,devicePixelRatio||1,Math.sqrt(3150000/(w*h)));
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      data.w=w;data.h=h;
      const portrait=fixed?false:F.portrait.matches;
      const request=++serial;
      const indices=[...new Set([data.src,data.dest])];
      if(indices.every(i=>images.has(key(i,portrait)))){
        data.portrait=portrait;cacheReady=true;
      }else{
        Promise.all(indices.map(i=>load(i,portrait))).then(()=>{
          if(serial===request&&[data.src,data.dest].every(i=>images.has(key(i,portrait)))){data.portrait=portrait;cacheReady=true}
        }).catch(()=>{});
      }
    }
    function draw(state){
      const f=data;
      if(!cacheReady)return null;
      let {w,h,portrait:p}=f;
      const ai=images.get(key(state.src,p)),bi=images.get(key(state.dest,p));
      if(!ai||!bi)return null;
      Object.assign(f,state);f.touch=[px,py,Math.max(0,state.clock-lastTouch)];
      f.b0=fit(f.src,ai,w,h,p,f.x,f.y,f.focus);
      f.b1=f.src===f.dest?f.b0:fit(f.dest,bi,w,h,p,f.x,f.y,f.focus);
      const drift=!fixed&&F.reduce.matches?0:1;
      const r=w/h;
      const baseW=p?Math.min(w*.96,h*.744):Math.min(w*.607,h*1.163);
      const W=baseW*(1+.028*f.focus+.005*drift*Math.sin(f.clock*.5));
      const H=W*.5;
      const u=p?.504:clamp(.689+(r-1.72)*.018,.659,.7);
      const v=p?clamp(.282+(r-.48)*.033,.272,.317):clamp(.418+(1.63-r)*.013,.403,.44);
      const cx=w*(u-.022*f.x-.009*drift*Math.sin(f.clock*.303)),cy=h*(v-.021*f.y-.011*drift*Math.sin(f.clock*.73+.12)-f.cue*.009);
      f.ship=[cx-W/2,cy-H/2,W,H];
      // The picture drifts with the air, the sound control stays under the pointer.
      f.berth=[w*u-baseW/2,h*v-baseW/4,baseW,baseW/2];
      f.angle=.017*drift*Math.sin(f.clock*.51+.65)+f.x*.023;
      engine.draw(f,ai,bi,whale);
      return f;
    }
    function point(f,i){
      if(i===0){
        const [x,y,w,h]=f.berth;
        if(f.portrait)return f.w/f.h>.72?[x+w*.815,y+h*.73]:[x+w*.24,y+h*.97];
        if(f.w<750&&f.h>=460)return [f.w*.638,f.h*.66];
        return [x+w*.211,y+h*1.015];
      }
      const [x,y,w,h]=fit(i,images.get(key(i,f.portrait)),f.w,f.h,f.portrait,0,0,0);
      const [ax,ay]=f.portrait?[[0,0],[.56,.269],[.289,.25],[.27,.258]][i]:[[0,0],[.694,.313],[.534,.366],[.644,.402]][i];
      const minX=i===2&&!f.portrait?f.w*(f.w<850?.598:.542):0;
      return [Math.max(minX,x+ax*w),y+ay*h];
    }
    function touch(x,y){px=x/data.w;py=y/data.h;lastTouch=data.clock}
    if(!fixed){
      canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>{initDevice();resize()});
    }
    if(fixed)data.src=data.dest=fixed.index;
    async function ready(){
      await load(data.src,false);
      data.portrait=false;cacheReady=true;
    }
    resize();
    return {get canvas(){return canvas},resize,load,draw,point,touch,data,ready,release(){engine?.release?.()}};
  };
})();
