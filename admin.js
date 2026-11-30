'use strict';
/* BidVerse · MODO ADMIN: combates a medida, sin subasta.
   Solo aparece para las cuentas que el servidor marca como admin (server/db.js → ADMINS: Perdedor y pablo; el servidor
   lo dice al iniciar sesión y al comprobar la sesión guardada). Eliges quién pelea en cada lado:
     · Anime: hasta 3 por equipo, en el orden en que los añades (sale primero el de arriba).
     · UFC: un peleador contra otro, de cualquier peso.
   Se ve el combate de siempre. Es una partida local: no da ni quita puntos de ranking. */
(()=>{
  const $=id=>document.getElementById(id);
  const T={
    es:{btn:'Modo admin',title:'Modo admin · combate a medida',
      sub:'Toca un lado para elegir a quién le añades luchadores y después tócalos en la lista. Toca uno del equipo para quitarlo. Sale primero el de arriba.',
      subU:'Elige un peleador para cada lado (puede ser de cualquier peso).',
      q:'Buscar personaje, serie o división…',go:'¡A pelear!',rnd:'Al azar',clr:'Vaciar',side:'Jugador {0}',need:'Pon al menos un luchador en cada lado.',none:'Nada con ese nombre.',
      full:'Equipo completo',rm:'Quitar'},
    en:{btn:'Admin mode',title:'Admin mode · custom fight',
      sub:'Tap a side to choose who you are adding fighters to, then tap them in the list. Tap one in a team to remove it. The top one fights first.',
      subU:'Pick one fighter for each side (any weight class).',
      q:'Search character, series or division…',go:'Fight!',rnd:'Random',clr:'Clear',side:'Player {0}',need:'Put at least one fighter on each side.',none:'Nothing with that name.',
      full:'Team full',rm:'Remove'}};
  const x=()=>T[typeof lang!=='undefined'&&T[lang]?lang:'es'];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const isAdm=()=>!!(window.bvAdmin&&bvAdmin());
  const A={cat:'anime',t:[[],[]],side:0,q:''};
  const MAX=()=>A.cat==='ufc'?1:BidEngine.MAXC;
  const pool=()=>A.cat==='ufc'?UFC:POOLS.anime;
  const sub=c=>A.cat==='ufc'?u('div_'+c.cls).split(' · ')[0]:an(c.a);
  let mine=0; // bt del último combate admin: «Otra partida» vuelve aquí solo si no se ha jugado nada después

  // botón en la cabecera (junto a Ranking) y ventana
  const hub=document.querySelector('.hub'),btn=document.createElement('button');
  btn.className='cta s adm-btn';btn.id='hAdm';btn.type='button';btn.hidden=true;btn.onclick=()=>openAdm();
  if(hub)hub.appendChild(btn);
  const box=document.createElement('div');box.className='modal';box.id='adm';
  box.innerHTML=`<div class="mbox adm"><div class="mh"><h3 id="admT"></h3><button type="button" id="admX" aria-label="Close">✕</button></div>
<div class="tabs" id="admTabs"><button type="button" data-c="anime">Anime</button><button type="button" data-c="ufc">UFC</button></div>
<p class="mnote" id="admSub"></p><div class="adm-sides" id="admSides"></div>
<input id="admQ" type="search" autocomplete="off" spellcheck="false"><div class="adm-grid" id="admGrid"></div>
<p class="olerr" id="admErr" aria-live="polite"></p>
<div class="olrow"><button class="go" type="button" id="admGo"></button><button class="skip" type="button" id="admRnd"></button><button class="skip" type="button" id="admClr"></button></div></div>`;
  document.body.appendChild(box);
  box.onclick=e=>{if(e.target===box)closeAdm()};$('admX').onclick=()=>closeAdm();
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&box.classList.contains('open'))closeAdm()});

  const err=s=>{$('admErr').textContent=s||''};
  function sides(){const X=x();
    $('admSides').innerHTML=[0,1].map(s=>{const t=A.t[s];
      const li=Array.from({length:MAX()},(_,k)=>{const c=C(t[k]);return c?`<li><button type="button" class="adm-c" data-rm="${k}" style="--h:${c.h}" title="${esc(X.rm)}"><span class="adm-av">${avInner(c.n)}</span><span class="adm-nm"><b>${dnh(c)}</b><small>${esc(sub(c))}${A.cat==='anime'?' · '+c.pw:''}</small></span><i aria-hidden="true">✕</i></button></li>`:`<li class="adm-e">${k+1}</li>`}).join('');
      return `<section class="adm-side${A.side===s?' on':''}" data-s="${s}" style="--c:var(--p${s+1});--on:var(--on${s+1})"><h4>${esc(X.side.replace('{0}',s+1))}<small>${t.length}/${MAX()}</small></h4><ol>${li}</ol></section>`}).join('<b class="adm-vs">VS</b>')}
  function grid(){const X=x(),q=A.q.trim().toLowerCase(),t=A.t[A.side],full=t.length>=MAX();
    const list=pool().filter(c=>!q||[c.n,dn(c),sub(c)].some(s=>String(s).toLowerCase().includes(q))).sort((a,b)=>dn(a).localeCompare(dn(b)));
    $('admGrid').innerHTML=list.map(c=>{const on=t.includes(c.n);return `<button type="button" class="adm-o${on?' on':''}" data-n="${esc(c.n)}" ${full&&!on?'disabled':''} title="${esc(dn(c)+' · '+sub(c))}"><span class="adm-av">${avInner(c.n)}</span><b translate="no">${esc(dn(c))}</b><small>${A.cat==='anime'?c.pw:esc(sub(c))}</small></button>`}).join('')||`<p class="avno">${X.none}</p>`;
    $('admGrid').classList.toggle('full',full);
    if(typeof wantImg==='function')wantImg(list)}
  function paint(){const X=x();
    $('admT').textContent=X.title;$('admSub').textContent=A.cat==='ufc'?X.subU:X.sub;$('admQ').placeholder=X.q;
    $('admGo').textContent=X.go;$('admRnd').textContent=X.rnd;$('admClr').textContent=X.clr;
    $('admTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.c===A.cat));
    $('admGo').disabled=!A.t[0].length||!A.t[1].length;
    sides();grid()}

  $('admTabs').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.c===A.cat)return;A.cat=b.dataset.c;A.t=[[],[]];A.side=0;err('');paint()};
  $('admSides').onclick=e=>{const r=e.target.closest('[data-rm]'),s=e.target.closest('.adm-side');if(!s)return;const p=+s.dataset.s;
    if(r){A.t[p].splice(+r.dataset.rm,1);A.side=p}else A.side=p;err('');paint()};
  $('admGrid').onclick=e=>{const b=e.target.closest('.adm-o');if(!b||b.disabled)return;const n=b.dataset.n,t=A.t[A.side],k=t.indexOf(n);
    if(k>=0)t.splice(k,1);else if(t.length<MAX()){t.push(n);if(t.length>=MAX()&&A.t[1-A.side].length<MAX())A.side=1-A.side} // equipo lleno: pasa solo al otro lado
    err('');paint()};
  $('admQ').oninput=()=>{A.q=$('admQ').value;grid()};
  $('admRnd').onclick=()=>{const L=pool(),pick=(n,no)=>{const r=[];while(r.length<n){const c=L[Math.floor(Math.random()*L.length)].n;if(!r.includes(c)&&!no.includes(c))r.push(c)}return r};
    A.t[0]=pick(MAX(),[]);A.t[1]=pick(MAX(),A.t[0]);err('');paint()};
  $('admClr').onclick=()=>{A.t=[[],[]];A.side=0;err('');paint()};
  $('admGo').onclick=()=>fight();

  window.openAdm=()=>{if(!isAdm())return;if(typeof net!=='undefined'&&net)return; // en una partida online no: se abandonaría sin avisar al servidor
    err('');$('admQ').value=A.q;paint();box.classList.add('open');setTimeout(()=>$('admQ').focus({preventScroll:true}),50)};
  window.closeAdm=()=>box.classList.remove('open');
  window.admPaint=()=>{btn.textContent=x().btn;btn.hidden=!isAdm();if(!isAdm())closeAdm();else if(box.classList.contains('open'))paint()};
  // «Otra partida» al final de un combate admin: vuelve a la ventana con los mismos equipos (para repetirlo o cambiarlo)
  window.admAgain=()=>{if(!mine||mine!==bt||!isAdm())return false;openAdm();return true};

  // Mismo arranque que una partida normal (game.js → start), pero sin subasta: los equipos ya vienen hechos y se va directo al combate.
  function fight(){const X=x(),t=A.t.map(s=>s.slice());
    if(!t[0].length||!t[1].length){err(X.need);return}
    if(!isAdm()||(typeof net!=='undefined'&&net))return;
    closeAdm();const c=A.cat;
    CPU=null;closeLineup();gameBg(c);bt++;clearInterval(tick);tick=0;$('wipe').className='wipe';document.querySelector('.board').style.display='';
    $('end').className='end';$('end').innerHTML='';$('end').style.display='none';
    cat=c;$('game').classList.toggle('ufc',c==='ufc');$('game').classList.remove('fut');
    G=BidEngine.create({cat:c,pool:POOLS[c],divs:c==='ufc'?UFC_DIVS:[]});
    if(c==='ufc'){const a=C(t[0][0]),b=C(t[1][0]);G.divs=UFC_DIVS.filter(d=>d.k===a.cls);G.P[0].c=[{...a,paid:0}];G.P[1].c=[{...b,cls:a.cls,paid:0}]} // la velada empareja por división: el 2 pelea «en la del 1»
    else t.forEach((s,p)=>{G.P[p].c=s.map(n=>({...C(n),paid:0}))});
    G.idx=G.deck.length;G.cur=null;G.phase='fight';G.locked=true;mirror();
    $('P1').innerHTML=panel(0);$('P2').innerHTML=panel(1);
    $('menu').style.display='none';$('game').style.display='block';
    wantImg(t.flat().map(C),true);
    const tk=++bt;mine=tk;
    (c==='ufc'?night:run)(tk).catch(er=>{if(er!==0)throw er});
  }

  admPaint();
})();
