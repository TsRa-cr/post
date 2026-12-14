/* The stamps, postmarks and postcards share the same print engine.
   All typesetting takes place locally at export resolution. */
(() => {
  'use strict';
  const F=Faraway, places=F.places;
  function sheet(w,h){
    let el=document.createElement('canvas');el.width=w;el.height=h;return el;
  }
  function picture(c,img,x,y,w,h,ax=.5,ay=.5){
    const factor=Math.max(w/img.width,h/img.height),a=w/factor,b=h/factor;
    c.drawImage(img,(img.width-a)*ax,(img.height-b)*ay,a,b,x,y,w,h);
  }
  function line(c,x,y,X,Y){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function diamond(c,x,y,r=7){
    c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.19,y-r*.23);c.lineTo(x,y-r);c.lineTo(x+r*.19,y-r*.23);
    c.lineTo(x+r,y);c.lineTo(x+r*.19,y+r*.23);c.lineTo(x,y+r);c.lineTo(x-r*.19,y+r*.23);c.closePath();c.fill();
  }
  const stock=sheet(210,210);
  {
    const c=stock.getContext('2d'),p=c.createImageData(210,210);
    let seed=41122;
    for(let i=0;i<p.data.length;i+=4){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      p.data[i]=63;p.data[i+1]=42;p.data[i+2]=27;
      p.data[i+3]=(seed/4294967296)**3*31;
    }
    c.putImageData(p,0,0);
  }
  function paper(c,w,h,col='#fbf6e9'){
    c.fillStyle=col;c.fillRect(0,0,w,h);
    c.fillStyle=c.createPattern(stock,'repeat');c.fillRect(0,0,w,h);
  }
  const glyphs=[
    'M-27-2 Q-23-13-10-10 C8-5 10-9 17-17 L21-12 29-15 Q23-5 17-4 Q6 11 -6 11 Q-23 10-27-2ZM-25 0q11 6 22 4m-16-7h.4M-8-11q-1-7-6-8m6 8q0-9 5-10',
    'M-14 9h28L9-12h-18ZM-4 9V1h8v8M-21-5l12-8L0-19l19 13M-24 8c4-15-1-18-5-24m4 16 8-8M24 9v-26m0 8 4-4M-30 11h60',
    'M-29 0 Q-10 9 28 0L20 9H-15ZM-12 3q1-27 20-14 6 5 5 13M-5 2v-15m20 0h12l-3-8h-6Z M21-13v14M-27 15q8-4 16 0t16 0 16 0',
    'M-29 12l12-9 8 3 4-22h10l5 24 11-4 8 8M-8-16h16M-5-16v-8H5v8m-12-8 7-5 7 5M-6-11H6M-8 2H8M0 7v6m-11-33-16-2m38 2 16-2M-24 16h48',
    'M-27-6 27-19 3 18 -6 4ZM-6 4 27-19M-6 4l-5 13 10-7'
  ];
  function cancel(c,index,x,y,r,rot=-.19,ink='#ac4336',waves=true){
    c.save();c.translate(x,y);c.rotate(rot);c.scale(r/100,r/100);
    c.globalAlpha*=.87;c.strokeStyle=ink;c.fillStyle=ink;c.lineJoin=c.lineCap='round';
    if(waves){
      c.lineWidth=2.9;
      for(let i=0;i<4;i++){
        let u=-17+i*11;
        c.beginPath();c.moveTo(-207,u);c.bezierCurveTo(-173,u-24,-149,u+18,-94,u-2);c.stroke();
      }
    }
    for(let [rad,lw] of [[96,3.9],[87,1.7],[56,2.3]]){
      c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.lineWidth=lw;c.stroke();
    }
    c.textAlign='center';c.textBaseline='middle';
    function arc(txt,dir,sz,step){
      c.font=sz+'px '+(dir>0?'Song, SimSun, serif':'Route, sans-serif');
      [...txt].forEach((t,i)=>{c.save();c.rotate(dir*(i-(txt.length-1)/2)*step);c.fillText(t,0,-dir*70);c.restore()});
    }
    arc(index<4?places[index].title:'远境邮局',1,22,.395);
    arc('FARAWAY POST',-1,13.7,.183);
    diamond(c,-71,0,8);diamond(c,71,0,8);
    c.save();c.scale(1.4,1.4);c.translate(0,2);c.lineWidth=2.15;c.stroke(new Path2D(glyphs[index]));c.restore();
    c.restore();
  }
  function stamp(canvas,index,img){
    const p=places[index],c=canvas.getContext('2d');
    const w=canvas.width=480,h=canvas.height=378;
    c.clearRect(0,0,w,h);
    c.save();
    paper(c,w,h,'#fff9e9');
    const ax=[.845,.701,.765,.814][index],ay=index===2?.42:.44;
    const frameX=24,frameY=23,frameW=w-48,frameH=h-105;
    picture(c,img,frameX,frameY,frameW,frameH,ax,ay);
    c.lineWidth=2.5;c.strokeStyle=p.ink;c.strokeRect(frameX,frameY,frameW,frameH);
    c.fillStyle=p.ink;c.textAlign='center';c.textBaseline='middle';
    c.font='57px Song, SimSun, serif';
    Array.from(p.title).forEach((ch,i)=>c.fillText(ch,w*.5+(i-1.5)*66,326));
    for(let k of [-1,1]){diamond(c,w*.5+k*150,328,11);line(c,w*.5+k*171,328,w*.5+k*206,328)}
    c.globalCompositeOperation='destination-out';c.fillStyle='#000';
    for(const y of [0,h]){
      for(let k=0;k<=21;k++){
        c.beginPath();c.arc(k*w/21,y,7.3,0,Math.PI*2);c.fill();
      }
    }
    for(const x of [0,w]){
      for(let k=0;k<=17;k++){
        c.beginPath();c.arc(x,k*h/17,7.3,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  const fontsReady=()=>Promise.all([
    document.fonts.load('36px Song','远境邮局'),document.fonts.load('32px Chronicle','Sea'),document.fonts.load('18px Route','POST'),
    document.fonts.load('30px Quill','鲸背上的邮差')
  ]).catch(()=>{});
  const stamps=[],pending=[];
  async function getStamp(i){
    if(stamps[i])return stamps[i];
    if(pending[i])return pending[i];
    pending[i]=Promise.all([F.picture(F.thumb(i)),fontsReady()]).then(([img])=>{
      const el=sheet(480,378);stamp(el,i,img);stamps[i]=el;return el;
    }).catch(e=>{pending[i]=null;throw e});
    return pending[i];
  }
  function printed(i){
    let c=sheet(480,378);c.setAttribute('aria-hidden','true');
    getStamp(i).then(img=>c.getContext('2d').drawImage(img,0,0)).catch(()=>{});
    return c;
  }
  function mark(i,col='#aa4338',size=340){
    let c=sheet(size,size);c.setAttribute('aria-hidden','true');
    fontsReady().then(()=>cancel(c.getContext('2d'),i,size*.5,size*.5,size*.495,-.22,col,false));
    return c;
  }
  function infoDate(date=new Date()){
    return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' . ');
  }
  function download(canvas,name){
    return new Promise((ok,fail)=>{
      canvas.toBlob(blob=>{
        if(!blob){fail(new Error('Unable to export'));return}
        const el=document.createElement('a');el.download=name+'.png';
        el.href=URL.createObjectURL(blob);document.body.appendChild(el);el.click();el.remove();
        setTimeout(()=>URL.revokeObjectURL(el.href),30000);ok(blob);
      },'image/png');
    });
  }
  function stripe(c,y,w){
    c.save();c.translate(-15,y);
    for(let i=0;i<w/52+2;i++){
      c.fillStyle=i%2?'#c6674a':'#2e5267';
      c.beginPath();c.moveTo(i*52,0);c.lineTo(i*52+32,0);c.lineTo(i*52+21,14);c.lineTo(i*52-11,14);c.closePath();c.fill();
    }
    c.restore();
  }
  const segment=globalThis.Intl?.Segmenter?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
  const split=s=>segment?[...segment.segment(s)].map(g=>g.segment):Array.from(s);
  // Balance the lines of a short message. Prefer phrase boundaries, avoid
  // stranded punctuation, and keep emoji sequences together.
  function wrap(c,str,max){
    const lines=[];
    for(const text of str.split(/\r?\n/)){
      if(!text||c.measureText(text).width<=max){lines.push(text);continue}
      const chars=split(text),n=chars.length;
      const width=[0],cost=Array(n+1).fill(Infinity),start=[];
      cost[0]=0;
      for(let k=0;k<n;k++)width.push(width[k]+c.measureText(chars[k]).width);
      for(let j=1;j<=n;j++){
        for(let i=j-1;i>=0;i--){
          const fill=(width[j]-width[i])/max;
          if(fill>1.004&&i<j-1)break;
          const left=chars[j-1],right=chars[j]||'';
          let score=cost[i]+1+(1-fill)**2;
          if(j<n){
            if(/[，。！？、；：）》」”.,!?…\s]/u.test(right)||/[（「《“]/u.test(left))score+=2;
            if(/[，。！？、；：,.!?\s]/u.test(left))score-=.09;
            if(/[A-Za-z0-9]/.test(left)&&/[A-Za-z0-9]/.test(right))score+=.52;
          }
          if(fill<.25&&i>0)score+=.68;
          if(score<cost[j]){cost[j]=score;start[j]=i}
        }
      }
      const rows=[];
      for(let end=n;end>0;end=start[end])rows.unshift(chars.slice(start[end],end).join('').trim());
      lines.push(...rows);
    }
    return lines;
  }
  function layoutText(c,x,base,max,area,value,size,face){
    let rows=[],pitch;
    do{
      c.font=size+'px '+face;pitch=size*1.49;rows=wrap(c,value,max);
      if(rows.length*pitch<=area)break;
      size-=1;
    }while(size>=12);
    if(rows.length*pitch>area)return false;
    rows.forEach((row,j)=>c.fillText(row,x,base+j*pitch,max));
    return true;
  }
  function printStamp(c,img,x,y,w,angle){
    c.save();c.translate(x,y);c.rotate(angle);
    c.shadowColor='#48290b49';c.shadowBlur=w*.026;c.shadowOffsetY=w*.015;
    c.drawImage(img,0,0,w,w*378/480);c.restore();
  }
  const imprint=cover=>cover?[1579,1187,101]:[1548,1044,115];
  function postcardSeal(c,index,cover){
    cancel(c,index,...imprint(cover),-.22,cover?'#fff6e2':'#a43d30');
  }
  async function postcard(canvas,index,values,layer=false){
    const [img,vignette]=await Promise.all([F.picture(F.thumb(index)),getStamp(index),fontsReady()]);
    const w=canvas.width=1920,h=canvas.height=1360;
    const c=canvas.getContext('2d'),p=places[index],isCover=values.style==='night';
    const recipient=values.to.trim()||'远方的你',from=values.from.trim()||'一位旅人';
    const message=values.text.trim()||p.defaultLine;
    const face='"Kaiti SC",STKaiti,KaiTi,Song,"Noto Serif CJK SC","Songti SC",serif';
    const date=infoDate();
    let ok=true;
    c.save();c.textBaseline='alphabetic';
    if(!isCover){
      paper(c,w,h);stripe(c,0,w);stripe(c,h-14,w);
      if(layer)c.clearRect(58,55,w-116,729);
      else picture(c,img,58,55,w-116,729,.68,index===0?.445:.48);
      const tint=c.createLinearGradient(0,502,0,784);tint.addColorStop(0,'rgba(7,21,42,0)');tint.addColorStop(1,'rgba(5,20,40,.63)');
      c.fillStyle=tint;c.fillRect(58,502,w-116,282);
      c.fillStyle='#fff8ec';c.font='85px Song, SimSun, serif';c.fillText(p.title,112,719);
      c.font='53px Chronicle, Georgia, serif';c.fillText(p.en,490,716);
      c.fillStyle='#223747';c.font='53px '+face;c.fillText('致  '+recipient,92,898,1080);
      c.fillStyle='#283b43';ok=layoutText(c,94,992,1110,248,message,46,face);
      c.fillStyle=p.ink;c.font='44px '+face;c.textAlign='right';c.fillText(from,1193,1269,990);c.textAlign='left';
      c.strokeStyle='#a591716c';c.lineWidth=2;line(c,1275,857,1275,1283);
      printStamp(c,vignette,1528,839,297,.045);
      if(!layer)postcardSeal(c,index,false);
      c.textAlign='center';c.fillStyle='#2c495b';c.font='33px Song, serif';c.fillText('远 境 邮 局',1572,1194);
      c.font='24px Route, sans-serif';c.fillText('FARAWAY POST    /    '+date,1572,1250);
    }else{
      if(!layer)picture(c,img,0,0,w,h,.682,.5);
      const tint=c.createLinearGradient(0,0,w*.78,h*.12);tint.addColorStop(0,'rgba(5,19,37,.84)');tint.addColorStop(.55,'rgba(4,16,36,.54)');tint.addColorStop(1,'rgba(3,12,36,0)');
      c.fillStyle=tint;c.fillRect(0,0,w,h);
      const edge=c.createLinearGradient(0,982,0,h);
      edge.addColorStop(0,'rgba(5,19,37,0)');edge.addColorStop(.67,'rgba(4,18,37,.28)');edge.addColorStop(1,'rgba(4,13,32,.52)');
      c.fillStyle=edge;c.fillRect(0,982,w,h-982);
      c.lineWidth=2;c.strokeStyle='#fff6d89e';c.strokeRect(45,45,w-90,h-90);
      c.fillStyle='#ffe0ac';c.font='54px Chronicle, Georgia, serif';c.fillText(p.en,128,192);
      c.fillStyle='#fff9ec';c.font='93px Song, serif';c.fillText(p.title,120,315);
      c.shadowColor='#0a1737';c.shadowBlur=14;c.font='55px '+face;c.fillText('致  '+recipient,126,514,745);
      ok=layoutText(c,126,613,745,363,message,48,face);
      c.font='48px '+face;c.fillText(from,126,1055,746);c.shadowBlur=0;
      c.font='28px Route, sans-serif';c.fillText('FARAWAY POST     /     '+date,126,1228);
      printStamp(c,vignette,1590,1081,229,.073);
      if(!layer)postcardSeal(c,index,true);
    }
    c.restore();return ok;
  }
  async function album(canvas){
    const images=await Promise.all(places.map((_,i)=>getStamp(i)));
    const w=canvas.width=1800,h=canvas.height=1890,c=canvas.getContext('2d');
    paper(c,w,h);stripe(c,0,w);stripe(c,h-14,w);
    c.textAlign='center';c.fillStyle='#253e55';
    c.font='92px Song, serif';c.fillText('远 境 邮 局',900,176);
    c.font='54px Chronicle, Georgia, serif';c.fillText('Faraway Post  ·  A Collection of Four',900,261);
    c.strokeStyle=c.fillStyle;c.lineWidth=2;
    line(c,134,330,852,330);line(c,948,330,1666,330);diamond(c,900,330,24);
    for(let i=0;i<4;i++){
      const x=196+i%2*747,y=441+Math.floor(i/2)*625,tilt=[-.049,.042,.033,-.046][i];
      printStamp(c,images[i],x,y,647,tilt);
      cancel(c,i,x+534,y+407,132,[.22,-.31,-.13,.19][i],'#8e382d');
    }
    line(c,134,1680,852,1680);line(c,948,1680,1666,1680);diamond(c,900,1680,24);
    c.font='37px Song, serif';c.fillText('风、花、灯、雪，都曾替你捎过一封信。',900,1760);
    c.font='29px Route, sans-serif';c.fillText(infoDate(),900,1822);
  }
  F.print={sheet,printed,mark,postcard,postcardSeal,imprint,album,download,infoDate,fontsReady};
})();
