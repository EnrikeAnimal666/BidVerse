/* BidVerse 2.0 · portada (va la última, después de ui.js).
   · Sello rojo «2.0» junto al logo y, debajo del titular, una tira con lo nuevo: los dos abren la página de novedades.
   · Página de novedades: una página de manga con viñetas. Cada viñeta enseña la pieza de verdad (la banda del lote dorado, la carta de
     tinta del misterioso, la banda de la guerra de pujas, el estandarte 最終決戦), con las mismas clases que en la partida (v2.css).
     Arriba, el cartel: un luchador destacado de cuerpo entero (de los más fuertes que tienen dibujo en luchadores/) que lleva a la escala.
   · Sale sola una vez (localStorage), la primera vez que se abre la portada después de la actualización.
   Usa de game.js: lang, POOLS, BidEngine, dn, dnh, an, trT, UNQ, SIGC, artUrl, assetsReady, MYS_Q, SND; de online.js: playSheet. */
(function(){
  const $=id=>document.getElementById(id),body=document.body,KEY='bv2-news';
  const T={
    en:{seal:'What’s new in BidVerse 2.0',strip:'New in 2.0',title:'What’s new',tag:'Same auction, same fights. A lot more drama.',
      gold:'Golden lot',goldD:'Some lots come in gold leaf: whoever wins one gets half of what they paid back.',
      mys:'Mystery lot',mysD:'An ink card with a “?”: you only know the series and the power tier. It flips over once it’s sold.',
      war:'Bidding war',warD:'Three lead changes and the lot turns red, every bid hits harder and the last three seconds are counted in brush strokes.',
      fd:'Final duel',fdD:'Last fighter against last fighter. And the K.O. that settles it all comes in slow motion: 決着.',
      cpu:'The CPU plays fair',cpuD:'On mystery lots it only knows what you know, and it chases golden lots harder.',
      play:'Play anime',close:'Close',feat:'Featured fighter',pw:'Power',scale:'See the power scale',
      demoGold:'Golden lot',demoWar:'Bidding war!',demoWarS:'Nobody backs down'},
    es:{seal:'Novedades de BidVerse 2.0',strip:'Nuevo en 2.0',title:'Novedades',tag:'La misma subasta, los mismos combates. Muchísimo más drama.',
      gold:'Lote dorado',goldD:'Algunos lotes salen en pan de oro: quien gane uno recupera la mitad de lo que pagó.',
      mys:'Lote misterioso',mysD:'Una carta de tinta con un «?»: solo sabes la serie y el nivel de poder. Se da la vuelta al adjudicarse.',
      war:'Guerra de pujas',warD:'A la tercera vez que cambia de manos, el lote se tiñe de rojo, cada puja golpea más fuerte y los tres últimos segundos se cuentan a pincel.',
      fd:'Duelo final',fdD:'El último contra el último. Y el K.O. que lo decide todo llega a cámara lenta: 決着.',
      cpu:'La CPU juega limpio',cpuD:'En el lote misterioso solo sabe lo que sabes tú, y por el dorado puja con más ganas.',
      play:'Jugar anime',close:'Cerrar',feat:'Luchador destacado',pw:'Poder',scale:'Ver la escala de poder',
      demoGold:'Lote dorado',demoWar:'¡Guerra de pujas!',demoWarS:'Nadie se rinde'}};
  const x=k=>{const d=T[typeof lang!=='undefined'&&T[lang]?lang:'en'];return d[k]!=null?d[k]:T.en[k]};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const has=f=>{try{return typeof f==='function'}catch(e){return false}};

  /* ---------- iconos dibujados (mismo trazo que los de ui.js: 2 px sobre 24×24) ---------- */
  const svg=d=>`<svg class="v2i" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I={
    coin:svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><path d="M12 9.6v4.8"/>'),
    mys:svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9.7 9.7a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2 1-1.2 1.8v.3"/><path d="M12 17.2v.1"/>'),
    war:svg('<path d="M12 21c3.8 0 6.5-2.5 6.5-6.1 0-3.3-2.3-5.2-3.5-7.7-.4 1.7-1.3 2.8-2.5 3.4.2-2.9-1-5.5-3.4-7.4.3 3.1-1.7 5-3 6.9-.9 1.3-1.6 2.9-1.6 4.8 0 3.6 2.9 6.1 7.5 6.1z"/>'),
    fd:svg('<path d="M5 3.5 16 14.5"/><path d="M13 17l4-4"/><path d="M16.5 16.5 20 20"/><path d="M19 3.5 8 14.5"/><path d="M11 17l-4-4"/><path d="M7.5 16.5 4 20"/>'),
    cpu:svg('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4z"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>'),
    go:svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>')};

  /* ---------- cartel: uno de los más fuertes con dibujo de cuerpo entero (si el dibujo no carga, prueba con otro) ---------- */
  let seen=-1;
  const tops=()=>{const P=(typeof POOLS!=='undefined'&&POOLS.anime)||[],v=c=>has(BidEngine&&BidEngine.vpw)?BidEngine.vpw(c):c.pw||0;
    return P.filter(c=>c&&v(c)>=820).sort((a,b)=>v(b)-v(a)).slice(0,28)};
  const artFor=c=>{try{const u=has(artUrl)?artUrl(c):null;if(u)return u}catch(e){}return 'luchadores/'+encodeURIComponent(c.n)+'.webp'};
  const nm=c=>{try{return has(dnh)?dnh(c):esc(c.n)}catch(e){return esc(c.n)}};
  const ser=c=>{try{return has(an)?an(c.a):c.a}catch(e){return c.a}};
  function poster(tries=0){
    const L=tops(),box=document.querySelector('#v2news .v2n-feat');if(!box||!L.length)return;
    let i=Math.floor(Math.random()*L.length);if(i===seen)i=(i+1)%L.length;seen=i;const c=L[i];
    let tr='';try{if(c.tr&&has(trT)){const u=typeof UNQ!=='undefined'&&UNQ.has(c.tr);tr=`<u style="--sc:${u&&SIGC[c.tr]||'#f3ecdc'}">${u?'★':'✦'} ${esc(trT(c.tr,0))}</u>`}}catch(e){}
    box.style.setProperty('--h',c.h||30);
    box.innerHTML=`<i class="v2n-rays" aria-hidden="true"></i><img class="v2n-art" alt="" decoding="async"><span class="v2n-fi"><small>${x('feat')}</small><b>${nm(c)}</b><em>${esc(ser(c))} · ${x('pw')} <strong>${c.pw}</strong></em>${tr}</span><span class="v2n-sc">${I.go}${x('scale')}</span>`;
    const im=box.querySelector('img');im.onerror=()=>{if(tries<4)poster(tries+1);else box.classList.add('noart')};im.src=artFor(c);
    box.classList.remove('noart');
  }

  /* ---------- la página de novedades ---------- */
  const fd='<i class="v2n-fdb" aria-hidden="true">最終決戦</i>';
  function page(){
    const mq=typeof MYS_Q==='string'?MYS_Q:'';
    return `<div class="mh"><h3 id="v2nT"><i class="v2n-sl" aria-hidden="true">2.0</i>${x('title')}</h3><button type="button" class="v2n-x" aria-label="${x('close')}">✕</button></div>
<div class="v2n-pg">
<section class="v2n-p v2n-hero"><div class="v2n-ht"><b class="v2n-big">BidVerse <span>2.0</span></b><p>${x('tag')}</p><button type="button" class="v2n-play">${x('play')}${I.go}</button></div>
<button type="button" class="v2n-feat" aria-label="${x('scale')}"></button></section>
<section class="v2n-p p-gold"><div class="v2n-demo"><div class="v2-rib gold"><i class="v2-kan" aria-hidden="true">金</i><span><b>${x('demoGold')}</b></span></div><i class="v2-foil" aria-hidden="true"></i></div><h4>${I.coin}${x('gold')}</h4><p>${x('goldD')}</p></section>
<section class="v2n-p p-mys"><div class="v2n-demo"><div class="v2-mys b3"><i class="v2-mys-k" aria-hidden="true">謎</i>${mq}</div></div><h4>${I.mys}${x('mys')}</h4><p>${x('mysD')}</p></section>
<section class="v2n-p p-war"><div class="v2n-demo"><i class="v2-warfx" aria-hidden="true"></i><div class="v2-slam war" aria-hidden="true"><b>${x('demoWar')}</b><small>${x('demoWarS')}</small></div><b class="v2-cd n3" aria-hidden="true">3</b></div><h4>${I.war}${x('war')}</h4><p>${x('warD')}</p></section>
<section class="v2n-p p-fd"><div class="v2n-demo">${fd}<b class="v2n-kc" aria-hidden="true">決着</b></div><h4>${I.fd}${x('fd')}</h4><p>${x('fdD')}</p></section>
<section class="v2n-p p-cpu"><h4>${I.cpu}${x('cpu')}</h4><p>${x('cpuD')}</p></section>
</div>`;
  }
  let M=null,back=null;
  function build(){
    if(M)return M;M=document.createElement('div');M.className='modal v2n';M.id='v2news';
    M.addEventListener('click',e=>{if(e.target===M)close()});
    M.innerHTML=`<div class="mbox v2n-box" role="dialog" aria-modal="true" aria-labelledby="v2nT"></div>`;body.appendChild(M);fill();return M;
  }
  function fill(){
    if(!M)return;const b=M.querySelector('.v2n-box');b.innerHTML=page();
    b.querySelector('.v2n-x').onclick=close;
    b.querySelector('.v2n-play').onclick=()=>{close();if(has(window.playSheet))playSheet('anime')};
    b.querySelector('.v2n-feat').onclick=()=>{close();if(has(window.openScale))openScale()};
    poster();
  }
  function open(){
    build();if(M.classList.contains('open'))return;back=document.activeElement;
    M.classList.add('open');try{localStorage.setItem(KEY,'1')}catch(e){}
    try{if(typeof SND!=='undefined'&&SND.gold)SND.gold()}catch(e){}
    const xb=M.querySelector('.v2n-x');if(xb&&xb.focus)setTimeout(()=>xb.focus(),60);
  }
  function close(){if(!M||!M.classList.contains('open'))return;M.classList.remove('open');if(back&&back.focus)try{back.focus()}catch(e){}back=null}
  window.v2News=on=>on===false?close():open();
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});

  /* ---------- sello «2.0» junto al logo y tira de novedades debajo del titular ---------- */
  function chrome(){
    const bl=document.querySelector('.brand .bl');
    if(bl&&!bl.querySelector('.v2-seal')){bl.insertAdjacentHTML('beforeend','<button type="button" class="v2-seal"><b>2.0</b></button>');bl.querySelector('.v2-seal').onclick=open}
    const sl=bl&&bl.querySelector('.v2-seal');if(sl){sl.setAttribute('aria-label',x('seal'));sl.title=x('seal')}
    const hs=document.querySelector('#menu .hero .hero-s');let st=$('v2strip');
    if(hs&&!st){hs.insertAdjacentHTML('afterend','<button type="button" class="v2-strip" id="v2strip"></button>');st=$('v2strip');st.onclick=open}
    if(st)st.innerHTML=`<span class="v2-st-l">${x('strip')}</span><span class="v2-st-it g">${I.coin}<b>${x('gold')}</b></span><span class="v2-st-it m">${I.mys}<b>${x('mys')}</b></span><span class="v2-st-it w">${I.war}<b>${x('war')}</b></span><span class="v2-st-it f">${I.fd}<b>${x('fd')}</b></span><span class="v2-st-go">${I.go}</span>`;
  }
  chrome();
  if(has(window.setLang)){const s0=window.setLang;window.setLang=function(l){s0(l);chrome();if(M)fill()}}

  // la primera vez tras la actualización: en la portada, sin otra ventana abierta y sin venir de un enlace de sala (?sala=, que online.js
  // borra de la barra al entrar: por eso además se mira, ya con la sala abierta, si estamos en la sala de espera)
  let first=false;try{first=!localStorage.getItem(KEY)}catch(e){}
  if(first&&!/[?&]sala=/i.test(location.search))setTimeout(()=>{
    if(body.classList.contains('ingame')||body.classList.contains('inlobby')||document.querySelector('.modal.open,dialog[open]'))return;open()},1400);
})();
