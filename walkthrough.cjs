const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events');
process.chdir(__dirname+'/proofs');
const preview=process.argv.includes('--proof'),repeat=process.argv.includes('--reuse');
const W=1440,H=900,fps=preview?6:24,seconds=39,rate=48000;
const home='http://127.0.0.1:11048/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const events=[
 [0,[885,555],false,0],
 [1.18,'#sound',true,.74],
 [2.48,'#listen',true,1.12],
 [3.63,[887,445],false,.96],
 [5.04,'#read',true,1.04],
 [6.45,[100,742],false,.57],
 [8.85,'.note-actions .primary',true,.99],
 [10.47,'.note-actions .primary',true,.31],
 [12.21,'#listen',true,.73],
 [12.92,[1150,669],true,.54],
 [14.57,'.stop:nth-child(3)',true,.85],
 [16.00,[667,615],true,.83],
 [16.69,[927,649],true,.52],
 [17.76,'#immerse',true,.89],
 [18.47,[103,708],false,.55],
 [20.21,'#leave',true,1.28],
 [21.23,'.stop:nth-child(4)',true,.81],
 [22.96,'#listen',true,.74],
 [23.94,[617,282],true,.66],
 [25.32,'#compose',true,1.02],
 [26.32,'textarea',true,.47],
 [27.36,[1370,783],false,.68],
 [29.76,'.skin:last-child',true,.88],
 [30.93,'.motion-export',true,.85],
 [31.86,[1390,788],false,.79],
 [35.19,'#dismiss',true,.85],
 [36.11,'.stop:first-child',true,.7],
 [37.51,[1290,510],false,1.1]
];
const note='今晚，海湾那头的灯闪了两下。一次是想你，一次是晚安。';
const mixlist=[
  {kind:'music',t:.02,id:0,duration:10.43},{kind:'listen',t:2.48,id:0},
  {kind:'fold',t:5.04},{kind:'stamp',t:8.85},{kind:'fold',t:10.47},
  {kind:'music',t:10.47,id:1,duration:4.10},{kind:'listen',t:12.21,id:1},
  {kind:'tap',t:12.92,x:.798,id:1},
  {kind:'music',t:14.57,id:2,duration:6.66},
  {kind:'tap',t:16,x:.463,id:2},{kind:'tap',t:16.69,x:.644,id:2},
  {kind:'listen',t:16.85,id:2},
  {kind:'music',t:21.23,id:3,duration:14.88},{kind:'listen',t:22.96,id:3},
  {kind:'tap',t:23.94,x:.43,id:3},{kind:'fold',t:25.32},
  {kind:'tap',t:26.85,x:.3,id:3},{kind:'tap',t:27.5,x:.44,id:3},
  {kind:'tap',t:28.16,x:.7,id:3},{kind:'tap',t:29.76,x:.21,id:3},
  {kind:'fold',t:30.93},{kind:'stamp',t:32.18},{kind:'fold',t:35.19},
  {kind:'music',t:36.11,id:0,duration:2.3},{kind:'tap',t:36.97,x:.4,id:0}
];
const keyframes=[.13,1.34,3.41,5.32,5.89,6.25,6.85,8.8,9.18,9.7,10.95,11.9,12.7,13.64,15.2,16.18,17.43,18.42,20.87,22.48,24.65,25.58,26.41,28.48,30.57,31.01,32.74,34.28,35.89,36.58,38.31];
async function score(page){
 const samples=await page.evaluate(async({mixlist,seconds,rate})=>{
    const ctx=new OfflineAudioContext(2,seconds*rate,rate);
    const sound=Faraway.makeSound(ctx);
    await sound.scorePass(mixlist);
    const wave=await ctx.startRendering();
    const L=wave.getChannelData(0),R=wave.getChannelData(1),pcm=new Int16Array(2*wave.length);
    for(let n=0;n<wave.length;n++){
      const t=n/rate;
      const amp=Math.min(1,t/.48,(seconds-t)/1.88)*32766;
      pcm[n*2]=L[n]*amp;pcm[n*2+1]=R[n]*amp;
    }
    let s='',bytes=new Uint8Array(pcm.buffer);
    for(let j=0;j<bytes.length;j+=24576)s+=String.fromCharCode(...bytes.subarray(j,j+24576));
    return btoa(s);
 },{mixlist,seconds,rate});
 fs.writeFileSync('tour.pcm',Buffer.from(samples,'base64'));
}
async function main(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--force-color-profile=srgb']});
 let encoder;
 try{
  const p=await browser.newPage({viewport:{width:W,height:H},acceptDownloads:true});
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate',{playbackRate:0});
  p.on('pageerror',e=>console.error('Page error:',e));
  p.on('console',m=>{if(m.type()==='error')console.error('console',m.text().slice(0,120))});
  // Give the scene renderer and the visual beat indicators a film clock.
  await p.addInitScript(()=>{
    window.studioTime=0;
    window.AudioContext=class extends OfflineAudioContext{
       constructor(){super(2,48000*44,48000)}
       get currentTime(){return window.studioTime}
    };
  });
  await p.route('**/post.js',async r=>{
    const prod=fs.readFileSync('../faraway/dist/post.js','utf8');
    let js=prod.slice(0,prod.lastIndexOf('  requestAnimationFrame(loop);'));
    js=js.replace('setTimeout(finishOpening,1340)','setTimeout(finishOpening,300000)').replace("setTimeout(()=>$('#whisper').style.opacity='0',3500)","setTimeout(()=>$('#whisper').style.opacity='0',300000)");
    js+=[
      '  window.deck={render,ui,land,weather,finishOpening,initialize(){prior=0;ui.time=0}};',
      '})();'
    ].join('\n');
    await r.fulfill({body:js,contentType:'text/javascript; charset=utf-8'});
  });
  await p.goto(home,{waitUntil:'load'});
  await p.evaluate(async()=>{
    await document.fonts.ready;await Promise.all(Faraway.places.map((_,i)=>deck.land.load(i)));
    deck.initialize();
    deck.ui.dirty=true;deck.render(0);
    const pointer=document.createElement('div');pointer.id='cursor-for-recording';
    pointer.style.cssText='position:fixed;top:0;left:0;width:52px;height:52px;pointer-events:none;z-index:999999;transform-origin:0 0';
    pointer.innerHTML='<div id="tap-pulse" style="position:absolute;width:64px;height:64px;border-radius:50%;border:1.5px solid #fff6da;top:-32px;left:-32px;box-shadow:0 0 6px #1232;opacity:0"></div><svg viewBox="0 0 24 30" width="23" height="29" style="position:absolute;left:-2px;top:-2px;filter:drop-shadow(0px 2px 2px #13213288);transform-origin:top left"><path d="M2 2L3 24L9 18L13.5 28L18 26L13.5 16L22 16Z" fill="#fffcf1" stroke="#10223e" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.body.appendChild(pointer);
    const active=new Map();
    window.walk=({t,x,y,age,opacity})=>{
      const panel=document.querySelector('#mailbox');
      const parent=panel.open?panel:document.body;
      if(pointer.parentElement!==parent)parent.appendChild(pointer);
      pointer.style.transform='translate('+x+'px,'+y+'px)';
      pointer.style.opacity=opacity;
      const disk=pointer.firstElementChild;let a=Math.max(0,Math.min(1,age/.52));
      disk.style.opacity=String(Math.pow(1-a,1.2)*.94);disk.style.transform='scale('+(.12+Math.sqrt(a)*1.02)+')';
      pointer.lastElementChild.style.transform='scale('+(1-.29*Math.sin(Math.PI*Math.min(1,age/.24)))+')';
      if(t>=6.38)deck.finishOpening();
      deck.render(t*1000);
      for(const anim of document.getAnimations()){
        if(!active.has(anim)){active.set(anim,t);anim.pause()}
        anim.currentTime=(t-active.get(anim))*1000;
      }
      return [deck.ui.index,panel.className,panel.open,!!deck.ui.move,document.querySelector('#sheetTitle')?.textContent];
    };
  });
  await p.addStyleTag({content:'textarea{caret-color:transparent !important}#sheet {scroll-behavior:auto !important}'});
  if(!preview){
    await score(p);console.log('Score rendered.');
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-f','s16le','-ar','48000','-ac','2','-i','tour.pcm','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','16','-preset','medium','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','192k','-af','volume=3.5dB','-movflags','+faststart','tour.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
    encoder.on('error',e=>console.error(e));
  }
  let idx=1,last=events[0][1],goal=null,press=-20,typed=0,video=false;
  const clamp=x=>Math.max(0,Math.min(1,x));
  for(let j=0;j<Math.round(seconds*fps);j++){
   const t=j/fps;
   await p.evaluate(t=>window.studioTime=t,t);
   const item=events[idx];
   let [x,y]=last;
   if(item&&t+.00001>=item[0]-item[3]){
     const [stamp,sel,click,move]=item;
     if(!goal)goal=Array.isArray(sel)?sel:await p.evaluate(s=>{const el=document.querySelector(s);if(!el)return false;const r=el.getBoundingClientRect();return [r.left+r.width*.5,r.top+r.height*(s==='textarea'?.33:.5)]},sel);
     if(!goal)throw Error('Missing '+sel+' at '+t);
     const f=clamp(1-(stamp-t)/move),u=f*f*f*(10+f*(-15+f*6));
     x=last[0]*(1-u)+goal[0]*u;
     y=last[1]*(1-u)+goal[1]*u-47*Math.sin(u*Math.PI)*Math.min(1,Math.hypot(last[0]-goal[0],last[1]-goal[1])/460);
     await p.mouse.move(x,y);
     if(t+.00001>=stamp){
       if(click){
        press=t;
        const hit=await p.evaluate(([x,y])=>{let el=document.elementFromPoint(x,y);const b=el?.closest('button')||el;return [b?.id,b?.className]},[x,y]);
        console.log(t.toFixed(2),'act',sel,hit.join(' / '));
        await p.mouse.click(x,y);
        if(sel==='.motion-export'){
          await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2||document.querySelector('.fine.problem'),null,{timeout:80000,polling:150});
          if(await p.locator('.fine.problem').count())throw Error('Export failed in browser');
          await p.evaluate(()=>{const v=document.querySelector('video');v.muted=true;v.controls=false});
          video=true;
        }
       }
       idx++;last=goal;goal=null;
     }
   }
   if(t>26.5&&t<29.4){
     const n=Math.min(note.length,Math.ceil((t-26.5)*10.74));
     if(n!==typed){typed=n;await p.evaluate(str=>{const e=document.querySelector('textarea');e.value=str;e.dispatchEvent(new Event('input',{bubbles:true}));},note.slice(0,n))}
   }
   if(video&&t>30.94&&t<35.18){
      await p.evaluate(async sec=>{const v=document.querySelector('video');await new Promise(ok=>{v.addEventListener('seeked',ok,{once:true});v.currentTime=sec})},t-30.94);
   }
   const opacity=clamp((t-.38)*3)*clamp((37.2-t)*2.6);
   const status=await p.evaluate(q=>window.walk(q),{t,x,y,age:t-press,opacity});
   if(j%(4*fps)===0)console.log('time',t,status.join(' / '));
   const proof=keyframes.find(s=>Math.round(s*fps)===j);
   if(preview&&!proof)continue;
   const info=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true,optimizeForSpeed:true});
   const raw=Buffer.from(info.data,'base64');
   if(proof)fs.writeFileSync('tour-'+String(Math.round(proof*100)).padStart(4,'0')+'.jpg',raw);
   if(encoder&&!encoder.stdin.write(raw))await once(encoder.stdin,'drain');
  }
  if(encoder){
    const closed=once(encoder,'close');
    encoder.stdin.end();const [code]=await closed;encoder=null;
    if(code!==0)throw Error('Encoding failed '+code);
  }
 }finally{if(encoder)encoder.stdin.end();await browser.close()}
}
main().catch(e=>{console.error(e);process.exit(1)});
