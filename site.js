/* BidVerse · WEB NUEVA (portada tipo «launcher» de videojuego). Va la última, después de v2.js.
   Ideas sacadas de webs y apps reales:
   · Estructura de launcher (Riot Client, Epic Games, Battle.net): barra lateral fija con el botón JUGAR arriba y la navegación; en el móvil,
     barra de pestañas abajo con JUGAR en el centro (como las apps nativas de iOS/Android).
   · Fondo «key art» de cine: las tres arenas pintadas del combate (bg/arena-*.webp) se funden una en otra con un zoom lento (efecto Ken
     Burns, como las portadas de Netflix o de los launchers), oscurecidas para que se lea encima. Sustituye a la trama de puntos.
   · Luchador destacado (portada de tienda de juegos): uno de los más fuertes con dibujo de cuerpo entero, que cambia cada pocos segundos.
   · Datos de verdad en la portada: personajes que hay y el top 5 del ranking (GET /api/ranking), con esqueletos de carga (skeletons).
   Usa de game.js: lang, POOLS, UFC, FUTP, BidEngine, assetUrl, assetsReady, artUrl, dnh, an, trT, UNQ, SIGC, wantImg; de online.js:
   playSheet, openRank, loginBtn, bvAvTag; de v2.js: v2News. Si algo falta, esa parte simplemente no sale. */
(function(){
  const $=id=>document.getElementById(id),D=document,body=D.body;
  const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const has=f=>{try{return typeof f==='function'}catch(e){return false}};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const T={
    en:{play:'Play',home:'Home',rank:'Ranking',scale:'Power scale',power:'Power',news:'What’s new',me:'Profile',
      kick:'Season 2.0 · Online 1v1 · Auto battles',playNow:'Play now',quick:'Quick match',
      stChars:'Characters',stUni:'Universes',stRank:'Ranked players',
      modes:'Game modes',modesS:'Three universes, one auction house. Pick one and play.',
      how:'How it works',s1:'Bid',s1d:'Every lot goes under the hammer. Outbid your rival on a tight budget.',
      s2:'Build',s2d:'Three fighters, a whole fight night or a starting XI: your team, your call.',
      s3:'Fight',s3d:'Battles play out on their own: sit back, watch your team fight and climb the ranking.',
      top:'Top players',all:'See all',feat:'Featured fighter',pw:'Power',featH:'Open the power scale',
      rkEmpty:'Nobody is ranked yet. Win an online match and be the first.',rkErr:'The ranking isn’t available right now.',rkFile:'Open the site from the server to see the ranking.',
      wl:'{w}W · {l}L',pts:'pts',you:'You'},
    es:{play:'Jugar',home:'Inicio',rank:'Ranking',scale:'Escala de poder',power:'Poder',news:'Novedades',me:'Perfil',
      kick:'Temporada 2.0 · Online 1v1 · Combates automáticos',playNow:'Jugar ahora',quick:'Partida rápida',
      stChars:'Personajes',stUni:'Universos',stRank:'Jugadores en el ranking',
      modes:'Modos de juego',modesS:'Tres universos, una sola casa de subastas. Elige uno y juega.',
      how:'Cómo se juega',s1:'Puja',s1d:'Cada lote sale a subasta: supera a tu rival con un presupuesto ajustado.',
      s2:'Ficha',s2d:'Tres luchadores, una velada entera o un once titular: tu equipo, tu decisión.',
      s3:'Pelea',s3d:'Los combates se juegan solos: siéntate, mira a tu equipo pelear y sube en el ranking.',
      top:'Mejores jugadores',all:'Ver todo',feat:'Luchador destacado',pw:'Poder',featH:'Abrir la escala de poder',
      rkEmpty:'Aún no hay nadie en el ranking. Gana una partida online y sé el primero.',rkErr:'El ranking no está disponible ahora mismo.',rkFile:'Abre la web desde el servidor para ver el ranking.',
      wl:'{w}V · {l}D',pts:'pts',you:'Tú'}};
  const L=()=>typeof lang!=='undefined'&&T[lang]?lang:'en';
  const x=k=>{const d=T[L()];return d[k]!=null?d[k]:T.en[k]!=null?T.en[k]:k};
  const home=()=>!body.classList.contains('ingame')&&!body.classList.contains('inlobby');

  /* ---------- navegación ---------- */
  let sel='anime';try{const c=localStorage.getItem('bvcat');if(c==='anime'||c==='ufc'||c==='futbol')sel=c}catch(e){}
  if(has(window.playSheet)){const ps=window.playSheet;window.playSheet=function(c){if(c==='anime'||c==='ufc'||c==='futbol'){sel=c;try{localStorage.setItem('bvcat',c)}catch(e){}}return ps.apply(this,arguments)}}
  window.bvPlay=c=>{if(has(window.playSheet))playSheet(c||sel)};
  // partida rápida online del último modo: lo mismo que «Buscar rival» de la hoja de jugar (si no has entrado, primero pide la cuenta)
  window.bvQuick=()=>{if(!has(window.playSheet))return;playSheet(sel);const b=$('psSeek');if(b)b.click()};
  window.bvHome=()=>{if(!home())return;try{scrollTo({top:0,behavior:RM.matches?'auto':'smooth'})}catch(e){scrollTo(0,0)}};

  /* ---------- fondo: las arenas pintadas, una tras otra ---------- */
  const ARS=['temple','city','canyon'],bgU=k=>{try{if(typeof assetUrl==='function'){const u=assetUrl('bg','arena-'+k+'.webp');if(u)return u}}catch(e){}return 'bg/arena-'+k+'.webp'};
  const host=D.querySelector('.ui-bg');let bgI=0,bgT=0;
  function bgBuild(){
    if(!host||host.dataset.bv)return;host.dataset.bv=1;host.className='ui-bg bv-bg';
    host.innerHTML=ARS.map((k,i)=>`<i class="bv-art${i?'':' on'}" data-k="${k}"></i>`).join('')+'<b class="bv-shade"></b><b class="bv-grain"></b>';
    const first=host.querySelector('.bv-art');first.style.backgroundImage=`url("${bgU(ARS[0])}")`;
    if(RM.matches)return;
    bgT=setInterval(()=>{if(!home()||D.visibilityState!=='visible')return;const ls=host.querySelectorAll('.bv-art');if(ls.length<2)return;
      const n=(bgI+1)%ls.length,el=ls[n];if(!el.style.backgroundImage)el.style.backgroundImage=`url("${bgU(el.dataset.k)}")`;
      // se carga la imagen antes de mostrarla: el fundido nunca enseña un hueco negro
      const im=new Image();im.onload=im.onerror=()=>{ls[bgI].classList.remove('on');el.classList.add('on');bgI=n};im.src=bgU(el.dataset.k)},10000);
  }

  /* ---------- luchador destacado ---------- */
  const tops=()=>{const P=(typeof POOLS!=='undefined'&&POOLS.anime)||[],v=c=>{try{return BidEngine.vpw?BidEngine.vpw(c):c.pw||0}catch(e){return c.pw||0}};
    return P.filter(c=>c&&v(c)>=800).sort((a,b)=>v(b)-v(a)).slice(0,34)};
  const artFor=c=>{try{if(has(artUrl)){const u=artUrl(c);if(u)return u}}catch(e){}return null};
  const nm=c=>{try{return has(dnh)?dnh(c):esc(c.n)}catch(e){return esc(c.n)}};
  const ser=c=>{try{return has(an)?an(c.a):c.a}catch(e){return c.a}};
  let featL=[],featI=-1,featT=0;
  function featShow(tries){
    const box=$('bvFeat');if(!box||!featL.length)return;
    featI=(featI+1)%featL.length;const c=featL[featI],u=artFor(c);
    if(!u){if((tries||0)<featL.length)featShow((tries||0)+1);return}
    let tr='';try{if(c.tr&&has(trT)){const un=typeof UNQ!=='undefined'&&UNQ.has(c.tr);tr=`<u style="--sc:${un&&typeof SIGC!=='undefined'&&SIGC[c.tr]||'#f3ecdc'}">${un?'★':'✦'} ${esc(trT(c.tr,0))}</u>`}}catch(e){}
    const im=new Image();im.decoding='async';
    im.onload=()=>{
      const old=box.querySelectorAll('.bv-fc');old.forEach(o=>{o.classList.add('out');setTimeout(()=>o.remove(),900)});
      const card=D.createElement('span');card.className='bv-fc';card.style.setProperty('--h',c.h||30);
      card.innerHTML=`<i class="bv-glow" aria-hidden="true"></i><img class="bv-fa" alt="" src="${u}"><span class="bv-fi"><small>${esc(x('feat'))}</small><b>${nm(c)}</b><em>${esc(ser(c))}</em><span class="bv-fp"><strong>${c.pw}</strong><small>${esc(x('pw'))}</small></span>${tr}</span>`;
      box.appendChild(card);box.setAttribute('aria-label',x('featH')+' · '+c.n);
      // el siguiente, ya descargado
      const nx=featL[(featI+1)%featL.length],nu=nx&&artFor(nx);if(nu){const p=new Image();p.src=nu}};
    im.onerror=()=>{featShow((tries||0)+1)};im.src=u;
  }
  function featStart(){
    if(featT||!$('bvFeat'))return;featL=tops().filter(c=>!!artFor(c));
    for(let i=featL.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[featL[i],featL[j]]=[featL[j],featL[i]]} // orden al azar en cada visita
    if(!featL.length)return;featShow(0);
    if(!RM.matches)featT=setInterval(()=>{if(home()&&D.visibilityState==='visible')featShow(0)},7000);
  }

  /* ---------- números y ranking ---------- */
  const fmtN=n=>{try{return Number(n).toLocaleString(L()==='es'?'es-ES':'en-US')}catch(e){return String(n)}};
  function stats(){
    let n=0;try{n+=(POOLS.anime||[]).length}catch(e){}try{n+=(typeof UFC!=='undefined'?UFC:[]).length}catch(e){}try{n+=(typeof FUTP!=='undefined'?FUTP:[]).length}catch(e){}
    const a=$('bvN1');if(a&&n)a.textContent=fmtN(n);
  }
  let rk=null;
  function rkPaint(){
    const el=$('bvRk');if(!el)return;
    if(location.protocol==='file:'){el.innerHTML=`<li class="msg">${esc(x('rkFile'))}</li>`;return}
    if(rk===null)return; // cargando: se quedan los esqueletos
    if(rk===false){el.innerHTML=`<li class="msg">${esc(x('rkErr'))}</li>`;return}
    const rows=(rk.rows||[]).slice(0,5);
    if(!rows.length){el.innerHTML=`<li class="msg">${esc(x('rkEmpty'))}</li>`;return}
    const av=p=>p.av&&has(window.bvAvTag)?bvAvTag(p.av,'bv-av'):`<span class="bv-av">${esc((p.name||'?')[0].toUpperCase())}</span>`;
    el.innerHTML=rows.map(p=>`<li class="p${p.pos}${p.me?' me':''}"><b class="bv-pos">${p.pos}</b>${av(p)}<span class="bv-pn"><b>${esc(p.name)}${p.me?` <em>${esc(x('you'))}</em>`:''}</b><small>${esc(x('wl').replace('{w}',p.w).replace('{l}',p.l))}</small></span><strong class="bv-pt">${fmtN(p.pts)}<small>${esc(x('pts'))}</small></strong></li>`).join('');
    try{if(has(window.wantImg)&&typeof POOLS!=='undefined')wantImg(rows.map(p=>POOLS.anime.find(c=>c.n===p.av)).filter(Boolean))}catch(e){}
  }
  function rkLoad(){
    if(location.protocol==='file:'||typeof fetch!=='function'){rkPaint();return}
    let tok='';try{tok=localStorage.getItem('bvauth')||''}catch(e){}
    fetch('/api/ranking?period=all',{headers:tok?{Authorization:'Bearer '+tok}:{}}).then(r=>r.ok?r.json():null).then(j=>{
      rk=j&&Array.isArray(j.rows)?j:false;const n=$('bvN3');if(n&&j&&j.players!=null)n.textContent=fmtN(j.players);rkPaint()}).catch(()=>{rk=false;rkPaint()});
  }

  /* ---------- textos ---------- */
  function paint(){
    D.querySelectorAll('[data-sx]').forEach(e=>e.textContent=x(e.dataset.sx));
    const f=$('bvFeat');if(f&&!f.getAttribute('aria-label'))f.setAttribute('aria-label',x('featH'));
    stats();rkPaint();
  }
  if(has(window.setLang)){const s0=window.setLang;window.setLang=function(l){s0(l);paint()}}

  /* ---------- la barra de pestañas solo se marca en Inicio; al volver de una partida se refrescan los datos ---------- */
  let wasHome=home();
  new MutationObserver(()=>{const h=home();if(h&&!wasHome){rkLoad();if(!featT)featStart()}wasHome=h}).observe(body,{attributes:true,attributeFilter:['class']});

  paint();bgBuild();
  const go=()=>{featStart();rkLoad()};
  (typeof assetsReady!=='undefined'&&assetsReady&&assetsReady.then?assetsReady:Promise.resolve()).then(()=>{
    // con el índice de imágenes, el primer fondo con su huella (?v=) para que la caché lo guarde para siempre
    try{const f=host&&host.querySelector('.bv-art');if(f)f.style.backgroundImage=`url("${bgU(ARS[0])}")`}catch(e){}
    go()},go);
})();
