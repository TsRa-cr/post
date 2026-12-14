/* Navigation, input, and state. Only the four cancellations are persistent.
   Drafts are memory-only and never transmitted. */
(() => {
  'use strict';
  const F=Faraway,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const {places,print,clamp}=F;
  const world=$('#world'),field=$('#playfield'),wind=$('#wind'),listen=$('#listen');
  const box=$('#mailbox'),sheet=$('#sheet'),toastBox=$('#toast');
  const land=F.makeLand(),weather=F.makeWeather(wind),audio=F.makeSound();
  const ui={index:0,wanted:0,move:null,pending:0,inside:false,open:false,time:0,x:0,y:0,dx:0,dy:0,cue:0,focus:0,dirty:true,press:null};
  let prior=performance.now(),msgTime,whisperTime,lastAudio=0;
  const saveKey='faraway-post.ink.1';
  const drafts=new Map();
  let postal=0,stored=true;
  try{postal=(+localStorage.getItem(saveKey)||0)&15}catch{stored=false}
  const stamped=i=>!!(postal&(1<<i));
  const count=()=>places.filter((_,i)=>stamped(i)).length;
  const el=(tag,cn,text)=>{let n=document.createElement(tag);if(cn)n.className=cn;if(text!==undefined)n.textContent=text;return n};
  const icon=name=>'<svg aria-hidden="true" class="ic"><use href="#'+name+'"/></svg>';
  const button=(cls,label,svg,fn)=>{
    const b=el('button',cls);b.type='button';
    if(svg)b.innerHTML=icon(svg);
    b.append(document.createTextNode(label));b.addEventListener('click',fn);return b;
  };
  function message(text,delay=2400){
    clearTimeout(msgTime);(box.open?box:document.body).append(toastBox);
    toastBox.textContent=text;toastBox.classList.add('show');
    msgTime=setTimeout(()=>toastBox.classList.remove('show'),delay);
  }
  function motion(elem,frames,duration,delay=0){
    if(F.reduce.matches||!elem.animate)return;
    return elem.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.18,.73,.21,1)'});
  }
  function stampView(i){
    let s=el('span','paper-stamp');
    s.append(print.printed(i));return s;
  }
  const stops=places.map((p,i)=>{
    const stop=el('button','stop');stop.setAttribute('aria-label','前往'+p.title);
    stop.setAttribute('title',p.title);stop.setAttribute('aria-current',i===0?'true':'false');
    stop.append(stampView(i),el('span','sr',p.title));$('#stops').append(stop);
    stop.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||F.reduce.matches)return;
      const b=stop.getBoundingClientRect();
      stop.style.setProperty('--ty',((e.clientX-b.x)/b.width-.5)*19+'deg');
      stop.style.setProperty('--tx',-((e.clientY-b.y)/b.height-.5)*19+'deg');
    });
    stop.addEventListener('pointerleave',()=>{stop.style.removeProperty('--tx');stop.style.removeProperty('--ty')});
    stop.addEventListener('click',()=>visit(i));return stop;
  });
  function indicators(){
    $('#openAlbum').setAttribute('aria-label','集邮册，已收集 '+count()+' 枚，共 4 枚');
    $('#openAlbum').title='集邮册 · '+count()+' / 4';
    $('#badge').hidden=!postal;
    $('#read span').textContent=stamped(ui.index)?'重读来信':'拆开来信';
    $('#read use').setAttribute('href',stamped(ui.index)?'#letter':'#mail');
    stops.forEach((n,i)=>{
      let impression=n.querySelector('.visited');
      if(stamped(i)&&!impression){
        impression=el('span','visited');impression.innerHTML=icon('tick');
        n.firstElementChild.append(impression);
      }else if(!stamped(i)&&impression)impression.remove();
      n.title=places[i].title+(stamped(i)?' · 已盖戳':'');
      n.setAttribute('aria-label','前往'+n.title);
    });
  }
  function header(){
    const i=ui.index,p=places[i];
    world.classList.toggle('other',i!==0);
    document.documentElement.style.setProperty('--glint',p.accent);
    $('#placeEn').textContent=p.en;$('#placeName').textContent=p.title;
    $('#verse').replaceChildren(p.intro[0],document.createElement('br'),p.intro[1]);
    field.setAttribute('aria-label',p.alt);
    $('#ordinal').textContent='0'+(i+1);$('#fill').style.width=(i+1)*25+'%';
    $('#whisper').textContent=p.whisper;
    stops.forEach((n,k)=>n.setAttribute('aria-current',String(i===k)));
    indicators();syncListen(false);
    if(ui.inside)hint();
  }
  function next(d){visit((ui.wanted+4+d)%4,d)}
  async function visit(i,d=Math.sign(i-ui.index)||1){
    if(box.open||i<0||i>=4)return;
    ui.wanted=i;
    if(ui.move||i===ui.index){ui.pending++;return}
    const token=++ui.pending;
    try{
      const portrait=F.portrait.matches;
      await land.load(i,portrait);
      if(token!==ui.pending||ui.move||box.open)return;
      if(land.data.portrait!==portrait)await land.load(i,land.data.portrait);
      if(token!==ui.pending||ui.move||box.open)return;
      ui.move={from:ui.index,to:i,t:ui.time,d:d>=0?1:-1,updated:false};
      world.classList.add('moving');
      audio.journey(i);ui.cue=0;
      const intro=$('#intro');
      intro.getAnimations().forEach(a=>a.cancel());
      if(!F.reduce.matches)intro.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-22*ui.move.d)+'px)'}],{duration:248,easing:'ease-in',fill:'forwards'});
    }catch{ui.wanted=ui.index;message('风景加载失败，请再试一次')}
  }
  function travelFrame(){
    if(!ui.move)return {src:ui.index,dest:ui.index,wipe:0,dir:1};
    const m=ui.move,v=clamp((ui.time-m.t)/(F.reduce.matches?.01:1.04));
    if(!m.updated&&v>=.36){
      ui.index=m.to;m.updated=true;header();
      $('#intro').getAnimations().forEach(a=>a.cancel());
      for(let [i,n] of [$('.en-title'),$('#placeName'),$('#verse')].entries()){
        motion(n,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],670,i*58);
      }
    }
    if(v>=1){
      ui.move=null;world.classList.remove('moving');
      if(ui.wanted!==ui.index)visit(ui.wanted);
    }
    return {src:m.from,dest:m.to,wipe:v*v*(3-2*v),dir:m.d};
  }
  function syncListen(on){
    const txt=on?'停止聆听':places[ui.index].listen;
    listen.setAttribute('aria-pressed',String(on));listen.setAttribute('aria-label',txt);
    $('.beacon-label').textContent=txt;
  }
  function audioState(){
    for(let id of ['#sound','#quietSound']){
      const btn=$(id);
      const s=audio.live?'关闭配乐':'开启配乐';
      btn.setAttribute('aria-label',s);btn.setAttribute('aria-pressed',String(audio.live));btn.title=s;
      const label=btn.querySelector('.tool-name');if(label)label.textContent=s;
    }
  }
  async function toggleAudio(){
    try{await audio.toggle(ui.index);audioState()}
    catch{message('浏览器没有开启音频，请检查声音权限')}
  }
  function conjure(x,y,sound=true){
    ui.dirty=true;weather.emit(ui.index,x,y);
    if(!F.reduce.matches)land.touch(x,y);
    else setTimeout(()=>{ui.dirty=true},430);
    if(sound&&ui.time-lastAudio>.11){audio.effect('touch',ui.index,clamp(x/land.data.w));lastAudio=ui.time}
  }
  listen.addEventListener('click',async()=>{
    if(ui.move||!world.classList.contains('ready'))return;
    try{
      const on=await audio.listen(ui.index);
      syncListen(on);ui.dirty=true;
      if(on){
        const [x,y]=land.point(land.data,ui.index);
        conjure(x,y,false);
      }
    }catch{message('浏览器没有开启音频，请检查声音权限')}
  });
  $('#sound').onclick=toggleAudio;$('#quietSound').onclick=toggleAudio;audioState();
  function hint(){
    clearTimeout(whisperTime);$('#whisper').style.opacity='1';
    whisperTime=setTimeout(()=>$('#whisper').style.opacity='0',3500);
  }
  function immersive(on){
    ui.inside=on;ui.dirty=true;
    $('#inside').hidden=!on;world.classList.toggle('immersive',on);
    for(const s of ['.top','.bottom','.story','#listen'])$(s).inert=on;
    if(on){hint();$('#leave').focus({preventScroll:true})}
    else $('#immerse').focus({preventScroll:true});
  }
  $('#immerse').onclick=()=>immersive(true);$('#leave').onclick=()=>immersive(false);
  $('#photoBtn').onclick=async()=>{
    const c=print.sheet(land.canvas.width,land.canvas.height),ctx=c.getContext('2d');
    try{
      ctx.drawImage(land.canvas,0,0,c.width,c.height);ctx.drawImage(wind,0,0,c.width,c.height);
      await print.download(c,'远境邮局-'+places[ui.index].title);message('已生成风景照片');
    }catch{message('未能保存图片，请在浏览器中重试')}
  };
  let wheelLock=0,wheelSum=0,wheelLast=0;
  world.addEventListener('wheel',e=>{
    if(box.open||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    let d=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;
    if(e.deltaMode===1)d*=18;else if(e.deltaMode===2)d*=land.data.h;
    const now=performance.now();
    const idle=now-wheelLast>175;wheelLast=now;
    if(idle||Math.sign(wheelSum)!==Math.sign(d))wheelSum=0;
    if(ui.move||now<wheelLock||(!idle&&now<wheelLock+440&&Math.abs(d)<12))return;
    wheelSum+=d;
    if(Math.abs(wheelSum)>=43){next(wheelSum>0?1:-1);wheelSum=0;wheelLock=now+1000}
  },{passive:false});
  world.addEventListener('pointermove',e=>{
    if(box.open||e.pointerType==='touch'&&!ui.press)return;
    const {clientX:x,clientY:y}=e;
    ui.dx=x/land.data.w*2-1;ui.dy=y/land.data.h*2-1;
    const held=ui.press&&ui.press.id===e.pointerId;
    if(e.target===field)weather.track(x,y,held);
    if(held&&ui.inside&&ui.time-ui.press.last>.17&&Math.hypot(x-ui.press.lx,y-ui.press.ly)>23){
      if(ui.index===3||ui.index===1&&ui.time-ui.press.last>.36){conjure(x,y);ui.press.art=true;ui.press.last=ui.time;ui.press.lx=x;ui.press.ly=y}
    }
  });
  world.addEventListener('pointerleave',()=>{if(!ui.press){ui.dx=ui.dy=0}});
  field.addEventListener('pointerdown',e=>{
    if(box.open||e.button!==0||ui.press)return;
    field.setPointerCapture(e.pointerId);
    ui.press={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,last:ui.time,art:false};
  });
  field.addEventListener('pointerup',e=>{
    if(!ui.press||ui.press.id!==e.pointerId)return;
    const {x,y,art}=ui.press;ui.press=null;
    let xx=e.clientX-x,yy=e.clientY-y;
    if(e.pointerType==='touch')ui.dx=ui.dy=0;
    if(art||ui.move)return;
    if(Math.abs(xx)>54&&Math.abs(xx)>Math.abs(yy)*1.08)next(xx<0?1:-1);
    else if(Math.abs(yy)>67&&Math.abs(yy)>Math.abs(xx))next(yy<0?1:-1);
    else conjure(e.clientX,e.clientY);
  });
  field.addEventListener('lostpointercapture',e=>{if(ui.press?.id===e.pointerId)ui.press=null});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.repeat||box.open||e.isComposing)return;
    if(e.key==='Escape'&&ui.inside){immersive(false);return}
    if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();next(1)}
    if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();next(-1)}
    if(e.code==='KeyM')toggleAudio();
    if(e.code==='KeyF')immersive(!ui.inside);
    if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();conjure(land.data.w*.55,land.data.h*.58)}
  });
  let opening=null,modalRev=0,editing=null;
  function finishOpening(){
    if(!opening)return;
    clearTimeout(opening.timer);
    opening.sheetMotion?.cancel();
    opening.cover.remove();opening=null;
  }
  function openEnvelope(p,i){
    if(F.reduce.matches)return;
    const cover=el('div','mail-flight');
    cover.setAttribute('aria-hidden','true');
    cover.innerHTML='<div class="sleeve"><div class="inside-back"></div><div class="pocket-note"><span class="address"></span><i></i><i></i><i></i></div><div class="sleeve-base"></div><div class="crease"></div><div class="air-edge"></div><div class="flap"><div class="wax">'+icon('wing')+'</div></div></div>';
    cover.style.setProperty('--mail-color',places[i]?.ink||'#924236');
    cover.querySelector('.address').textContent=p.subject;
    cover.querySelector('.pocket-note').append(stampView(i===4?0:i));
    box.appendChild(cover);
    sheet.getAnimations().forEach(a=>a.cancel());
    let sheetMotion=sheet.animate([
      {opacity:0,transform:'translateY(14%) scale(.47) rotate(-1deg)'},
      {opacity:1,transform:'translateY(-.75%) scale(1.008) rotate(.12deg)',offset:.76},
      {opacity:1,transform:'none'}
    ],{duration:595,delay:715,easing:'cubic-bezier(.18,.71,.22,1)',fill:'backwards'});
    opening={cover,sheetMotion,timer:setTimeout(finishOpening,1340)};
    cover.onclick=finishOpening;
  }
  function show(type){
    finishOpening();
    ++modalRev;ui.wanted=ui.index;ui.pending++;ui.open=true;
    if(!box.open){box.showModal();audio.effect('fold')}
    box.className=type;sheet.replaceChildren();
    $('#dismiss').focus({preventScroll:true});box.scrollTop=0;
    motion(sheet,[{opacity:0,transform:'translateY(18px) rotateX(-4deg) scale(.972)'},{opacity:1,transform:'none'}],480);
  }
  function dismiss(){
    if(!box.open)return;
    finishOpening();
    editing?.abort();editing=null;
    box.close();ui.open=false;ui.dirty=true;modalRev++;
    document.body.append(toastBox);toastBox.classList.remove('show');audio.effect('fold');
  }
  box.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  box.addEventListener('click',e=>{if(e.target===box)dismiss()});
  $('#dismiss').onclick=dismiss;
  function placeStamp(i){
    postal|=1<<i;
    try{localStorage.setItem(saveKey,String(postal));stored=true}catch{stored=false}
    indicators();audio.effect('stamp');
  }
  window.addEventListener('storage',e=>{
    if(e.key===saveKey){postal=(+e.newValue||0)&15;indicators()}
  });
  function gotoPlace(i){
    dismiss();
    if(i!==ui.index)visit(i);else $('#read').focus({preventScroll:true});
  }
  function makeHeading(title,subtitle){
    const h=el('div','page-heading');
    let t=el('h2','',title);t.id='sheetTitle';
    h.append(el('span','kicker',subtitle),t);return h;
  }
  function read(i){
    const extra=i===4,p=extra?F.homecoming:places[i];
    const unseal=extra||!stamped(i);
    show('read-panel');
    const card=el('article','opened');
    const photo=el('div','illustration');
    const cover=el('picture','cover');
    const narrow=el('source');narrow.media='(min-width:781px)';
    narrow.srcset=F.asset((i===0||extra?'sky':p.id)+'mob');
    const front=el('img','illustration-art');front.alt='';
    front.src=F.asset(extra?'whalewide':F.thumb(i));front.style.objectPosition=['69% center','58% center','62% center','63% center','70% center'][i];
    cover.append(narrow,front);
    const whale=i===0||extra;
    const caption=el('div','caption');
    caption.append(el('span','',p.en),el('strong','',p.title));
    photo.append(cover);
    if(whale){const ship=el('img','mini-whale');ship.alt='';ship.src=F.asset('whalecut');photo.append(ship)}
    photo.append(caption);
    const paper=el('div','note parchment');
    const topline=el('div','topline');
    topline.innerHTML=icon('wing')+'<span>远境邮局</span><i></i><small>FARAWAY POST</small>';
    const body=el('section','letter-text');
    let title=el('h2','subject',p.subject);title.id='sheetTitle';body.append(title);
    p.letter.forEach(content=>body.append(el('p','',content)));
    const sign=el('div','signature');
    sign.append(el('span','',p.signer));
    const seal=el('div','cancel');seal.append(print.mark(i));
    sign.append(seal);
    const actions=el('div','note-actions');
    function foot(){
      actions.replaceChildren();
      if(extra){
        actions.append(button('light-link','回到集邮册','book',album),button('primary','写明信片','pen',()=>editor(ui.index)));
      }else if(!stamped(i)){
        actions.append(el('span','muted','盖戳后，邮票会收入集邮册。'),button('primary','盖上邮戳','seal',()=>{
          placeStamp(i);foot();seal.classList.remove('exists');
          body.parentElement.classList.add('fresh');
          actions.querySelector('.primary').focus({preventScroll:true});
          if(!stored)message('浏览器未开放本地存储，邮戳仅在本次打开时保留');
          $('#updates').textContent='已收集'+p.title+'邮票';
        }));
      }else{
        const full=count()===4;
        seal.classList.add('applied','exists');
        const tally=button('light-link','集邮册 '+count()+' / 4','book',album);
        let j=(i+1)%4;
        while(!full&&stamped(j))j=(j+1)%4;
        actions.append(tally,full?button('primary','读第五封信','letter',()=>read(4)):button('primary','前往'+places[j].title,null,()=>gotoPlace(j)));
      }
    }
    foot();
    paper.append(topline,body,sign,actions);card.append(photo,paper);sheet.append(card);
    if(unseal)openEnvelope(p,i);
  }
  function album(){
    show('album-panel');
    const card=el('section','album parchment');
    const h=makeHeading('旅行集邮册','The Stamp Album');
    const tally=el('p','tally','已收集 '+count()+' / 4');
    h.append(tally);card.append(h);
    let list=el('div','pocket');
    places.forEach((p,i)=>{
      let cell=el('button','pocket-stamp'+(stamped(i)?' owned':''));
      cell.setAttribute('aria-label',p.title+(stamped(i)?'，重读来信':'，去读信盖戳'));
      const holder=el('span','keepsake');
      holder.append(stampView(i));
      if(stamped(i))holder.append(print.mark(i));
      cell.append(holder,el('span','stamp-state',stamped(i)?'重读来信':'去读信盖戳'));
      cell.onclick=()=>{if(stamped(i))read(i);else if(i===ui.index)read(i);else gotoPlace(i)};
      list.append(cell);
    });
    card.append(list);
    const foot=el('div','album-actions');
    if(count()===4){
      const save=button('light-link','保存整册','save',async()=>{
        save.disabled=true;
        try{const art=print.sheet(1,1);await print.album(art);await print.download(art,'远境邮局-旅行集邮册');message('已生成整册图片')}
        catch{message('未能生成图片，请重试')}finally{save.disabled=false}
      });
      foot.append(save,button('primary','读第五封信','letter',()=>read(4)));
    }else{
      let j=ui.index;while(stamped(j))j=(j+1)%4;
      foot.append(el('span','muted','集齐四枚邮戳，拆开第五封信。'),button('primary','继续集邮','letter',()=>{if(ui.index===j)read(j);else gotoPlace(j)}));
    }
    card.append(foot);sheet.append(card);
  }
  function editor(index){
    show('write-panel');
    const rev=modalRev;
    const lifetime=editing=new AbortController();
    let selected=index,skin='paper',generation=0;
    const container=el('section','desk'),preview=el('div','preview');
    const picture=el('canvas','card-proof');picture.width=1920;picture.height=1360;
    picture.setAttribute('role','img');picture.setAttribute('aria-label','明信片预览');
    const options=el('div','skins');
    const switchers=[['paper','信笺'],['night','满版']].map(([type,name])=>{
      const b=button('skin',name,type==='paper'?'mail':'clip',()=>{skin=type;refresh()});
      options.append(b);return b;
    });
    const player=el('video','movie-proof');
    // Keep the exported soundtrack separate from the live ambient music.
    player.addEventListener('play',()=>audio.pause(true));
    player.addEventListener('pause',()=>audio.pause(document.hidden));
    player.hidden=true;player.controls=true;player.playsInline=true;
    player.setAttribute('aria-label','动态明信片预览');
    const progress=el('progress','progress');progress.max=100;progress.value=0;progress.hidden=true;
    progress.setAttribute('aria-label','短片制作进度');
    const media=el('div','print-media');media.append(picture,player);
    preview.append(media,options);
    const form=el('form','editor parchment');form.autocomplete='off';
    const heading=makeHeading('写张明信片','A Postcard for You');
    const label=el('div','scenes-label','选择风景');
    const scenes=el('div','choices');scenes.setAttribute('role','group');scenes.setAttribute('aria-label','选择风景');
    const picks=places.map((p,i)=>{
      const b=el('button','choice');b.type='button';b.title=p.title;b.setAttribute('aria-label',p.title);
      b.onclick=()=>{selected=i;refresh()};b.append(stampView(i));scenes.append(b);return b;
    });
    const row=el('div','addresses');
    function field(name,ph,max,area=false){
      const lbl=el('label','input-wrap'),bar=el('span','field-label',name),input=el(area?'textarea':'input','entry');
      lbl.append(bar,input);input.placeholder=ph;input.maxLength=max;
      input.setAttribute('aria-label',name);
      if(area)input.rows=4;
      input.addEventListener('input',refresh);
      return {lbl,bar,input};
    }
    const to=field('送给','远方的你',14),from=field('署名','一位旅人',14);
    const line=field('想说的话','写下想送给对方的那句话',80,true),num=el('span','counter');
    line.bar.append(num);
    const example=button('inspire','借用风景里的话','star',()=>{line.input.value=places[selected].defaultLine;refresh();line.input.focus()});
    line.bar.append(example);
    let d=drafts.get('current');
    if(d){to.input.value=d.to;from.input.value=d.from;line.input.value=d.text;skin=d.style}
    row.append(to.lbl,from.lbl);
    const save=button('primary','保存图片','save',async()=>{
      save.disabled=true;
      try{
        const ok=await refresh();
        if(!ok){line.input.focus();return}
        await print.download(picture,'远境邮局-'+places[selected].title+'-明信片');
        message('已生成 PNG 明信片，可以分享给收信人了',3100);
      }catch{message('未能生成明信片，请再试一次')}
      finally{save.disabled=false}
    });
    const note='文字只在本页处理，不会发送或上传。';
    const fine=el('p','fine',note);fine.setAttribute('role','status');
    const exports=el('div','export-actions');exports.append(save);
    let movie=null,making=null;
    const video=button('primary motion-export','制作短片','movie',exportFilm);
    video.title='生成带有风景动画和配乐的 10 秒视频';
    if(F.film?.supported)exports.append(video);
    form.append(heading,label,scenes,row,line.lbl,exports,progress,fine);
    form.addEventListener('submit',e=>{e.preventDefault()});
    container.append(preview,form);sheet.append(container);
    lifetime.signal.addEventListener('abort',()=>{making?.abort();revoke()});
    function lock(on){
      for(let item of [to.input,from.input,line.input,example,save,...picks,...switchers])item.disabled=on;
      progress.hidden=!on;
      form.setAttribute('aria-busy',String(on));
    }
    function revoke(){
      if(!movie)return;
      player.pause();audio.pause(document.hidden);player.removeAttribute('src');player.load();
      URL.revokeObjectURL(movie.url);movie=null;
      player.hidden=true;picture.hidden=false;
      video.innerHTML=icon('movie')+'制作短片';
      video.title='生成带有风景动画和配乐的 10 秒视频';
    }
    function releaseJob(job){
      if(making!==job)return;
      making=null;
      if(!movie){video.innerHTML=icon('movie')+'制作短片';video.title='生成带有风景动画和配乐的 10 秒视频'}
      lock(false);
    }
    async function exportFilm(){
      if(making){
        const priorJob=making;priorJob.abort();releaseJob(priorJob);
        fine.textContent='已取消，文字和版式仍然保留。';
        return;
      }
      if(movie){
        const link=el('a');link.download='远境邮局-'+places[selected].title+'-明信片.'+movie.ext;
        link.href=movie.url;document.body.append(link);link.click();link.remove();return;
      }
      if(!await refresh())return;
      toastBox.classList.remove('show');
      const job=making=new AbortController();
      lock(true);
      video.innerHTML=icon('close')+'取消制作';
      video.title='取消制作';
      try{
        const clip=await F.film.create(selected,drafts.get('current'),fraction=>{
          if(making!==job||job.signal.aborted)return;
          progress.value=Math.round(fraction*100);
          fine.textContent='正在本机绘制 10 秒有声短片 · '+progress.value+'%';
        },job.signal);
        if(job.signal.aborted||rev!==modalRev)return;
        movie={url:URL.createObjectURL(clip),ext:clip.type.includes('mp4')?'mp4':'webm',index:selected};
        player.src=movie.url;player.hidden=false;picture.hidden=true;
        video.innerHTML=icon('save')+'保存短片';video.title='保存 '+movie.ext.toUpperCase()+' 视频';
        fine.textContent='短片已就绪，可播放预览或保存到设备。';
        if(matchMedia('(max-width:780px)').matches)box.scrollTo({top:0,behavior:F.reduce.matches?'instant':'smooth'});
      }catch(err){
        if(!job.signal.aborted){
          fine.textContent='当前浏览器未能制作短片。可保存图片，或换用 Chrome 重试。';
          fine.classList.add('problem');
        }
      }finally{releaseJob(job)}
    }
    async function refresh(){
      if(making)return false;
      let seq=++generation;
      const values={to:to.input.value,from:from.input.value,text:line.input.value,style:skin};
      if(movie&&(movie.index!==selected||JSON.stringify(values)!==JSON.stringify(drafts.get('current'))))revoke();
      drafts.set('current',values);
      num.textContent=values.text.length+' / 80';
      line.input.placeholder=places[selected].defaultLine;
      switchers.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(skin==='night'))));
      picks.forEach((b,i)=>b.setAttribute('aria-pressed',String(selected===i)));
      const staged=print.sheet(1,1);
      try{
        const ok=await print.postcard(staged,selected,values);
        if(seq!==generation||rev!==modalRev)return false;
        if(!ok){
          fine.classList.add('problem');fine.textContent='换行太多了，请合并几行再保存。';
          line.input.setAttribute('aria-invalid','true');return false;
        }
        line.input.removeAttribute('aria-invalid');fine.classList.remove('problem');if(!movie)fine.textContent=note;
        picture.getContext('2d').drawImage(staged,0,0);
        return true;
      }catch{message('明信片预览暂时不可用，请重试');return false}
    }
    refresh();
  }
  $('#read').onclick=()=>{if(!ui.move)read(ui.index)};
  $('#openAlbum').onclick=album;
  $('#compose').onclick=()=>editor(ui.index);
  const reduce=F.reduce;
  function render(t){
    const dt=Math.min(.15,Math.max(0,(t-prior)/1000));prior=t;
    const active=audio.active;
    const current=listen.getAttribute('aria-pressed')==='true';
    if(active!==current)syncListen(active);
    const painting=!box.open||!!ui.move;
    if(painting)ui.time+=dt;
    if(!ui.dirty&&!ui.move&&(!painting||reduce.matches&&!active&&ui.cue<.001))return;
    const interactive=!reduce.matches&&painting;
    ui.dirty=false;
    const q=1-Math.exp(-4.8*dt),p=1-Math.exp(-3.4*dt);
    ui.x+=((interactive?ui.dx:0)-ui.x)*q;
    ui.y+=((interactive?ui.dy:0)-ui.y)*q;
    ui.focus=reduce.matches?0:ui.focus+(Number(ui.inside)-ui.focus)*p;
    ui.cue+=(Number(active)-ui.cue)*p;
    const mix=travelFrame();
    const f=land.draw({...mix,clock:reduce.matches?0:ui.time,x:ui.x,y:ui.y,focus:ui.focus,cue:ui.cue});
    if(!f){ui.dirty=true;return}
    if(!world.classList.contains('ready'))world.classList.add('ready');
    weather.draw(f);
    const [x,y]=land.point(f,ui.index),reverse=x>f.w-154;
    listen.style.left=clamp(x,29,f.w-29)+'px';listen.style.top=clamp(y,70,f.h-72)+'px';
    listen.classList.toggle('reversed',reverse);
  }
  function loop(now){
    const limit=box.open&&!ui.move?.12:1/66;
    if(ui.dirty||(now-prior)/1000>=limit)render(now);
    requestAnimationFrame(loop);
  }
  function resize(){
    land.resize();weather.resize();ui.dirty=true;
    land.load(ui.index).then(()=>{ui.dirty=true}).catch(()=>{});
  }
  new ResizeObserver(resize).observe(world);
  F.portrait.addEventListener('change',resize);
  F.reduce.addEventListener('change',()=>{ui.dirty=true});
  document.addEventListener('visibilitychange',()=>{
    prior=performance.now();audio.pause(document.hidden||$('.movie-proof')?.paused===false);ui.dirty=true;
  });
  indicators();header();
  land.load(0).then(()=>{
    ui.dirty=true;
    setTimeout(()=>{for(let i of [1,2,3])land.load(i).catch(()=>{})},780);
  }).catch(()=>message('未能载入动态风景，请刷新重试'));
  requestAnimationFrame(loop);
})();
