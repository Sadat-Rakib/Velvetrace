
(function(){
  var root=document.documentElement;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small=function(){return innerWidth<=820};
  /* layout unit from the real content width (excludes the scrollbar) */
  function setUnit(){var w=root.clientWidth;root.style.setProperty('--u',(small()?Math.min(w/390,1.5):w/1440)+'px')}
  setUnit();addEventListener('resize',setUnit);

  /* motion: On plays the loops and the marquee, Off holds them still */
  var paused=false;
  var cb=document.querySelectorAll('.motion button');
  cb.forEach(function(b,i){b.addEventListener('click',function(){
    cb.forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
    paused=i===1;
    document.querySelectorAll('video').forEach(function(v){if(paused)v.pause()});
  })});

  /* copy buttons */
  document.querySelectorAll('[data-copy]').forEach(function(btn){btn.addEventListener('click',function(){
    var el=document.getElementById(btn.getAttribute('data-copy'));if(!el)return;
    var text=el.textContent.split('\n').map(function(l){return l.replace(/^\$\s?/,'')}).join('\n');
    var done=function(){btn.textContent='Copied';setTimeout(function(){btn.textContent='Copy'},1600)};
    if(navigator.clipboard)navigator.clipboard.writeText(text).then(done,done);else done();
  })});

  /* card hover -> tap on touch */
  var cards=[].slice.call(document.querySelectorAll('.card'));
  if(matchMedia('(hover: none)').matches){
    cards.forEach(function(c){c.addEventListener('click',function(e){
      if(e.target.closest('a')&&c.classList.contains('on'))return;
      e.preventDefault();var was=c.classList.contains('on');cards.forEach(function(x){x.classList.remove('on')});if(!was)c.classList.add('on');
    })});
  }
  cards.forEach(function(c){c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();c.classList.toggle('on')}})});

  /* ---------- seamless loops from the raw Higgsfield clips ----------
     MAGI clips: 106 frames @25 fps, made with the same still as first and last frame, so frame 100 matches
     frame 0. Each pass plays frames 0-100; a twin <video> starts at frame 0 while this one runs on through
     frames 100-105, and the two crossfade over 0.2 s (same pose on both sides), then the twin carries on. */
  function LoopPair(a,b,onSwap){
    var E=4.0,X=0.2,self=this;
    this.act=a;this.idl=b;this.w=0;this.fading=false;this.rate=1.04;
    [a,b].forEach(function(v){v.muted=true;v.playsInline=true;v.playbackRate=self.rate;v.addEventListener('loadedmetadata',function(){v.playbackRate=self.rate})});
    function go(v){var p=v.play();if(p&&p.catch)p.catch(function(){})}
    this.start=function(){a.currentTime=0;b.currentTime=0;go(a)};
    this.tick=function(){
      var A=self.act,B=self.idl;if(A.readyState<2)return;
      if(A.paused&&!A.ended&&!self.fading)go(A);
      if(!self.fading&&(A.currentTime>=E||A.ended)){B.currentTime=0;B.playbackRate=self.rate;go(B);self.fading=true}
      if(self.fading){
        self.w=Math.min(1,Math.max(0,B.currentTime/X));
        if(B.currentTime>=X||A.ended){A.pause();self.act=B;self.idl=A;self.fading=false;self.w=0;A.currentTime=0;onSwap&&onSwap()}
      }
    };
    /* deterministic mode (recording): p = media seconds since start */
    this.seekPhase=function(p){
      var ph=p%E,first=p<E,ta,tb=-1;
      if(!first&&ph<X){ta=E+ph;tb=ph}else ta=ph;
      [a,b].forEach(function(v){v.pause()});self.act=a;self.idl=b;self.w=tb>=0?tb/X:0;self.fading=tb>=0;
      var j=[];function sk(v,t){if(Math.abs(v.currentTime-t)<1e-4)return;j.push(new Promise(function(r){v.addEventListener('seeked',r,{once:true})}));v.currentTime=t}
      sk(a,ta);if(tb>=0)sk(b,tb);return Promise.all(j);
    };
  }
  var hv=document.querySelectorAll('.hero-video');
  function heroPaint(){var P=heroLoop;P.act.style.opacity=1;P.act.style.zIndex=1;P.idl.style.zIndex=2;P.idl.style.opacity=P.w}
  var heroLoop=new LoopPair(hv[0],hv[1],heroPaint);

  /* icons: crop each card's icon from the shared sheet clip and key out its dark ground in WebGL,
     so the same live icon sits on the dark card and on the yellow hover fill */
  var iconLoop=new LoopPair(document.getElementById('icon-a'),document.getElementById('icon-b'));
  var VS='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FS='precision mediump float;varying vec2 uv;uniform sampler2D A,B;uniform float w;uniform vec4 cr;'+
    'void main(){vec2 t=cr.xy+uv*cr.zw;vec3 c=mix(texture2D(A,t).rgb,texture2D(B,t).rgb,w);'+
    'vec3 bg=vec3(.059,.045,.118);float d=distance(c,bg);float a=smoothstep(.03,.15,d);'+
    'vec3 f=a>.001?clamp((c-bg*(1.-a))/a,0.,1.):vec3(0.);gl_FragColor=vec4(f*a,a);}';
  var icons=[].slice.call(document.querySelectorAll('canvas.icon')).map(function(cv){
    var gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false});if(!gl)return null;
    function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);return o}
    var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
    var bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    var lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
    var tex=[0,1].map(function(i){var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
      [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)});
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t});
    gl.uniform1i(gl.getUniformLocation(pr,'A'),0);gl.uniform1i(gl.getUniformLocation(pr,'B'),1);
    var x0=+cv.dataset.x;gl.uniform4f(gl.getUniformLocation(pr,'cr'),x0/1920,282/1080,520/1920,520/1080);
    return {cv:cv,gl:gl,tex:tex,uw:gl.getUniformLocation(pr,'w')};
  }).filter(Boolean);
  function upload(g,i,v){var gl=g.gl;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,g.tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v)}
  function drawIcons(){
    var P=iconLoop;if(P.act.readyState<2)return;
    icons.forEach(function(g){
      var r=g.cv.getBoundingClientRect();if(r.bottom<-50||r.top>innerHeight+50||!r.width)return;   // only cards on screen
      var d=Math.min(devicePixelRatio||1,2),W=Math.round(r.width*d);if(g.cv.width!==W){g.cv.width=g.cv.height=W}
      var gl=g.gl;gl.viewport(0,0,W,W);
      try{upload(g,0,P.act);if(P.w>0&&P.idl.readyState>=2)upload(g,1,P.idl);else upload(g,1,P.act)}catch(e){return}
      gl.uniform1f(g.uw,P.w>0?P.w:0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      g.cv.classList.add('live');
    });
  }
  window.__loops={hero:heroLoop,icons:iconLoop,draw:function(){heroPaint();drawIcons()}};
  heroPaint();

  if(reduce){ /* still frames: loop start, icons drawn once */
    var still=function(){heroLoop.seekPhase(0).then(function(){window.__loops.draw()})};
    if(hv[0].readyState>=1)still();else hv[0].addEventListener('loadeddata',still,{once:true});
    var ia=document.getElementById('icon-a');var ist=function(){iconLoop.seekPhase(0).then(drawIcons)};if(ia.readyState>=2)ist();else ia.addEventListener('loadeddata',ist,{once:true});
    addEventListener('scroll',drawIcons,{passive:true});return}
  heroLoop.start();iconLoop.start();

  /* smooth scroll: measured glide decays x0.87 per 1/30 s -> lerp ~0.067 per 60 fps frame */
  var lenis=null;
  if(window.Lenis){
    lenis=new Lenis({lerp:0.067,wheelMultiplier:1,smoothWheel:true,autoRaf:false});
    document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener('click',function(e){
      var id=a.getAttribute('href');var t=id.length>1&&document.querySelector(id);if(!t)return;e.preventDefault();lenis.scrollTo(id==='#top'?0:t,{offset:-10});
    })});
  }

  /* partners marquee: leftward, linear, 90 px/s at 1440 (scales with the layout unit) */
  var track=document.querySelector('.track');
  var base=[].slice.call(track.children);
  for(var k=0;k<3;k++)base.forEach(function(n){var c=n.cloneNode(true);c.setAttribute('aria-hidden','true');track.appendChild(c)});
  var setW=0,mx=0;
  function measure(){var g=parseFloat(getComputedStyle(track).columnGap)||0;setW=base.reduce(function(s,n){return s+n.offsetWidth+g},0)}
  measure();addEventListener('resize',measure);
  function unit(){return parseFloat(root.style.getPropertyValue('--u'))||1}

  /* entrances */
  root.classList.add('anim');
  var titleDelta=[13,63,69,66,57,47,40,32,26,22,17,13,10,7,5,3,1];         // right edge px / frame
  var riseDelta=[87,71,61,51,42,34,28,21,17,13,9,6,5,2,1];                  // card rise px / frame (first step extrapolated, decay 0.82)
  function cum(d){var t=d.reduce(function(a,b){return a+b},0),s=0,o=[0];d.forEach(function(x){s+=x;o.push(s/t)});return o}
  var tCurve=cum(titleDelta), rCurve=cum(riseDelta);
  var riseFrom=riseDelta.reduce(function(a,b){return a+b},0);
  function curveKF(curve,fn){return curve.map(function(p,i){var f=fn(p);f.offset=i/(curve.length-1);f.easing='linear';return f})}

  function slideTitle(sec,delay){
    var head=sec.querySelector('.p-head'),t=head.querySelector('.p-title');
    var dist=titleDelta.reduce(function(a,b){return a+b},0)*unit();   // measured travel: 491 px at 1440, clipped by the panel edge
    head.classList.add('in');
    t.animate(curveKF(tCurve,function(p){return{transform:'translateX('+(-dist*(1-p))+'px)'}}),{duration:530,delay:delay,fill:'backwards'});
    sec.querySelectorAll('.p-text,.p-link').forEach(function(el,i){
      el.animate([{opacity:0},{opacity:1}],{duration:650,delay:delay+330+i*120,easing:'linear',fill:'both'});
    });
  }
  function riseCard(card,delay){
    var u=unit(),from=riseFrom*u*(small()?1.2:1);
    card.classList.add('in');
    card.animate(curveKF(rCurve,function(p){return{transform:'translateY('+(from*(1-p))+'px)'}}),{duration:550,delay:delay,fill:'backwards'});
  }

  var flows=[].slice.call(document.querySelectorAll('.flow')),flowDone=flows.map(function(){return false});
  var asks=[].slice.call(document.querySelectorAll('.ask')),askDone=asks.map(function(){return false});
  function revealFlow(sec){
    slideTitle(sec,0);
    sec.querySelectorAll('.term,.ctas,.facts').forEach(function(el,i){
      el.animate([{opacity:0},{opacity:1}],{duration:650,delay:450+i*120,easing:'linear',fill:'both'});
    });
  }
  var partners=document.querySelector('.partners'),services=document.querySelector('.services');
  var done={p:false,s:false},cardDone=cards.map(function(){return false});
  function check(){
    var vh=innerHeight;
    if(!done.p){var r=partners.getBoundingClientRect();if(r.top<vh*(small()?0.6:0.25)){done.p=true;slideTitle(partners,0)}}
    if(!done.s){
      var rs=services.getBoundingClientRect();
      if(small()){
        if(rs.top<vh*0.6){done.s=true;slideTitle(services,0)}
      }else if(rs.top<vh*0.25){
        done.s=true;
        riseCard(cards[0],0);slideTitle(services,270);riseCard(cards[1],333);riseCard(cards[2],667);
        cardDone=[true,true,true];
      }
    }
    flows.forEach(function(sec,i){if(flowDone[i])return;var r=sec.getBoundingClientRect();if(r.top<vh*(small()?0.6:0.45)){flowDone[i]=true;revealFlow(sec)}});
    if(!small()&&flowDone[0]&&!askDone[0]){asks.forEach(function(a,i){askDone[i]=true;riseCard(a,200+i*150)})}
    if(small()){
      asks.forEach(function(a,i){if(askDone[i])return;var r=a.getBoundingClientRect();if(r.top<vh*0.92){askDone[i]=true;riseCard(a,0)}});
      cards.forEach(function(c,i){if(cardDone[i])return;var r=c.getBoundingClientRect();if(r.top<vh*0.92){cardDone[i]=true;riseCard(c,0)}});
    }
  }
  /* failsafe: if animations are unsupported, show everything */
  if(!Element.prototype.animate){root.classList.remove('anim')}

  var last=performance.now();
  function loop(now){
    var dt=Math.min(now-last,100);last=now;
    if(lenis)lenis.raf(now);
    if(!paused){mx-=90*unit()*dt/1000;if(setW&&mx<=-setW)mx+=setW}
    if(!window.__REC&&!paused){heroLoop.tick();heroPaint();iconLoop.tick()}
    drawIcons();
    track.style.transform='translate3d('+mx.toFixed(2)+'px,0,0)';
    check();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
