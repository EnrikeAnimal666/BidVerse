/* BidVerse · UI moderna (va la última: usa game.js, online.js y SND). Técnicas de webs actuales:
   · Avisos apilados tipo Sonner (Vercel) en vez de alert() y de la antigua ventana «Partida online».
   · Confirmación con <dialog> nativo (capa superior del navegador, Esc y foco ya resueltos).
   · Dock de la partida: Salir (pregunta antes), sonido con deslizador de volumen que se despliega (como YouTube) y pantalla completa (Fullscreen API).
   · Transiciones entre pantallas con la View Transitions API, foco de luz que sigue al ratón en las tarjetas (Linear) y Wake Lock en el móvil.
   Si el navegador no tiene alguna de estas APIs, esa parte simplemente no se usa. */
(function(){
  const $=id=>document.getElementById(id),body=document.body;
  const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const T={
    en:{w1:'Bid.',w2:'Build.',w3:'Fight.',heroS:'Outbid your rival for legends, build your team and watch them battle.',
      exit:'Exit',exitL:'Exit to menu',sound:'Sound',mute:'Mute',unmute:'Turn sound on',volume:'Volume',fsOn:'Full screen',fsOff:'Exit full screen',
      leaveT:'Leave this game?',leaveD:'The game in progress will be lost.',leaveOnT:'Leave the online match?',leaveOnD:'Your rival will win by forfeit.',leave:'Leave',stay:'Keep playing',
      toMenu:'Menu',log:'Battle log',close:'Close',notif:'Notifications'},
    es:{w1:'Puja.',w2:'Ficha.',w3:'Pelea.',heroS:'Gánale a tu rival la subasta de las leyendas, arma tu equipo y míralos pelear.',
      exit:'Salir',exitL:'Salir al menú',sound:'Sonido',mute:'Silenciar',unmute:'Activar sonido',volume:'Volumen',fsOn:'Pantalla completa',fsOff:'Salir de pantalla completa',
      leaveT:'¿Salir de la partida?',leaveD:'Se perderá la partida en curso.',leaveOnT:'¿Abandonar la partida online?',leaveOnD:'Tu rival ganará por abandono.',leave:'Salir',stay:'Seguir jugando',
      toMenu:'Menú',log:'Registro del combate',close:'Cerrar',notif:'Avisos'}};
  const tx=k=>{const d=T[typeof lang!=='undefined'&&T[lang]?lang:'en'];return d[k]!=null?d[k]:T.en[k]!=null?T.en[k]:k};

  /* ---------- iconos (trazo de 2 px sobre 24×24, como los de las apps actuales) ---------- */
  const svg=d=>`<svg class="ui-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const SPK='<path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19z"/>';
  const I={
    exit:svg('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 16.5 4.5 12 9 7.5"/><path d="M4.5 12H15"/>'),
    vol0:svg(SPK+'<path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
    vol1:svg(SPK+'<path d="M15.5 9a4 4 0 0 1 0 6"/>'),
    vol2:svg(SPK+'<path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>'),
    fs:svg('<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>'),
    fsx:svg('<path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M20 9h-3.5A1.5 1.5 0 0 1 15 7.5V4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20"/>'),
    ok:svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.6 2.5L16 9.5"/>'),
    error:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>'),
    info:svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>'),
    x:svg('<path d="M17 7 7 17M7 7l10 10"/>')};

  /* ---------- avisos (toasts) ---------- */
  const tray=document.createElement('section');tray.className='ui-toasts';tray.setAttribute('aria-live','polite');body.appendChild(tray);
  const live=new Map();
  function toast(msg,o){o=typeof o==='string'?{type:o}:(o||{});
    const type=o.type||'info',id=o.id||'t'+Math.random().toString(36).slice(2);let el=live.get(id);
    if(!el){el=document.createElement('div');el.className='ui-toast';tray.appendChild(el);live.set(id,el)}
    else{el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')} // el mismo aviso cambia (Conectando… → error): da un pequeño salto
    el.dataset.type=type;el.setAttribute('role',type==='error'?'alert':'status');
    el.innerHTML=`<span class="ui-ti">${type==='loading'?'<i class="ui-spin"></i>':I[type]||I.info}</span><span class="ui-tm"></span>`+
      (o.action?'<button type="button" class="ui-ta"></button>':'')+`<button type="button" class="ui-tx" aria-label="${tx('close')}">${I.x}</button>`;
    el.querySelector('.ui-tm').textContent=msg;
    if(o.action){const b=el.querySelector('.ui-ta');b.textContent=o.action.label;b.onclick=()=>{dismiss(id);o.action.fn()}}
    el.querySelector('.ui-tx').onclick=()=>dismiss(id);
    clearTimeout(el._t);const ms=o.ms!=null?o.ms:type==='loading'?0:type==='error'?6500:3800;if(ms)el._t=setTimeout(()=>dismiss(id),ms);
    return id}
  function dismiss(id){const el=live.get(id);if(!el)return;live.delete(id);clearTimeout(el._t);el.classList.add('out');setTimeout(()=>el.remove(),RM.matches?0:260)}
  toast.dismiss=dismiss;

  /* ---------- confirmación con <dialog> ---------- */
  let dlg=null;
  function ask(o){return new Promise(res=>{
    if(!window.HTMLDialogElement){res(window.confirm(o.title+(o.text?'\n\n'+o.text:'')));return}
    if(!dlg){dlg=document.createElement('dialog');dlg.className='ui-dlg';body.appendChild(dlg);
      dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close('0')})} // clic fuera de la tarjeta = cancelar
    dlg.innerHTML='<form method="dialog"><h3></h3><p></p><div class="ui-dlg-a"><button type="submit" value="0" class="ui-btn ghost"></button><button type="submit" value="1" class="ui-btn"></button></div></form>';
    dlg.querySelector('h3').textContent=o.title;const p=dlg.querySelector('p');p.textContent=o.text||'';p.hidden=!o.text;
    const [no,yes]=dlg.querySelectorAll('button');no.textContent=o.cancel;yes.textContent=o.ok;yes.classList.toggle('danger',!!o.danger);
    dlg.returnValue='';dlg.onclose=()=>res(dlg.returnValue==='1');dlg.showModal();no.focus()})} // el foco en «Seguir»: un Enter sin querer no te saca

  /* ---------- salir de la partida: pregunta si hay algo en juego ---------- */
  window.leaveGame=async function(){
    const online=typeof net!=='undefined'&&!!net,over=!!document.querySelector('#end .res');
    if(body.classList.contains('ingame')&&!over){
      const ok=await ask({title:tx(online?'leaveOnT':'leaveT'),text:tx(online?'leaveOnD':'leaveD'),ok:tx('leave'),cancel:tx('stay'),danger:true});
      if(!ok)return}
    if(fsEl()&&exitFs)exitFs.call(document); // pantalla completa: se sale también
    toMenu()};

  /* ---------- sonido: icono según el volumen y deslizador ---------- */
  const vol=()=>typeof SND!=='undefined'?(SND.on?SND.vol:0):1;
  function paintSnd(){const b=$('snd'),s=$('dkVol');if(!b)return;const v=vol();
    b.innerHTML=v<=0?I.vol0:v<.5?I.vol1:I.vol2;const l=tx(v>0?'mute':'unmute');b.setAttribute('aria-label',l);b.title=l;b.classList.toggle('off',v<=0);
    if(s){s.value=Math.round(v*100);s.style.setProperty('--v',Math.round(v*100)+'%')}}
  const sl=$('dkVol');
  if(sl)sl.addEventListener('input',()=>{if(typeof SND==='undefined')return;const v=+sl.value/100;SND.setVol(v);if((v>0)!==SND.on)SND.toggle();paintSnd()});

  /* ---------- pantalla completa (Fullscreen API) ---------- */
  const D=document,DE=D.documentElement,fsEl=()=>D.fullscreenElement||D.webkitFullscreenElement,
    reqFs=DE.requestFullscreen||DE.webkitRequestFullscreen,exitFs=D.exitFullscreen||D.webkitExitFullscreen,fsOk=!!(reqFs&&(D.fullscreenEnabled||D.webkitFullscreenEnabled));
  function fullscreen(){try{if(fsEl())exitFs.call(D);else if(reqFs)Promise.resolve(reqFs.call(DE,{navigationUI:'hide'})).catch(()=>{})}catch(e){}}
  function paintFs(){const b=$('dkFs');if(!b)return;b.hidden=!fsOk;const on=!!fsEl();b.innerHTML=on?I.fsx:I.fs;const l=tx(on?'fsOff':'fsOn');b.setAttribute('aria-label',l);b.title=l}
  D.addEventListener('fullscreenchange',paintFs);D.addEventListener('webkitfullscreenchange',paintFs);

  /* ---------- textos ---------- */
  function paint(){
    D.querySelectorAll('[data-ui]').forEach(e=>e.textContent=tx(e.dataset.ui));
    D.querySelectorAll('[data-uia]').forEach(e=>{const s=tx(e.dataset.uia);e.setAttribute('aria-label',s);e.title=s});
    D.querySelectorAll('[data-ico]').forEach(e=>e.innerHTML=I[e.dataset.ico]||'');
    tray.setAttribute('aria-label',tx('notif'));paintSnd();paintFs()}
  if(typeof window.setLang==='function'){const s0=window.setLang;window.setLang=function(l){s0(l);paint()}}

  /* ---------- transiciones entre pantallas (View Transitions API) ---------- */
  const canVT=()=>!!D.startViewTransition&&!RM.matches&&D.visibilityState==='visible';
  const vt=fn=>function(){const a=arguments,me=this;if(!canVT())return fn.apply(me,a);
    try{D.startViewTransition(()=>{fn.apply(me,a)})}catch(e){fn.apply(me,a)}};
  ['toMenu','startCpu'].forEach(k=>{if(typeof window[k]==='function')window[k]=vt(window[k])});

  /* ---------- foco de luz que sigue al puntero en las tarjetas de modo ---------- */
  D.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const m=e.target.closest&&e.target.closest('.mode');if(!m)return;
    const r=m.getBoundingClientRect();m.style.setProperty('--mx',(e.clientX-r.left).toFixed(0)+'px');m.style.setProperty('--my',(e.clientY-r.top).toFixed(0)+'px')},{passive:true});

  /* ---------- pelea a pantalla completa: el dock se coloca bajo el contador de duelo (o bajo las placas en el móvil) ----------
     --hudB: hasta dónde tapan las placas de arriba (en el móvil, también el dock, que va debajo de ellas), medido desde lo alto del
     escenario. ui.css empieza ahí las ilustraciones de VS, entrada, victoria y técnicas: las cabezas siempre quedan a la vista. */
  let ro=null,roEl=null;
  function dockY(){if(!body.classList.contains('fs3d'))return;const ab=D.querySelector('.ab.d3');if(!ab)return;
    const c=ab.querySelector('.ab-c'),top=ab.querySelector('.ab-top'),st=ab.querySelector('.ab-stage'),cv=!!(c&&c.getClientRects().length),el=cv?c:top;if(!el)return;
    const y=Math.round(el.getBoundingClientRect().bottom+8);body.style.setProperty('--dockY',y+'px');
    if(top&&st){const dk=!cv&&D.querySelector('.gbar.dock'),b=Math.max(top.getBoundingClientRect().bottom,dk&&dk.offsetHeight?y+dk.offsetHeight:0);
      body.style.setProperty('--hudB',Math.max(0,Math.round(b-st.getBoundingClientRect().top))+'px')}
    if(top&&roEl!==top&&window.ResizeObserver){if(ro)ro.disconnect();roEl=top;ro=new ResizeObserver(dockY);ro.observe(top)}}
  addEventListener('resize',dockY);

  /* ---------- Wake Lock: en partida (o esperando rival) la pantalla del móvil no se apaga ---------- */
  let wl=null;const want=()=>body.classList.contains('ingame')||body.classList.contains('inlobby');
  async function lock(){try{if(want()&&!wl&&navigator.wakeLock&&D.visibilityState==='visible'){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}catch(e){}}
  function unlock(){if(wl){const w=wl;wl=null;w.release().catch(()=>{})}}
  D.addEventListener('visibilitychange',()=>{if(D.visibilityState==='visible')lock()});
  new MutationObserver(()=>{want()?lock():unlock();if(body.classList.contains('fs3d'))requestAnimationFrame(dockY);else if(ro){ro.disconnect();ro=null;roEl=null}})
    .observe(body,{attributes:true,attributeFilter:['class']});

  /* ---------- FONDO DEL INICIO: TRAMA DE IMPRENTA VIVA (canvas) ----------
     Antes eran tres manchas de luz que se movían (las auroras de cualquier web). Ahora es la trama de puntos de un manga impreso, viva:
     nubes de tinta roja, violeta y azul que se desplazan despacio por la rejilla (cada punto crece o mengua según la tinta que le toca),
     una lupa que hincha los puntos bajo el ratón o el dedo, y ondas como las de un martillazo de subastador donde pulsas y, cada pocos
     segundos, solas por los bordes. Debajo del titular la trama se aclara para que se lea. Sin archivos ni librerías: ~4.000 puntos
     en 8 trazados por fotograma (unos 30-40 fps y ~1 ms). Solo en el inicio (en partida está oculto y se para), en pausa con la
     pestaña oculta; con «reducir movimiento», un único fotograma quieto. */
  (()=>{
    const host=D.querySelector('.ui-bg'),cv=D.createElement('canvas'),g=cv.getContext&&cv.getContext('2d',{alpha:false});if(!host||!g)return;
    cv.className='ui-ink';host.prepend(cv);host.classList.add('ink');
    const PAL=['230,57,70','140,82,255','74,163,255','243,236,220'],rip=[],P=Array.from({length:8},()=>[]); // rojo, violeta, azul, papel × 2 tamaños
    let W=0,H=0,S=22,dpr=1,raf=0,last=0,T=0,mx=0,my=0,tx=0,ty=0,on=0,ls=0,nextRip=0; // on/ls: hay puntero · fuerza de la lupa (aparece y se apaga, no cruza la pantalla)
    const live=()=>!body.classList.contains('ingame')&&D.visibilityState==='visible';
    const size=()=>{dpr=Math.min(1.5,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);S=W<640?17:22;g.setTransform(dpr,0,0,dpr,0,0)};
    const hit=(x,y,v)=>{rip.push({x,y,t:T,v});if(rip.length>5)rip.shift()};
    function frame(){
      g.fillStyle='#07070a';g.fillRect(0,0,W,H);
      for(const p of P)p.length=0;
      if(ls<.03){mx=tx;my=ty}else{mx+=(tx-mx)*.14;my+=(ty-my)*.14}ls+=(on-ls)*.08;
      const cx=W/2,cy=Math.min(H*.3,300),rx=Math.max(260,W*.38),ry=Math.max(150,H*.2),R=S*.46,o=(W%S)/2,live2=rip.filter(r=>T-r.t<2.4);
      for(let y=S/2;y<H+S;y+=S){const sy=Math.sin(y*.0042+T*.21)*1.7,vy=((y-cy)/ry)**2;
        for(let x=o;x<W+S;x+=S){
          let f=.5+.5*(.58*Math.sin(x*.0056+T*.34+sy)+.42*Math.sin((x*.6-y)*.0047-T*.45));
          const e=Math.min(1,((x-cx)/rx)**2+vy);f*=.32+.68*e;                                   // bajo el titular, más clara
          const dx=x-mx,dy=y-my,d2=dx*dx+dy*dy;let hl=0;
          if(ls>.01&&d2<160000){const k=Math.exp(-d2/33800)*ls;f+=.7*k;hl=k}                    // la lupa
          for(const r of live2){const a=T-r.t,d=Math.hypot(x-r.x,y-r.y)-a*400;if(d>-90&&d<90){const k=Math.exp(-d*d/1400)*(1-a/2.4)*r.v;f+=.9*k;if(k>hl)hl=k}}
          let q=(f-.42)/.58;if(q<=.03)continue;if(q>1)q=1;const rad=R*Math.pow(q,1.3);if(rad<.45)continue;
          const h=.5+.5*Math.sin(x*.0023-T*.08+y*.0016+Math.sin(T*.05)*2),c=hl>.45?3:h<.36?0:h<.68?1:2;
          P[c*2+(q>.55?1:0)].push(x,y,rad)}}
      for(let i=0;i<8;i++){const p=P[i];if(!p.length)continue;g.beginPath();
        for(let j=0;j<p.length;j+=3){g.moveTo(p[j]+p[j+2],p[j+1]);g.arc(p[j],p[j+1],p[j+2],0,6.2832)}
        g.fillStyle='rgba('+PAL[i>>1]+','+((i&1)?(i>>1===3?.85:.72):(i>>1===3?.5:.38))+')';g.fill()}
    }
    function loop(now){raf=0;if(!live())return;raf=requestAnimationFrame(loop);if(now-last<24)return;last=now;T=now/1000;
      if(T>nextRip){nextRip=T+3.5+Math.random()*3;const side=Math.random()<.5;hit(side?W*(.06+Math.random()*.2):W*(.74+Math.random()*.2),H*(.2+Math.random()*.7),.75)} // un martillazo solo
      frame()}
    const go=()=>{if(RM.matches){T=40;frame();return}if(!raf&&live())raf=requestAnimationFrame(loop)};
    addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY;on=1},{passive:true});
    addEventListener('mouseout',e=>{if(!e.relatedTarget)on=0});
    addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')on=0},{passive:true});
    addEventListener('pointerdown',e=>{tx=e.clientX;ty=e.clientY;if(!body.classList.contains('ingame')&&!RM.matches)hit(e.clientX,e.clientY,1)},{passive:true});
    addEventListener('resize',()=>{size();if(RM.matches)frame()});
    D.addEventListener('visibilitychange',go);
    new MutationObserver(go).observe(body,{attributes:true,attributeFilter:['class']});
    size();go();
  })();

  window.UI={t:tx,toast,confirm:ask,paintSnd,fullscreen};
  paint();
})();
