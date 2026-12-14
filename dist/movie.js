/* Render the moving card entirely on device. The fixed frame clock decouples
   animation, audio, and typography from the display refresh rate. */
(() => {
  'use strict';
  const F=Faraway,{print,clamp}=F;
  const fps=24,duration=10,rate=48000,total=fps*duration;
  const fast=typeof VideoEncoder==='function'&&typeof AudioEncoder==='function'&&
    typeof AudioData==='function'&&typeof VideoFrame==='function'&&typeof Mp4Muxer!=='undefined';
  const native=typeof MediaRecorder!=='undefined'&&!!HTMLCanvasElement.prototype.captureStream;
  const smooth=x=>{const v=clamp(x);return v*v*(3-2*v)};
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const check=signal=>{if(signal.aborted)throw new DOMException('Cancelled','AbortError')};
  async function prepareSound(i){
    const ctx=new OfflineAudioContext(2,rate*duration,rate);
    const mix=F.makeSound(ctx);
    await mix.scorePass([
      {kind:'music',t:.02,id:i,duration:8.95},
      {kind:'listen',t:.47,id:i},
      {kind:'tap',t:1.59,x:.53,id:i},
      {kind:'stamp',t:1.25}
    ]);
    const buf=await ctx.startRendering();
    for(let c=0;c<2;c++){
      const data=buf.getChannelData(c);
      for(let n=0;n<data.length;n++){
        let t=n/rate;
        data[n]*=smooth(t/.24)*smooth((duration-t)/1.84);
      }
    }
    return buf;
  }
  async function camera(i,values,W,H){
    const movie=print.sheet(W,H),ctx=movie.getContext('2d',{alpha:false});
    const layer=print.sheet(1,1);
    if(!await print.postcard(layer,i,values,true))throw new Error('Too many lines');
    const cover=values.style==='night',[stampX,stampY]=print.imprint(cover);
    const cut=cover?[0,0,1920,1360]:[58,55,1804,729];
    const box={w:Math.round(cut[2]*W/1920),h:Math.round(cut[3]*H/1360),index:i};
    const land=F.makeLand(box),sky=print.sheet(box.w,box.h),weather=F.makeWeather(sky,box);
    try{await land.ready()}catch(e){land.release();throw e}
    const W2=box.w,H2=box.h;
    let action=0;
    function render(t){
      const pace=t/duration;
      const angle=pace*Math.PI*1.37;
      const f=land.draw({src:i,dest:i,wipe:0,dir:1,clock:t+.67,x:.66*Math.cos(angle),y:.48*Math.sin(angle),focus:.27+.68*smooth(pace),cue:.84*Math.sin(Math.PI*smooth(t/7.5))});
      weather.draw(f);
      if(action===0&&t>=1.58){
        const x=W2*(cover?.58:.36),y=H2*(i===3?.39:.65);
        land.touch(x,y);weather.emit(i,x,y);action=1;
      }
      if(action===1&&t>=5.28){
        const x=W2*.72,y=H2*(i===3?.36:.72);
        land.touch(x,y);weather.emit(i,x,y);action=2;
      }
      ctx.save();ctx.scale(W/1920,H/1360);
      ctx.drawImage(land.canvas,...cut);ctx.drawImage(sky,...cut);
      ctx.drawImage(layer,0,0);
      const d=smooth((t-1.02)/.23);
      if(d>0){
        let scale=1+.85*(1-d)-.077*Math.sin(clamp((t-1.25)/.14)*Math.PI);
        ctx.globalAlpha=d;ctx.translate(stampX,stampY);ctx.scale(scale,scale);ctx.rotate((1-d)*.31);ctx.translate(-stampX,-stampY);
        print.postcardSeal(ctx,i,cover);
      }
      ctx.restore();
    }
    return {movie,render,release(){land.release();layer.width=sky.width=1}};
  }
  async function config(){
    if(!fast)return null;
    const audio={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:160000};
    try{
      if(!(await AudioEncoder.isConfigSupported(audio)).supported)return null;
      for(const [width,height,codec] of [[1440,1020,'avc1.4d0028'],[1152,816,'avc1.420020'],[960,680,'avc1.42001f']]){
        const video={codec,width,height,bitrate:Math.floor(width*height*5.7),framerate:fps,latencyMode:'realtime',avc:{format:'avc'}};
        if((await VideoEncoder.isConfigSupported(video)).supported)return {audio,video};
      }
    }catch{}
    return null;
  }
  async function encode(conf,buf,cam,progress,signal){
    const {width,height}=conf.video;
    const target=new Mp4Muxer.ArrayBufferTarget();
    const mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width,height,frameRate:fps},audio:{codec:'aac',sampleRate:rate,numberOfChannels:2},fastStart:'in-memory',firstTimestampBehavior:'offset'});
    let failure=null;
    const error=e=>failure=e;
    const audio=new AudioEncoder({output:(a,m)=>{try{mux.addAudioChunk(a,m)}catch(e){error(e)}},error});
    const video=new VideoEncoder({output:(v,m)=>{try{mux.addVideoChunk(v,m)}catch(e){error(e)}},error});
    try{
      audio.configure(conf.audio);video.configure(conf.video);
      const L=buf.getChannelData(0),R=buf.getChannelData(1);
      for(let j=0;j<L.length;j+=4096){
        check(signal);if(failure)throw failure;
        const n=Math.min(4096,L.length-j);
        let data=new Float32Array(n*2);data.set(L.subarray(j,j+n));data.set(R.subarray(j,j+n),n);
        const packet=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(j*1e6/rate),data});
        try{audio.encode(packet)}finally{packet.close()}
      }
      await audio.flush();
      for(let j=0;j<total;j++){
        check(signal);if(failure)throw failure;
        cam.render(j/fps);
        const ts=Math.round(j*1e6/fps);
        const frame=new VideoFrame(cam.movie,{timestamp:ts,duration:Math.round((j+1)*1e6/fps)-ts});
        try{video.encode(frame,{keyFrame:j%(fps*2)===0})}finally{frame.close()}
        if(j%3===0){progress(.09+.88*j/total);await delay(0)}
        const start=performance.now();
        while(video.encodeQueueSize>5){
          check(signal);if(failure)throw failure;
          if(performance.now()-start>8000)throw new Error('Encoder stalled');
          await delay(6);
        }
      }
      await video.flush();check(signal);if(failure)throw failure;
      mux.finalize();
      return new Blob([target.buffer],{type:'video/mp4'});
    }finally{
      if(video.state!=='closed')video.close();
      if(audio.state!=='closed')audio.close();
    }
  }
  async function realtime(sound,buf,cam,progress,signal){
    const mime=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
    if(!mime)throw new Error('Recording format unavailable');
    if(sound.state!=='running')await Promise.race([sound.resume(),delay(1600)]);
    if(sound.state!=='running')throw new Error('Audio permission');
    const track=sound.createMediaStreamDestination(),source=sound.createBufferSource();
    source.buffer=buf;source.connect(track);
    cam.render(0);
    const video=cam.movie.captureStream(fps),stream=new MediaStream([...video.getVideoTracks(),...track.stream.getAudioTracks()]);
    let recorder,parts=[];
    try{
      recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5900000,audioBitsPerSecond:160000});
      const finished=new Promise((ok,fail)=>{
        recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
        recorder.onerror=e=>fail(e.error);
        recorder.onstop=()=>ok(new Blob(parts,{type:mime.split(';')[0]}));
      });
      recorder.start();const t=performance.now();source.start();
      while((performance.now()-t)<duration*1000){
        check(signal);
        if(document.hidden)throw new Error('Keep the page visible');
        const now=(performance.now()-t)/1000;
        cam.render(now);progress(.09+.88*now/duration);
        await delay(Math.max(1,Math.round((Math.floor(now*fps)+1)*1000/fps-(performance.now()-t))));
      }
      recorder.stop();return await finished;
    }finally{
      try{source.stop()}catch{}
      if(recorder&&recorder.state!=='inactive')recorder.stop();
      stream.getTracks().forEach(s=>s.stop());
    }
  }
  let cachedConfig=config();
  async function create(id,values,progress,signal){
    check(signal);progress(.01);
    let sound,cam;
    try{
      const conf=await cachedConfig;
      if(!conf&&native){
        sound=new AudioContext();
        sound.resume().catch(()=>{});
      }
      const W=conf?.video.width||960,H=conf?.video.height||680;
      const score=prepareSound(id);
      cam=await camera(id,values,W,H);
      const buf=await score;
      check(signal);progress(.08);
      let blob;
      if(conf){
        try{blob=await encode(conf,buf,cam,progress,signal)}
        catch(err){
          if(!native||signal.aborted)throw err;
          cachedConfig=Promise.resolve(null);
          sound=new AudioContext();
          cam.release();cam=await camera(id,values,960,680);
        }
      }
      if(!blob&&native)blob=await realtime(sound,buf,cam,progress,signal);
      if(!blob?.size||blob.size<14000)throw new Error('No file');
      check(signal);progress(1);
      return blob;
    }finally{cam?.release();if(sound)sound.close().catch(()=>{})}
  }
  F.film={create,supported:!!((fast||native)&&window.OfflineAudioContext)};
})();
