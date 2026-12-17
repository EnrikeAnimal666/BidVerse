// BidVerse · lógica del juego. Datos: data-anime.js (POOLS.anime) y data-ufc.js (UFC) · idiomas: lang/*.js (LANGS)
POOLS.ufc=UFC;if(typeof FUT!=='undefined')POOLS.futbol=FUT;const FUTP=POOLS.futbol||[],FDIVS=typeof FUT_DIVS!=='undefined'?FUT_DIVS:[];
const {MAXC,SECS}=BidEngine; // las reglas viven en engine.js; aquí solo se pinta
let CPU=null,lastBid=0,G,net=null,cur,bid,leader,left,tick=0,P,skips,locked,cat,passed,free=-1,fp=false,bt=0,scTab='anime'; // net = datos de la partida online (null = partida local) // G = estado del motor; el resto es un espejo para pintar
const $=id=>document.getElementById(id),pad2=n=>String(n).padStart(2,'0');
const byN=new Map([...POOLS.anime,...UFC,...FUTP].map(c=>[c.n,c])),imgOf=n=>(byN.get(n)||{}).img;
/* ---------- IDIOMAS: u() = plantilla {0},{1}… de lang/xx.js · X = mensajes compuestos · t() = ambos ---------- */
let lang='en'; // idioma oficial: inglés. El traductor del navegador se encarga del resto (no hay botón de idioma).
const EXT={ // textos que no están en lang/*.js (fútbol); FUTX solo se usa durante una partida de fútbol (dinero en millones)
 es:{cat3:'Fútbol',cat3d:'Ficha un once de leyendas y cracks actuales. Elige tu formación (las 44 de FC 27) y gasta 100 millones.',nPlayers:'{0} futbolistas',tabFut:'Fútbol',olCreateFutbol:'Crear sala · Fútbol',
  div_GK:'Porteros',div_DEF:'Defensas',div_MID:'Centrocampistas',div_FWD:'Delanteros',legend:'Leyenda',
  scaleNoteFut:'Media y estadísticas de EA SPORTS FC 27 (ritmo, tiro, pase, regate, defensa y físico). Las leyendas llevan su carta Icono (las que no tienen Icono, su mejor carta de FIFA/FC). En el partido cuentan: el tiro decide cuánto mete cada uno. Las fotos salen de Wikipedia.'},
 en:{cat3:'Football',cat3d:'Sign an XI of legends and current stars. Pick your formation (all 44 from FC 27) and spend 100 million.',nPlayers:'{0} players',tabFut:'Football',olCreateFutbol:'Create room · Football',
  div_GK:'Goalkeepers',div_DEF:'Defenders',div_MID:'Midfielders',div_FWD:'Forwards',legend:'Legend',
  scaleNoteFut:'Ratings and stats from EA SPORTS FC 27 (pace, shooting, passing, dribbling, defending and physical). Legends use their Icon card (or their best FIFA/FC card if they have no Icon). They count in the match: shooting decides how much each player scores. Photos come from Wikipedia.'}};
const FUTX={es:{paid:'{0}M',forPrice:'{0}M',errMoney:'Solo te quedan {0}M.',errOver:'Tienes que pujar más de {0}M.',bidPh:'Millones'},
 en:{paid:'{0}M',forPrice:'{0}M',errMoney:'You only have {0}M left.',errOver:'You must bid more than {0}M.',bidPh:'Millions'}};
const NMS=()=>(net&&net.names)||(CPU&&CPU.names),WN={en:{wins:'{0} wins!',winsH:'{0} wins'},es:{wins:'¡Gana {0}!',winsH:'Gana {0}'}}; // con nombres (online o CPU): "Gana CPU" en vez de "Gana el Jugador 2"
const youWin=k=>({en:{wins:'You win!',winsH:'You win'},es:{wins:'¡Ganas tú!',winsH:'Ganas tú'}}[lang]||{wins:'You win!',winsH:'You win'})[k];
const u=(k,...a)=>(k==='wins'||k==='winsH')&&NMS()&&NMS()[a[0]-1]?(['You','Tú'].includes(NMS()[a[0]-1])?youWin(k):(WN[lang]||WN.en)[k].replace('{0}',NMS()[a[0]-1])):k==='player'&&NMS()&&NMS()[a[0]-1]?NMS()[a[0]-1]:String((cat==='futbol'?(FUTX[lang]||FUTX.es)[k]:undefined)??LANGS[lang].ui[k]??(EXT[lang]||EXT.es)[k]??LANGS.en.ui[k]??EXT.en[k]??k).replace(/\{(\d+)\}/g,(m,i)=>a[i]??m);
const money=v=>cat==='futbol'?v+'M':'$'+v;
const X={
soldLine:(p,b)=>`${u('sold')}<br>${u('player',p)} · $${b}`,
stampSold:(p,nm,pr)=>`<small>${u('sold')}</small><strong>${u('player',p)}</strong><u>${u('takes','<b>'+nm+'</b>')}</u><em>${pr}</em>`,
discard:()=>`${u('lotDiscarded')}<br>${u('minusSkip')}`,noBidsStamp:()=>`${u('noBids')}<br>${u('minusSkipEach')}`,
brokeStamp:()=>`<small>${u('noMoney')}</small><strong>${u('randomDeal')}</strong><u>${u('brokeLine')}</u>`,
afkStamp:()=>`<small>${u('nobodyBids')}</small><strong>${u('randomDeal')}</strong><u>${u('afkLine')}</u>`,
infoFree:(p,nm,f)=>u(f?'infoFreeForced':'infoFree',p,nm),
hintFree:(o,f,n)=>n?u('hintFree',o,f,n):u('hintFreeForced',o,f),
sends:(p,nm)=>u('sends',p,`<b>${nm}</b>`),
giftInfo:(w,nm)=>lang==='es'?`${u('player',2-w)} pasa de ${nm}: se lo queda ${u('player',w+1)} gratis.`:`${u('player',2-w)} passes on ${nm}: ${u('player',w+1)} gets it for free.`,
maxedInfo:(w,nm,pr,m)=>lang==='es'?`${u('player',2-w)} no tiene dinero para superar ${money(pr)}: ${u('player',w+1)} se lleva a ${nm} por ${money(pr)} · le quedan ${money(m)}.`:`${u('player',2-w)} can't top ${money(pr)}: ${u('player',w+1)} takes ${nm} for ${money(pr)} · ${money(m)} left.`,
infoSold:(p,nm,pr,m)=>cat==='futbol'?(lang==='es'?`${u('player',p)} ficha a ${nm} por ${pr}M. Le quedan ${m}M.`:`${u('player',p)} signs ${nm} for ${pr}M. ${m}M left.`):u('infoSold',p,nm,pr,m),
passGift:()=>lang==='es'?'Pasar · se lo queda el rival (no gasta saltos)':'Pass · your rival gets it (no skip cost)',
stampRand:(p,nm,broke)=>`<small>${u(broke?'noMoney':'nobodyBids')}</small><strong>${u('player',p)}</strong><u>${u('takes','<b>'+nm+'</b>')}</u><em>${lang==='es'?'Al azar':'Random'}</em>`,
randInfo:(p,nm,broke)=>lang==='es'?`${broke?'Nadie tiene dinero':'Nadie ha pujado'} por ${nm}: se lo lleva ${u('player',p)} al azar. La subasta sigue.`:`${broke?'Nobody has money':'Nobody bid'} for ${nm}: ${u('player',p)} gets it at random. The auction goes on.`};
const t=(k,...a)=>X[k]?X[k](...a):u(k,...a);
const dn=c=>LANGS[lang].names?.[c.n]||c.n,dnh=c=>`<span translate="no">${dn(c)}</span>`,an=a=>LANGS[lang].animes?.[a]||a,fe=c=>LANGS[lang].feats?.[c.n]||c.f;
/* ---------- ICONOS PROPIOS (SVG en lugar de emojis): golpe, guardia, técnica, definitivo, habilidad ★, aturdido, auto, sonido, micro ----------
   Siluetas macizas del color del texto (currentColor); los huecos se recortan con «evenodd», así se ven nítidas a cualquier tamaño. */
const ICO=(()=>{const n=v=>+v.toFixed(2),s=(b,vb='0 0 32 32')=>`<svg class="ico" viewBox="${vb}" aria-hidden="true" focusable="false">${b}</svg>`,
  F=d=>`<path fill="currentColor" fill-rule="evenodd" d="${d}"/>`,L=(d,w=2.2)=>`<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
  O=(x,y,r)=>`M${x} ${n(y-r)}A${r} ${r} 0 1 1 ${x} ${n(y+r)}A${r} ${r} 0 1 1 ${x} ${n(y-r)}Z`, // círculo
  B=(x,y,w,h,r)=>`M${n(x+r)} ${y}H${n(x+w-r)}A${r} ${r} 0 0 1 ${n(x+w)} ${n(y+r)}V${n(y+h-r)}A${r} ${r} 0 0 1 ${n(x+w-r)} ${n(y+h)}H${n(x+r)}A${r} ${r} 0 0 1 ${x} ${n(y+h-r)}V${n(y+r)}A${r} ${r} 0 0 1 ${n(x+r)} ${y}Z`, // rectángulo redondeado
  spk='M4 12.2h5.6l6.8-5.8v19.2l-6.8-5.8H4z';
  return{
    S:s(F(B(4.6,6,5,8.6,2.5)+B(10.8,4.6,5,10,2.5)+B(17,5.2,5,9.4,2.5)+B(23.2,6.8,4.4,7.8,2.2)+ // Golpe: puño (nudillos, pulgar y palma)
      'M7.1 15.8H16.5A2.5 2.5 0 0 1 16.5 20.8H7.1A2.5 2.5 0 0 1 7.1 15.8ZM20.2 15.8H25.6Q27.6 15.8 27.6 17.8V22.6Q27.6 27.6 22.6 27.6H9.6Q4.6 27.6 4.6 22.6V22H16.5A3.7 3.7 0 0 0 20.2 18.3Z')),
    G:s(F('M16 2.6L27.4 6.6V15C27.4 22.4 22.6 27.3 16 29.6C9.4 27.3 4.6 22.4 4.6 15V6.6ZM16 5.3L25 8.4V15.1C25 20.9 21.2 25 16 27C10.8 25 7 20.9 7 15.1V8.4ZM16 8.1L9.3 10.4V15.2C9.3 19.6 12.1 22.8 16 24.5Z')), // Guardia: escudo partido
    T:s(F(O(20.2,16,8.6)+O(20.2,16,5.3)+O(20.2,16,2.7))+F('M12.4 12.4L3 8.2L14.1 9.9ZM11.7 14.8L1 16L11.7 17.2ZM12.4 19.6L3 23.8L14.1 22.1Z')), // Técnica: esfera de ki lanzada
    U:s(F('M16 1.2L18.2 7.9L22.5 4.8L22.3 9.7L28.5 8.8L23.9 13.9L28.6 16L24.5 18.3L29 23.5L22 22L22.6 27.3L18.3 24.4L16 30.2L13.9 24L9.7 27L9.7 22.3L3.2 23.4L7.9 18.2L2.7 16L7.7 13.8L3.6 8.8L10.2 10.2L9.6 4.9L13.7 7.5Z'+
      'M14.4 11.4A1.6 1.6 0 0 1 17.6 11.4V17A1.6 1.6 0 0 1 14.4 17Z'+O(16,21.8,1.75))), // Definitivo: estallido con «!»
    A:s(F(O(16,16,14.4)+O(16,16,12.2)+'M16 7.4L18.3 13.4L24.7 13.8L19.7 17.8L21.4 24L16 20.5L10.6 24L12.3 17.8L7.3 13.8L13.7 13.4Z')), // habilidad ★: sello con estrella
    N:s(L('M17 16L17.2 16.4L17.2 17L16.9 17.5L16.4 18L15.6 18.3L14.7 18.2L13.9 17.8L13.1 17L12.7 16L12.6 14.8L13.1 13.5L14 12.5L15.2 11.7L16.8 11.5L18.4 11.8L19.9 12.7L21.1 14.2L21.6 16L21.5 18L20.7 20L19.2 21.6L17.2 22.6L14.8 22.8L12.4 22.2L10.3 20.8L8.8 18.6L8 16L8.3 13.2L9.5 10.6L11.6 8.4L14.4 7.1L17.6 6.9L20.8 7.8L23.5 9.7L25.4 12.6L26.3 16L25.9 19.6L24.3 22.9L21.5 25.6L18 27.1L14 27.4L10.1 26.2L6.7 23.8L4.4 20.2L3.4 16',2.3)), // aturdido: espiral
    ok:s(L('M6.5 16.8l6 6L25.5 9.5',3.2)),
    auto:s('<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/></g>','0 0 24 24'),
    snd:s(F(spk)+L('M20.4 11.6q2.4 4.4 0 8.8M24 8.2q4.6 7.8 0 15.6')),
    mute:s(F(spk)+L('M20.8 12.6l6.8 6.8M27.6 12.6l-6.8 6.8')),
    mic:s(F(B(12,3.5,8,14,4))+L('M7.6 14.6q0 8.8 8.4 8.8t8.4-8.8M16 23.4v5M11.2 28.4h9.6'))}})();
/* ---------- SONIDO: sintetizado en el navegador (sin archivos de audio) ----------
   Nada de pitidos de 8 bits: un golpe es un cuerpo grave que cae de tono + el chasquido de ruido filtrado; la guardia suena a metal
   (parciales inarmónicos); el ki, a ruido que sube con ondas desafinadas tras un filtro que se abre; todo pasa por una sala (reverb
   generada) y un compresor, y cada golpe cambia un poco de tono para que dos seguidos nunca suenen idénticos.
   fx(k, pan, at): pan = -1 izquierda … 1 derecha · at = retraso en segundos. */
const SND=(()=>{
  let ctx=null,dead=false,on=true,vol=1,out=null,rev=null,NB=null,SAT=null,DL=0;try{on=localStorage.getItem('bvsnd')!=='0';const v=parseFloat(localStorage.getItem('bvvol'));if(v>=0&&v<=1)vol=v}catch(e){}
  const build=c=>{
    const comp=c.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.002;comp.release.value=.2;comp.connect(c.destination);
    out=c.createGain();out.gain.value=.85*vol;out.connect(comp);
    const sr=c.sampleRate;NB=c.createBuffer(1,sr*2,sr);const nd=NB.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1; // ruido blanco
    SAT=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;SAT[i]=Math.tanh(x*3)/Math.tanh(3)}                               // saturación suave
    const len=Math.floor(sr*1.8),ir=c.createBuffer(2,len,sr);                                                                              // sala: ruido estéreo que se apaga
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3)*Math.min(1,i/(sr*.01))}
    const cv=c.createConvolver(),hp=c.createBiquadFilter();cv.buffer=ir;hp.type='highpass';hp.frequency.value=200;rev=c.createGain();rev.gain.value=.5;rev.connect(hp);hp.connect(cv);cv.connect(out)};
  const unlock=()=>{if(!ctx&&!dead){try{ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){dead=true;return}try{build(ctx)}catch(e){if(!out)out=ctx.destination;rev=null}decAll()}if(ctx&&ctx.state==='suspended')ctx.resume()};
  ['pointerdown','keydown'].forEach(ev=>addEventListener(ev,unlock,{passive:true})); // los navegadores exigen un clic antes de dejar sonar
  const R=(a,b)=>a+Math.random()*(b-a),now=()=>ctx.currentTime+DL;
  const dst=(pan,wet)=>{const g=ctx.createGain();let n=out; // salida seca (con su lado) + envío a la sala
    if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));p.connect(out);n=p}
    g.connect(n);if(wet&&rev){const w=ctx.createGain();w.gain.value=wet;g.connect(w);w.connect(rev)}return g};
  const env=(p,t,a,d,v)=>{p.setValueAtTime(.0001,t);p.exponentialRampToValueAtTime(Math.max(.0002,v),t+a);p.exponentialRampToValueAtTime(.0001,t+a+d)};
  // ruido filtrado · f (→ f2 si barre, en fd s), q, ty = tipo de filtro, a = ataque, d = caída, v = volumen, pan, wet = cuánto va a la sala
  const nz=(at,o)=>{if(!NB)return;const t=now()+at,a=o.a||.003,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),e=ctx.createGain();
    s.buffer=NB;s.loop=true;f.type=o.ty||'bandpass';f.Q.value=o.q==null?1:o.q;f.frequency.setValueAtTime(o.f,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+(o.fd||a+o.d));
    env(e.gain,t,a,o.d,o.v);s.connect(f);f.connect(e);e.connect(dst(o.pan,o.wet));s.start(t,Math.random()*1.8);s.stop(t+a+o.d+.05)};
  // oscilador · ty, f (→ f2 en fd s), det = desafinado, sat = saturado, lp (→ lp2 en lfd s) = filtro que se abre
  const os=(at,o)=>{const t=now()+at,a=o.a||.002,s=ctx.createOscillator(),e=ctx.createGain();let n=s;
    s.type=o.ty||'sine';s.frequency.setValueAtTime(o.f,t);if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t+(o.fd||a+o.d));if(o.det)s.detune.value=o.det;
    if(o.sat&&SAT){const w=ctx.createWaveShaper();w.curve=SAT;n.connect(w);n=w}
    if(o.lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=o.q||.8;f.frequency.setValueAtTime(o.lp,t);if(o.lp2)f.frequency.exponentialRampToValueAtTime(o.lp2,t+(o.lfd||a+o.d*.4));n.connect(f);n=f}
    env(e.gain,t,a,o.d,o.v);n.connect(e);e.connect(dst(o.pan,o.wet));s.start(t);s.stop(t+a+o.d+.05)};
  const thump=(at,f,f2,d,v,o)=>os(at,{f,f2,d,v,sat:1,...o});                                                                 // cuerpo grave que cae de tono
  const metal=(at,f,d,v,o={})=>[1,2.76,5.4,8.93].forEach((m,i)=>os(at,{f:f*m,a:.001,d:d/(1+i*.6),v:v/(1+i*.8),pan:o.pan,wet:o.wet==null?.35:o.wet})); // parciales inarmónicos
  const swish=(at,f,f2,d,v,pan)=>nz(at,{f,f2,fd:d,q:1.4,a:d*.35,d:d*.65,v,pan});                                            // barrido de aire
  const taiko=(at,v=.8,pan)=>{thump(at,R(92,100),52,.42,v,{pan,wet:.22});nz(at,{ty:'lowpass',f:700,f2:160,d:.2,v:v*.45,pan})};
  const crash=(at,v=.2,d=1.2)=>{nz(at,{ty:'highpass',f:4200,q:.5,d,v,wet:.45});nz(at,{f:7000,q:.6,d:d*.6,v:v*.6})};
  const brass=(at,fs,d,v)=>fs.forEach(f=>[-9,8].forEach(det=>os(at,{ty:'sawtooth',f:f*.985,f2:f,fd:.07,a:.035,d,v,det,lp:450,lp2:2600,lfd:.12,wet:.35}))); // metales: entra un pelín bajo y sube
  const gavel=(at,v)=>{thump(at,190,95,.09,v*.6);nz(at,{f:850,q:2.5,d:.08,v:v*.5,wet:.15})};                                    // martillo de subastador
  const whistle=(at,d)=>{const t=now()+at,s=ctx.createOscillator(),l=ctx.createOscillator(),lg=ctx.createGain(),tr=ctx.createGain(),e=ctx.createGain(); // silbato con su trino
    s.frequency.value=R(2900,2980);l.type='square';l.frequency.value=33;lg.gain.value=.35;tr.gain.value=.6;l.connect(lg);lg.connect(tr.gain);
    env(e.gain,t,.012,d,.11);s.connect(tr);tr.connect(e);e.connect(dst(0,.12));s.start(t);l.start(t);s.stop(t+d+.06);l.stop(t+d+.06)};
  const play=f=>{if(!on||!ctx||!out)return;try{f()}catch(e){}finally{DL=0}};
  /* MUESTRAS GRABADAS (anime-sounds/, solo en partidas de anime): la puja, la compra de un personaje, la cortinilla del combate, la entrada
     de cada luchador, los puñetazos (tres, al azar y con el tono un pelín cambiado), el crítico, el golpe final, los rayos, la ráfaga de
     golpes, el ataque definitivo y la victoria. Se piden al empezar la partida y se decodifican en cuanto el navegador deja sonar; si una
     aún no ha llegado (o falta el archivo), suena la sintetizada de siempre. [archivo, volumen]: medidos para que todas suenen parejas.
     Más muestras de Pixabay (licencia de Pixabay: libres, sin atribución obligatoria; el autor y el número de cada una van en el nombre del
     archivo): esquiva, guardia, parada, carga de ki, despertar, explosiones, caída K.O., espadazo, terremoto, latido, la pluma de la Death
     Note, cadenas, el taiko de «¡Leído!», las cartas boca arriba, el corte de la habilidad única, el reloj de la subasta, el martillo de
     subastador (UFC y fútbol), la campana y el público de la UFC, y el silbato, el chut y el gol del fútbol. Volumen medido (RMS de la
     ventana de 300 ms más fuerte) para que suenen a la par que los puñetazos. Solo las de estilo anime (ANI) se quedan en el anime.
     Las elegidas por el jugador: el golpe de «¡Leído!» (hard_counter: solo el primer golpe, el archivo ya viene cortado; su silencio
     inicial lo salta CUT), el toque suave al elegir jugada y en los demás botones (select: se pide nada más abrir la página, UI), las rocas
     del Tengai Shinsei de Madara (cortadas a 2 s y algo más flojas que un puñetazo), Saltar en la subasta y el arranque del 3 contra 3 (start),
     la pancarta de presentación de las habilidades (sig: hability_presentation; el boom de antes era casi todo graves y en los altavoces
     de un portátil no se oía) y el golpe del que gana un choque de técnicas y le quita vida al otro (clash: hability_hit). Al elegir jugada
     solo suena el toque suave: las cartas boca arriba ya no tienen sonido propio (el de antes sonaba justo detrás y parecía el del botón).
     El terremoto (quake) empieza en el segundo 1,3 de su archivo (OFS): antes de eso es un murmullo que tampoco se oía. */
  const SMP={bid:[['bid',.75]],sold:[['BuyingCharacter',1]],curtain:[['FightStartPresentation',1.05]],land:[['SpawnFighterSound',.85]],ult:[['UltimateUse',1.8]],
    beam:[['beamHabilities',.6]],rush:[['jojosStandsHitsRafaga',.65]],crit:[['universfield-power-punch-192118',1]],fin:[['universfield-punch-impact-FINALIZADOR',1]],win:[['victoriaFinal',1]],
    hit:[['universfield-punch-04-383965',1],['universfield-punch-06-635893',.9],['khoamthanh-punch-knuckle-blunt-medium-503895',.9]],
    whiff:[['floraphonic-scifi-anime-whoosh-52-205271',.7],['freesound-fast-simple-chop-5-6270',1.9]],guard:[['freesound-block-6839',.75]],parry:[['sword-clash-241729',1.1]],
    charge:[['freesound-sci-fi-charge-up-37395',.55]],awake:[['freesound-anime-charge-03-96230',1.3]],boom:[['universfield-epic-cinematic-explosion-454857',.75]],
    nuke:[['soundreality-explosion-fx-343683',.73]],ko:[['universfield-heavy-body-fall-352446',.8]],slash:[['daviddumaisaudio-sword-slash-and-swing-185432',.7]],
    quake:[['themediaguy-earthquake-rumble-cracking-379298',1.2]],heart:[['universfield-heartbeat-single-383748',.65]],write:[['dragon-studio-pencil-writing-asmr-401726',.65]],
    chain:[['freesound-chains-48217',1.05]],sig:[['hability_presentation',1.3]],read:[['hard_counter',.9]],clash:[['hability_hit',.6]],
    select:[['_sound-soft-app-button-tap-sound-',.75]],rock:[['-small-rock-break-',.2]],skip:[['skip_sound',.6]],start:[['fight_start',1.3]],
    tick:[['freesound-clock-tick-tik-tak-76043',1.6]],gavel:[['intrepidmedia-gavel-of-justice-124029',1]],bell:[['opening-bell-421471',1.25]],
    crowd:[['dragon-studio-crowd-cheer-and-applause-406644',.34]],taiko:[['freesound-taiko-43348',1.15]],flip:[['freesound-flip-card-91468',4]],goal:[['dragon-studio-crowd-cheer-406646',.37]],whistle:[['freesound-referee-whistle-6320',.46]],kick:[['freesound-soccer-ball-kick-37625',1.4]]};
  const CUT={taiko:1,flip:1,bid:1,hit:1,crit:1,fin:1,rush:1,whiff:1,guard:1,parry:1,awake:1,ko:1,slash:1,heart:1,chain:1,sig:1,read:1,clash:1,tick:1,gavel:1,bell:1,kick:1,select:1,start:1}; // suenan desde el golpe (sin el silencio del principio)
  const DUR={taiko:1.3,flip:.7,rock:2,awake:2.2,quake:2.4,write:2.3,chain:1.6,tick:.42,crowd:3.2,whistle:1.5,charge:1.3,nuke:4,boom:3,gavel:1.6}; // las largas se cortan aquí con un fundido
  const ANI={bid:1,sold:1,curtain:1,land:1,ult:1,beam:1,rush:1,win:1,sig:1,awake:1,clash:1}; // de estilo anime: en la UFC y el fútbol suena la sintetizada
  const OFS={quake:1.3}; // desde qué segundo del archivo suena (la que no empieza por el golpe)
  const SV={taiko:.03,flip:.05,hit:.07,crit:.04,fin:0,rush:.02,beam:.03,land:0,curtain:0,win:0,ult:0, // fx() con muestra · cuánto puede cambiar el tono
    whiff:.08,guard:.05,parry:.04,charge:0,awake:0,boom:.05,nuke:0,ko:.03,slash:.06,quake:0,heart:0,write:0,chain:.04,sig:0,read:.03,clash:.03,bell:0,crowd:0,goal:0,whistle:0,kick:.08,select:.04,rock:.05,start:0};
  const UI={select:1}; // los botones suenan ya en el menú: esta muestra no espera a que empiece una partida
  const RAW={},BUF={};let want=false;
  const smpUrl=f=>{const n=f+'.mp3';return assetUrl('anime-sounds',n)||'anime-sounds/'+encodeURIComponent(n)};
  const lead=a=>{const d=a.getChannelData(0);let pk=0;for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>pk)pk=v}
    for(let i=0;i<d.length;i++)if(Math.abs(d[i])>pk*.2)return Math.max(0,i/a.sampleRate-.012);return 0};
  const decAll=()=>{if(!ctx)return;for(const k in SMP)SMP[k].forEach(([f,v])=>{const r=RAW[f];if(!r||r.dec)return;r.dec=1; // solo las ya pedidas
    r.then(b=>b&&new Promise((ok,ko)=>ctx.decodeAudioData(b,ok,ko))).then(a=>{if(a)(BUF[k]=BUF[k]||[]).push({a,v,o:CUT[k]?lead(a):OFS[k]||0})}).catch(()=>{})})};
  const get=ks=>{const go=()=>{for(const k of ks)SMP[k].forEach(([f])=>{if(!RAW[f])RAW[f]=fetch(smpUrl(f)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)});decAll()};
    assetsReady.then(go,go)};
  const fetchSmp=()=>{if(want||typeof fetch!=='function')return;want=true;get(Object.keys(SMP))};
  if(typeof fetch==='function')setTimeout(()=>get(Object.keys(UI)),0); // al acabar de cargar el script (assetsReady se declara más abajo)
  // suena la muestra k y devuelve true; false si no la hay (o es de estilo anime y la partida no lo es): entonces el que llama hace el sonido sintetizado
  const smp=(k,o={})=>{const L=BUF[k];if(!L||!L.length||ANI[k]&&cat!=='anime')return false;const s=L[L.length>1?Math.floor(Math.random()*L.length):0];
    const src=ctx.createBufferSource(),g=dst(o.pan,o.wet==null?.1:o.wet),t=now(),v=s.v*(o.v==null?1:o.v),d=DUR[k];src.buffer=s.a;src.playbackRate.value=(o.rate||1)*(o.vary?R(1-o.vary,1+o.vary):1);
    g.gain.setValueAtTime(v,t);if(d){g.gain.setValueAtTime(v,t+d-.25);g.gain.linearRampToValueAtTime(.0001,t+d);src.stop(t+d+.02)} // las largas, con fundido
    src.connect(g);src.start(t,s.o);return true};
  return{
    get on(){return on},
    get vol(){return vol},
    toggle(){on=!on;try{localStorage.setItem('bvsnd',on?'1':'0')}catch(e){}return on},
    setVol(v){vol=Math.max(0,Math.min(1,+v||0));try{localStorage.setItem('bvvol',String(vol))}catch(e){} // volumen general (deslizador del dock, ui.js)
      if(ctx&&out&&out.gain)out.gain.setTargetAtTime(.85*vol,ctx.currentTime,.03);return vol},
    pre(){fetchSmp()}, // empieza una partida: que vayan llegando las muestras
    /* BidVerse 2.0 · sonidos nuevos, siempre por capas (muestra grabada + algo sintetizado con su sala) y con contenido en medios y agudos
       para que se oigan en los altavoces de un portátil (el taiko grabado lleva la mitad de su energía por encima de 150 Hz). */
    gold(){play(()=>{if(!smp('taiko',{v:.55,rate:1.12,wet:.2}))taiko(0,.5);                                                          // aparece un lote dorado: taiko y monedas que brillan
      [1568,2093,2637,3136].forEach((f,i)=>metal(.05+i*.06,f,.55,.045,{wet:.5}));nz(.05,{ty:'highpass',f:6500,d:.35,v:.1,wet:.4})})},
    refund(p){play(()=>{const pn=p==null?0:sideOf(p)?.3:-.3;for(let i=0;i<9;i++)metal(i*.055+R(0,.02),R(2400,3600),.2,.035,{wet:.3,pan:pn}); // reembolso: cascada de monedas
      nz(0,{ty:'highpass',f:5000,d:.5,v:.06,pan:pn});DL=.02;smp('select',{v:.8,rate:1.3,pan:pn})})},
    mys(){play(()=>{if(!smp('whiff',{v:.8,rate:.8,wet:.3}))swish(0,2600,500,.4,.28);                                                // lote misterioso: la luz se apaga y suena una campana grave
      metal(.12,220,1.6,.07,{wet:.6});metal(.14,330,1.4,.04,{wet:.6});nz(.1,{f:900,q:.8,a:.3,d:.6,v:.08,wet:.5})})},
    reveal(){play(()=>{if(!smp('flip',{wet:.1}))nz(0,{f:3000,q:2,d:.05,v:.4});DL=.05;if(!smp('taiko',{v:.85,wet:.25}))taiko(0,.8);DL=0;crash(.06,.16,1.1)})}, // ¡se descubre!
    war(){play(()=>{[0,.17].forEach((t,i)=>{DL=t;if(!smp('taiko',{v:.9+i*.12,rate:1+i*.06,wet:.25}))taiko(0,.8)});DL=0;            // empieza la guerra de pujas: dos taikos, metales y la sala
      brass(.22,[146.8,220,293.7],.7,.03);crash(.2,.12,1);DL=.2;smp('crowd',{v:.5})})},
    warBid(lv,p){play(()=>{const pn=p==null?0:sideOf(p)?.3:-.3;if(!smp('taiko',{v:.6+Math.min(.4,lv*.06),rate:1+Math.min(.36,lv*.06),pan:pn,wet:.2}))taiko(0,.6,pn); // cada puja de la guerra: un taiko más agudo
      nz(0,{ty:'highpass',f:3000,d:.05,v:.12+Math.min(.12,lv*.02),pan:pn})})},
    snipe(p){play(()=>{const pn=p==null?0:sideOf(p)?.3:-.3;if(!smp('slash',{v:.9,pan:pn}))nz(0,{ty:'highpass',f:6500,f2:1600,fd:.1,d:.1,v:.32,pan:pn}); // ¡al límite!: espadazo y metal
      metal(.02,R(1180,1240),.6,.06,{wet:.4,pan:pn});DL=.03;if(!smp('taiko',{v:.7,rate:1.2,pan:pn}))taiko(0,.6,pn)})},
    heart(){play(()=>{if(!smp('heart',{v:.9}))thump(0,70,42,.13,.5)})}, // latido (va debajo del tictac, que es el que se oye en un portátil)
    finalDuel(){play(()=>{[0,.34,.58,.76,.9,1,1.08,1.14].forEach((t,i)=>{DL=t;if(!smp('taiko',{v:.55+i*.06,rate:.94+i*.025,wet:.3}))taiko(0,.5+i*.05)}); // redoble de taikos que se acelera
      DL=0;brass(1.2,[110,164.8,220,277.2],1.3,.034);crash(1.2,.2,1.6);metal(1.22,180,2.6,.1,{wet:.7})})},
    finish(){play(()=>{metal(0,180,3,.13,{wet:.75});metal(.01,268,2.4,.06,{wet:.7});if(!smp('boom',{v:.6,wet:.4}))nz(0,{ty:'lowpass',f:2400,f2:110,fd:.9,d:.95,v:.6,wet:.45}); // ¡FIN!: gong, estallido y platillo
      crash(.02,.2,1.8);DL=.55;if(!smp('taiko',{v:1,rate:.9,wet:.35}))taiko(0,.9)})},
    bid(p,amt){play(()=>{const pn=sideOf(p)?.25:-.25;if(smp('bid',{pan:pn,rate:1+Math.min(amt||0,40)/220,wet:.04}))return; // más agudo cuanto más alta la puja
      const f=(p?1180:980)*(1+Math.min(amt||0,40)/160);nz(0,{f,q:9,d:.07,v:.55,pan:pn});os(0,{ty:'triangle',f:f/2,d:.06,v:.12,pan:pn})})}, // bloque de madera
    sold(){play(()=>{if(smp('sold',{wet:.08})||smp('gavel',{wet:.08}))return;gavel(0,.55);gavel(.15,.55);gavel(.42,.9);metal(.48,1568,1,.05,{wet:.5})})},             // vendido: martillazos
    tap(){play(()=>{smp('select',{wet:.02,vary:.04})})},                                                                                  // botón cualquiera: toque suave (sin muestra, nada)
    skip(p){play(()=>{const pn=p==null?0:sideOf(p)?.25:-.25;if(smp('skip',{pan:pn,wet:.04}))return;swish(0,2600,700,.16,.24,pn)})},             // Saltar
    tick(){play(()=>{if(smp('tick',{wet:.02}))return;nz(0,{ty:'highpass',f:3800,d:.012,v:.35});os(0,{f:1900,d:.025,v:.04})})},                                                         // reloj
    fx(k,pan,at){play(()=>{DL=at||0;const p=pan||0;if(k in SV&&smp(k,{pan:p*.8,vary:SV[k]})){if(k==='heart'){DL+=.62;smp(k,{pan:p*.8,v:.75})}return}switch(k){                                      // combate
      case 'fin':thump(0,R(108,118),28,.42,.85,{pan:p,wet:.3});nz(0,{ty:'highpass',f:2400,q:.7,d:.09,v:.36,pan:p});nz(0,{ty:'lowpass',f:2200,f2:120,fd:.5,d:.55,v:.6,pan:p,wet:.4});crash(.02,.14,.9);break; // golpe final
      case 'rush':for(let i=0;i<9;i++){const t=i*.075;thump(t,R(150,190),R(50,60),.09,.42,{pan:p});nz(t,{f:R(1400,2400),q:.9,d:.04,v:.25,pan:p})}break;        // ráfaga de golpes
      case 'hit':thump(0,R(150,180),R(46,54),.13,.6,{pan:p});nz(0,{f:R(1500,2300),q:.9,d:.055,v:.38,pan:p});nz(0,{ty:'lowpass',f:900,d:.08,v:.22,pan:p,wet:.12});break;
      case 'crit':thump(0,R(128,140),36,.24,.75,{pan:p,wet:.25});nz(0,{ty:'highpass',f:2600,q:.7,d:.07,v:.32,pan:p});nz(0,{ty:'lowpass',f:1800,f2:180,d:.32,v:.48,pan:p,wet:.32});os(0,{ty:'square',f:R(2100,2500),f2:800,d:.035,v:.05,pan:p});break;
      case 'whiff':swish(0,R(2400,2900),R(420,520),.2,.32,p);break;
      case 'guard':metal(0,R(430,470),.55,.13,{pan:p});nz(0,{ty:'highpass',f:3200,d:.03,v:.3,pan:p});thump(0,180,90,.08,.3,{pan:p});break;      // bloqueo: metal
      case 'parry':metal(0,R(640,690),.7,.15,{pan:p});nz(0,{ty:'highpass',f:3800,d:.025,v:.35,pan:p});swish(.06,1800,600,.16,.22,-p);break; // parada: metal más agudo y el contraataque sale
      case 'select':nz(0,{f:2900,q:7,d:.028,v:.5});nz(.034,{f:4100,q:9,d:.03,v:.35});thump(0,240,140,.05,.12);break;                          // «clac» al elegir jugada
      case 'read':taiko(0,.85);nz(0,{f:1700,q:.7,d:.2,v:.3,wet:.3});metal(.02,R(880,940),.9,.06);break;                                       // ¡Leído!
      case 'charge':nz(0,{f:260,f2:2800,fd:.62,q:2.6,a:.3,d:.36,v:.3});[-14,13].forEach(det=>os(0,{ty:'sawtooth',f:98,f2:196,fd:.6,a:.22,d:.42,v:.07,det,lp:300,lp2:2200,lfd:.6}));break;
      case 'beam':nz(0,{f:1300,q:.6,a:.02,d:.5,v:.3,wet:.3});[0,7].forEach(st=>os(0,{ty:'sawtooth',f:82*Math.pow(2,st/12),a:.02,d:.48,v:.08,det:R(-10,10),lp:900,lp2:3600,lfd:.08,wet:.25}));thump(0,70,40,.5,.45);break;
      case 'hum':os(0,{ty:'sawtooth',f:R(66,78),a:.04,d:.3,v:.09,lp:320});nz(0,{ty:'lowpass',f:420,a:.05,d:.3,v:.1});break;
      case 'clash':case 'boom':nz(0,{ty:'lowpass',f:2400,f2:110,fd:.9,d:.95,v:.72,wet:.45});thump(0,72,26,.75,.75);nz(.02,{ty:'highpass',f:3000,d:.3,v:.16});break;
      case 'awake':swish(0,240,3200,.55,.3);[523.3,659.3,784,1046.5].forEach((f,i)=>os(.18+i*.03,{ty:'triangle',f,a:.12,d:1,v:.05,wet:.55}));taiko(.5,.7);crash(.5,.16);break;
      case 'ko':thump(0,118,28,.7,.85,{wet:.4});nz(0,{ty:'lowpass',f:3200,f2:90,fd:1,d:1.05,v:.6,wet:.6});[64,154,250].forEach((f,i)=>os(.02,{f,a:.01,d:1.8-i*.4,v:.12/(i+1),wet:.6}));break;
      case 'time':nz(0,{f:4200,f2:260,fd:.9,q:1.2,a:.5,d:.4,v:.26,wet:.5});os(0,{f:1400,f2:90,fd:1,a:.01,d:1,v:.07,wet:.5});nz(.95,{ty:'highpass',f:5000,d:.02,v:.4});break; // el mundo se para… y «tic»
      case 'domain':[55,82.4].forEach(f=>os(0,{ty:'sawtooth',f,a:.3,d:1.3,v:.07,lp:240,lp2:900,lfd:1,wet:.4}));metal(.25,330,1.6,.07,{wet:.6});break;
      case 'ult':case 'sig':taiko(0,.8);nz(0,{f:1500,q:.8,d:.25,v:.3,wet:.3});nz(.05,{ty:'highpass',f:2800,f2:7000,fd:.35,a:.25,d:.15,v:.12});metal(.3,R(1180,1240),.9,.05,{wet:.55});break; // habilidad única
      case 'write':for(let i=0;i<12;i++)nz(i*.075+R(0,.03),{f:R(2800,5200),q:5,d:R(.02,.05),v:.18});break;                                 // la pluma rasca el papel
      case 'heart':[0,.45].forEach(t=>{thump(t,70,42,.13,.5);thump(t+.17,62,40,.12,.35)});os(.95,{f:980,a:.005,d:.85,v:.05});break;
      case 'slot':for(let i=0;i<10;i++)nz(i*.08,{f:2600,q:6,d:.016,v:.3});metal(.85,1568,.9,.06,{wet:.5});metal(.97,2093,1,.05,{wet:.5});break;
      case 'quake':nz(0,{ty:'lowpass',f:140,a:.08,d:1.2,v:.85});thump(0,46,30,1,.6);nz(.1,{f:900,q:.6,d:.5,v:.08});break;
      case 'slash':nz(0,{ty:'highpass',f:6500,f2:1600,fd:.1,d:.1,v:.32});metal(.01,R(2100,2300),.35,.05,{wet:.3});break;
      case 'haki':thump(0,52,36,.8,.65,{a:.04});for(let i=0;i<7;i++)nz(.04+i*.06+R(0,.03),{f:R(1400,4200),q:3,d:.02,v:.2});break;
      case 'chain':for(let i=0;i<4;i++)metal(i*.065,R(1700,2500),.22,.05,{wet:.25});break;
      case 'nuke':nz(0,{ty:'lowpass',f:3000,f2:60,fd:1.4,d:1.5,v:.85,wet:.6});thump(0,60,22,1.3,.85);crash(.05,.2,1.6);break;
      case 'curtain':swish(0,500,2200,.42,.32,-.7);swish(.05,500,2200,.42,.32,.7);taiko(.55,.85);thump(.55,60,30,.6,.4);crash(.62,.14,1.3);break; // la cortinilla se cierra
      case 'rock':for(let i=0;i<6;i++)nz(i*.055+R(0,.03),{ty:'lowpass',f:R(900,1700),d:R(.05,.12),v:.22,pan:p});thump(0,80,40,.3,.4,{pan:p});break; // rocas que se rompen
      case 'start':case 'vs':swish(0,700,2600,.22,.3,-.6);swish(.07,700,2600,.22,.3,.6);taiko(.26,.9);crash(.26,.18,1.1);break;                          // presentación del duelo
      case 'land':thump(0,92,36,.34,.7,{pan:p});nz(0,{ty:'lowpass',f:700,f2:80,d:.45,v:.4,pan:p,wet:.2});nz(.03,{f:2400,q:.7,d:.18,v:.1,pan:p});break; // un luchador cae a la arena
      case 'win':[0,.14,.24].forEach((t,i)=>taiko(t,.45+i*.1));taiko(.38,.95);crash(.38,.22,1.6);brass(.38,[220,277.2,329.6,440],.8,.03);brass(.92,[293.7,370,440,587.3],1.5,.034);break; // victoria
      case 'draw':taiko(0,.7);metal(.05,98,2.2,.09,{wet:.6});brass(.1,[196,233.1,293.7],1.4,.026);break;
      case 'whistle':[0,.13,.26].forEach(t=>whistle(t,.09));whistle(.4,.5);break;                                                            // fútbol
      case 'taiko':taiko(0,.8,p);break;case 'flip':nz(0,{f:3000,q:2,d:.05,v:.35,pan:p});break;
      case 'kick':thump(0,130,55,.1,.5);nz(0,{f:900,q:.8,d:.04,v:.22});break;
      case 'save':nz(0,{f:1100,q:.7,d:.09,v:.45});thump(0,160,80,.08,.3);break;
      case 'post':metal(0,R(600,640),.9,.12,{wet:.35});thump(0,140,70,.08,.35);break;
      case 'goal':nz(0,{f:900,q:.45,a:.35,d:2.2,v:.38,wet:.4});nz(.1,{f:2300,q:.6,a:.4,d:1.8,v:.18,wet:.4});brass(.15,[261.6,329.6,392],1.2,.03);break}})}};
})();
function toggleSnd(){SND.toggle();if(SND.on&&SND.vol<.05)SND.setVol(.7);if(window.UI)UI.paintSnd()} // el icono y el deslizador los pinta ui.js
// toque suave en cualquier botón (menú, ventanas, dock, orden de combate…). Los que ya tienen su sonido no lo repiten: Pujar, Saltar y las jugadas del combate.
document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,[role="button"]');if(b&&!b.disabled&&!b.matches('.pp-bid,.pp-go,.pp-skip,.cm-b'))SND.tap()},true);
const tickSnd=()=>{if(left<=3&&left>0){SND.tick();if(AW.on)SND.heart()}}; // en plena guerra de pujas, además, un latido
function popBid(e,prev){ // efecto visual de la última puja: número que salta, destello del color de quien puja y "+$N" flotando
  const b=$('bid');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');
  const L=$('lot');L.classList.remove('flash');void L.offsetWidth;L.classList.add('flash');
  const pr=document.querySelector('.pr'),d=e.amount-(prev||0);
  if(pr&&d>0){const f=document.createElement('span');f.className='fl';f.textContent='+'+money(d);pr.appendChild(f);setTimeout(()=>f.remove(),950)}
}
function lotText(){$('fr').textContent=cur.kind==='ufc'||cur.kind==='futbol'?u('div_'+cur.cls):an(cur.a);
  if(cur.mys){$('nm').innerHTML=`<span class="v2-qn">${v2T('mysQ')}</span>${mysBand(cur)}`;return} // lote misterioso: ni nombre ni habilidad, solo su banda de poder
  if(cur.kind==='futbol'){$('nm').innerHTML=dnh(cur)+`<small>${cur.e} ${roleT(cur.role)} · ${cur.club}${cur.leg?` ${cur.yr} · <em class="lg">${u('legend')}</em>`:''}</small>`;return}
  $('nm').innerHTML=dnh(cur)+(cur.kind==='anime'&&cur.tr?`<small class="trl">${UNQ.has(cur.tr)?'★':'✦'} <b>${trT(cur.tr,0)}</b> · ${trT(cur.tr,1)}</small>`:'')+(cur.kind==='ufc'?`<small>${cur.e} ${cur.nick?'“'+cur.nick+'” · ':''}${u('sty_'+cur.sty)}</small>`:'')}
function menuInfo(){if($('ch-foot'))$('ch-foot').textContent=u('nPlayers',FUTP.length)+' · '+BidEngine.FORMS.length+(lang==='es'?' formaciones':' formations');$('ch-anime').textContent=u('nChars',POOLS.anime.length);$('ch-ufc').textContent=u('nFighters',UFC.length)+' · '+u('nDivs',UFC_DIVS.length)}
function applyLang(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
  document.querySelectorAll('[data-ph]').forEach(e=>e.placeholder=t(e.dataset.ph));
  document.querySelectorAll('.lang button').forEach(b=>b.classList.toggle('on',b.dataset.l===lang));
  $('mq').textContent=t('marquee').repeat(8);menuInfo();
}
function setLang(l){
  lang=l;try{localStorage.setItem('bvlang',l)}catch(e){}
  applyLang();
  if(P&&cur){document.querySelectorAll('.pp-id h2').forEach((h,i)=>h.textContent=t('player',i+1));document.querySelectorAll('.pp-tag').forEach((e,i)=>{const r=roleOf(i);e.textContent=r?ppT(r==='me'?'you':'rival'):t('player',i+1)});lotText();hint();render()}
  if($('scale').classList.contains('open'))openScale();
}
applyLang();
/* ---------- PANELES DE LA SUBASTA ----------
   Contra la CPU u online, TU panel (.pp.me) es el grande y el único con botones: Pujar (+1, enseña la cantidad que pujarías; se puede
   pulsar seguido, también con Espacio, aunque ya vayas ganando), cantidad exacta y Saltar (con su icono). El del rival (.pp.rv) es una ficha compacta sin botones: su dinero,
   qué está haciendo, los saltos que le quedan y su equipo (antes se veían su casilla y su +1 en gris y liaban). Sus controles siguen en
   la página, ocultos y desactivados, para que el resto del código no cambie. En una partida local los dos paneles son iguales. */
const ctlOf=p=>net?p===net.me:CPU?p===0:true,                         // ¿se puja desde este panel?
  roleOf=p=>net||CPU?(ctlOf(p)?'me':'rv'):'';
/* TÚ, SIEMPRE A LA IZQUIERDA Y EN AZUL; el rival, a la derecha y en rojo. Contra la CPU ya eres el jugador 1. Online, si eres el 2,
   body.me2 cambia los colores (ui.css) y sideOf(p) da el LADO de la pantalla de cada jugador (0 izquierda, 1 derecha): la subasta, el
   orden de combate, la cortinilla y la pelea se pintan con los lados cambiados, sin tocar quién es quién. */
const flipV=()=>!!(net&&net.me===1),sideOf=p=>flipV()?1-p:p;
// icono de Saltar (⏭: pasar al siguiente), con el mismo trazo que los iconos de ui.js
const SKIP_ICO='<svg class="pp-ski" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 6.5v11L14 12z" fill="currentColor"/><path d="M18.5 6.5v11"/></svg>';
const PP_T={en:{you:'You',rival:'Rival',budget:'Budget',take:'Take it',free:'Free',winning:'Winning',rand:'Random',exact:'Exact amount',key:'Space',skips:'Skips',
  stLead:'You’re winning',stOut:'Outbid · {0}',stFree:'Free lot for you',stPass:'You passed',stDone:'Your team is complete',stBroke:'No money left',
  rLead:'Winning · {0}',rPass:'Passed',rDone:'Out of this lot',rThink:'Thinking…',rFree:'Free lot for them'},
 es:{you:'Tú',rival:'Rival',budget:'Dinero',take:'Coger',free:'Gratis',winning:'Vas ganando',rand:'Al azar',exact:'Cantidad exacta',key:'Espacio',skips:'Saltos',
  stLead:'Vas ganando',stOut:'Te superan · {0}',stFree:'Lote gratis para ti',stPass:'Has pasado',stDone:'Equipo completo',stBroke:'Sin dinero',
  rLead:'Va ganando · {0}',rPass:'Ha pasado',rDone:'Fuera de este lote',rThink:'Pensando…',rFree:'Lote gratis para él'}};
const ppT=(k,...a)=>String((PP_T[lang]||PP_T.en)[k]??PP_T.en[k]??k).replace(/\{(\d+)\}/g,(m,i)=>a[i]??m);
function panel(p){const n=p+1,r=roleOf(p),mo=cat==='futbol';
  return `<section class="pp${r?' '+r:''}" style="--c:var(--p${n});--on:var(--on${n})">
<header class="pp-hd">${padAv(p)||`<div class="pad">${n}</div>`}<div class="pp-id"><small class="pp-tag">${r?ppT(r==='me'?'you':'rival'):t('player',n)}</small><h2>${t('player',n)}</h2>${mo?`<small class="fpb" id="fb${p}"></small>`:''}</div><div class="pp-m"><small>${ppT('budget')}</small><b id="m${p}"></b></div></header>
<p class="pp-st" id="st${p}" aria-live="polite"></p>
<div class="pp-ctl"${r==='rv'?' hidden':''}>
<div class="pp-row"><button type="button" class="pp-bid" id="u${p}" onmousedown="event.preventDefault()" onclick="plus(${p})"><span id="ul${p}"></span><b id="ua${p}"></b>${r==='me'?`<kbd>${ppT('key')}</kbd>`:''}</button></div>
<div class="pp-cus"><label class="pp-inp"><span>${mo?'€':'$'}</span><input id="i${p}" type="number" min="1" step="1" inputmode="numeric" placeholder="${ppT('exact')}" aria-label="${ppT('exact')}" onkeydown="if(event.key==='Enter')place(${p})"></label><button type="button" class="pp-go" id="g${p}" onmousedown="event.preventDefault()" onclick="place(${p})">${t('bidBtn')}</button></div>
<button type="button" class="pp-skip" id="k${p}" onmousedown="event.preventDefault()" onclick="skip(${p})">${SKIP_ICO}<span class="sl" id="kl${p}">${t('skipLbl')}</span><span class="pp-pips" id="kp${p}"></span></button>
</div>
<div class="pp-msg" id="e${p}" aria-live="polite"></div>
<div class="pp-team" id="s${p}"></div></section>`}
/* 3D (three.js + f3d/): pesa bastante y solo hace falta en el combate de anime o en el partido. Ya no se descarga al abrir la web:
   se pide cuando la página ya está cargada y en reposo, o en cuanto empieza una partida (la subasta da tiempo de sobra a que llegue).
   Si aún no ha llegado cuando empieza el combate, se juega en 2D como siempre. */
const load3d=(()=>{const on={};return k=>{try{if(on[k]||!document.head)return;on[k]=1;const s=document.createElement('script');s.type='module';s.src=k==='foot'?'f3d/foot.js':'f3d/main.js';document.head.appendChild(s)}catch(e){}}})();
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('load',()=>setTimeout(()=>load3d('main'),2500));
function start(c,keepCpu){
  if(c!=='ufc')load3d(c==='futbol'?'foot':'main');
  if(!keepCpu)CPU=null;CMD=null;closeLineup();gameBg(c);bt++;clearInterval(tick);tick=0;$('wipe').className='wipe';document.querySelector('.board').style.display='';document.body.classList.remove('fs3d');document.body.classList.add('auc');
  $('end').className='end';$('end').innerHTML='';
  net=null;cat=c;document.body.classList.remove('me2');SND.pre();$('game').classList.toggle('ufc',c==='ufc');$('game').classList.toggle('fut',c==='futbol');
  G=BidEngine.create({cat:c,pool:POOLS[c],divs:c==='futbol'?FDIVS:UFC_DIVS});mirror();wantImg(G.deck);
  $('P1').innerHTML=panel(0);$('P2').innerHTML=panel(1);
  $('menu').style.display='none';$('game').style.display='block';$('end').style.display='none';
  if(c==='futbol'){ // fútbol: antes del primer lote cada uno elige su formación (contra la CPU, solo tú)
    const tk=bt;render();$('info').textContent=fpT('sub');
    pickForm({me:null,cpu:!!CPU}).then(ks=>{if(tk!==bt)return;ks.forEach((k,p)=>BidEngine.setForm(G,p,k));render();apply(BidEngine.next(G))});return}
  apply(BidEngine.next(G));
}
// Jugar solo contra la CPU (cpu.js): el jugador es el 1; la CPU, el 2. lvl 1 fácil · 2 normal · 3 difícil
function startCpu(c,lvl){
  let me='';try{me=localStorage.getItem('bvuser')||localStorage.getItem('bvname')||''}catch(e){}
  const L={es:['Fácil','Normal','Difícil'],en:['Easy','Normal','Hard']},lv=Math.max(1,Math.min(3,lvl||2)),pool=POOLS.anime.filter(x=>x.pw<900);
  CPU={lvl:lv,names:[me||(lang==='es'?'Tú':'You'),'CPU · '+(L[lang]||L.en)[lv-1]],avs:[window.bvAv?bvAv():null,pool[Math.floor(Math.random()*pool.length)].n]};
  start(c,true);
}
/* ---------- ONLINE: el servidor manda; aquí solo se prepara la pantalla y se pinta lo que llega ---------- */
function startOnline(cat_,names,me,send,avs){
  if(cat_!=='ufc')load3d(cat_==='futbol'?'foot':'main');
  CPU=null;BT=null;CMD=null;closeLineup();gameBg(cat_);bt++;clearInterval(tick);tick=0;$('wipe').className='wipe';document.querySelector('.board').style.display='';document.body.classList.remove('fs3d');document.body.classList.add('auc');
  $('end').className='end';$('end').innerHTML='';$('end').style.display='none';
  askReset();cat=cat_;net={names,me,send,avs:avs||[]};document.body.classList.toggle('me2',me===1);SND.pre();if(cat==='anime')prePoolAll('anime'); /* online el siguiente lote es secreto: se bajan todas sus fotos en reposo */$('game').classList.toggle('ufc',cat==='ufc');$('game').classList.toggle('fut',cat==='futbol');
  G={cat,divs:cat==='futbol'?FDIVS:[],P:[{m:0,c:[]},{m:0,c:[]}],dv:'',phase:'idle',cur:null,bid:0,leader:-1,left:SECS,free:-1,fp:false,passed:[false,false],skips:[2,2],locked:true};netForms(G,null);mirror();
  wantImg(POOLS[cat]);
  $('P1').innerHTML=panel(0);$('P2').innerHTML=panel(1);
  $('menu').style.display='none';$('game').style.display='block';
}
function netForms(g,f){if(g.cat!=='futbol')return;g.form=[0,1].map(p=>BidEngine.form(f&&f[p]).k);g.needs=g.form.map(BidEngine.formNeeds)} // online: formaciones que manda el servidor
function mismatch(){const b=$('netbar');if(!b)return;b.style.display='block';b.textContent=lang==='en'?'The server runs a different game version than this page. Restart the server with the updated files and reload with Ctrl+F5.':'El servidor tiene una versión distinta del juego que esta página. Reinicia el servidor con los archivos actualizados y recarga con Ctrl+F5.'}
const unk=l=>{const m=l.some(n=>n&&!byN.has(n));if(m)mismatch();return m}; // nombres que el servidor manda y esta página no conoce = versiones mezcladas
/* Nombres de personaje dentro de un guion o de unos eventos de combate: los campos n / a / b con texto. Se salta 'can' (lo que puede
   elegir cada uno en el combate táctico): su 'a' es la habilidad ★ lista ('domain', 'hakai'…), no un nombre. Antes se tomaba por
   un personaje desconocido y salía el aviso de «versión distinta» a mitad de combate online. */
const evNames=x=>{const ns=[];JSON.stringify(x,(k,v)=>{if(k==='can')return;if((k==='n'||k==='a'||k==='b')&&typeof v==='string')ns.push(v);return v});return ns};
function netState(s,ev){if(unk([s.cur,...s.P.flatMap(p=>p.c.map(c=>c.n))]))return; // estado completo del servidor + eventos que lo han provocado
  G={cat:s.cat,divs:s.cat==='futbol'?FDIVS:[],dv:s.dv,phase:s.phase,cur:s.cur?byN.get(s.cur):null,sp:s.sp||'',hint:s.hint||null,bid:s.bid,leader:s.leader,left:s.left,free:s.free,fp:!!s.fp,passed:s.passed,skips:s.skips,locked:s.locked,
     P:s.P.map(p=>({m:p.m,c:p.c.map(c=>({...byN.get(c.n),paid:c.paid,free:c.free,gold:!!c.gold,mys:!!c.mys}))}))};
  netForms(G,s.form);if(s.phase!=='idle')closeForm(); // la subasta ya ha empezado: fuera la pantalla de formación
  mirror();
  for(const e of ev)onEv(e);
}
function netFight(f){closeLineup();if(unk(evNames(f.script)))return;const tk=++bt,me=net&&net.me;(f.kind==='ufc'?night:f.kind==='futbol'?match:run)(tk,f.script).then(()=>{if(tk===bt&&f.pts&&window.bvPts)bvPts(f.pts,me)}).catch(er=>{if(er!==0)throw er})}
function toMenu(){CPU=null;BT=null;CMD=null;closeLineup();if(net){net.send({t:'leave'});net=null;if(window.olReset)olReset()}$('gbg').style.display='none';document.body.classList.remove('night','ingame','fs3d','me2','auc');bt++;clearInterval(tick);tick=0;$('wipe').className='wipe';$('game').style.display='none';$('menu').style.display='block'}
const out=p=>BidEngine.out(G,p);
function hint(){$('info').textContent=free<0?t((net||CPU)&&typeof matchMedia==='function'&&matchMedia('(max-width:860px)').matches?'hintBaseM':'hintBase'):fp?t('hintPass',2-free,free+1):gives(free)?t('hintGift',2-free,free+1):t('hintFree',2-free,free+1,skips[free])}
const gives=p=>BidEngine.gives(G,p); // pasar ahora le regala el lote al rival sin gastar saltos
/* ---------- PUENTE CON EL MOTOR: cada acción devuelve {ev, wait}; aquí se pintan los eventos y se programan las esperas ---------- */
function mirror(){cur=mysLive()?mysCard(G.cur?BidEngine.hintOf(G.cur):G.hint):G.cur;bid=G.bid;leader=G.leader;left=G.left;locked=G.locked;free=G.free;fp=!!G.fp;P=G.P;skips=G.skips;passed=G.passed}
function apply(res){
  mirror();const tk=bt;
  for(const e of res.ev)onEv(e);
  if(G.phase==='bidding'){if(!tick)tick=setInterval(()=>apply(BidEngine.tick(G)),1000)}else{clearInterval(tick);tick=0}
  if(res.wait){const w=res.wait;setTimeout(()=>{if(tk===bt)apply(w.act==='close'?BidEngine.close(G,false):BidEngine.next(G))},w.ms)}
  if(CPU&&window.cpuThink)cpuThink();
}
function onEv(e){switch(e.t){
  case 'lot':
    askReset();if(!cur.mys)wantImg([cur],true); // el misterioso no tiene foto que buscar: es una carta tapada
    preDeck(); // local y contra la CPU: las fotos de los 3 lotes siguientes, ya descargadas (salen al instante)
    $('pic').innerHTML=(cur.mys?mysPic(cur):cur.img?lotImg(cur):`<div class="e">${cur.e}</div>`)+v2Rib()+(cur.kind==='futbol'?`<div class="fovr${cur.leg?' leg':''}"><b>${cur.ovr}</b><span>${roleT(cur.role)}</span>${fstHtml(cur)}</div>`:'')+'<div class="stamp" id="stamp"><span id="st"></span></div>';
    $('pic').style.setProperty('--h',cur.h);
    $('lot').classList.toggle('ufc',cur.kind==='ufc'||cur.kind==='futbol');
    lastBid=0;lotText();hint();render();timer();v2Lot();break;
  case 'forced':render();break;
  case 'tick':timer();tickSnd();break;
  case 'bid':{
    const was=AW.shown;timer();$('i'+e.p).value='';SND.bid(e.p,e.amount);gavel(e.p); // was: los segundos que quedaban antes de la puja («¡Al límite!»)
    if(!e.closing){const prev=lastBid;render();popBid(e,prev)}
    lastBid=e.amount;v2Bid(e,was);break}
  case 'err':err(e.p,t(e.code,e.arg));break;
  case 'pass':SND.skip(e.p);timer();render();hint();break; // Saltar (tú o el rival)
  case 'sold':{
    if(e.sp==='mys')v2Reveal(); // lote misterioso: la carta se da la vuelta antes del sello
    SND.sold();render();gavel(e.p,true);const w=e.p,m=$('m'+w),sd=$('P'+(w+1)).firstElementChild;
    stamp(e.rand?t('stampRand',w+1,dnh(cur),e.broke):t('stampSold',w+1,dnh(cur),e.free?t('free'):t('forPrice',e.price)),'win w'+(w+1),sideOf(w));
    if(e.rand)$('bid').textContent=t('random');
    m.classList.add('pop');sd.classList.add('won');
    {const sl=$('s'+w).children[cat==='ufc'?UFC_DIVS.findIndex(d=>d.k===cur.cls):cat==='futbol'?futSlot(w,cur):P[w].c.length-1];if(sl&&!flyTo(sl,cur,900))sl.classList.add('new')}
    preArt(cur,false,cat==='anime'); // ya es de un equipo: su dibujo de cuerpo entero, descargado y listo para el combate
    $('info').textContent=e.rand?t('randInfo',w+1,dn(cur),e.broke):e.gift?t('giftInfo',w+1,dn(cur)):e.free?t('infoFree',w+1,dn(cur),skips[w]<=0):e.maxed?t('maxedInfo',w,dn(cur),e.price,P[w].m):t('infoSold',w+1,dn(cur),e.price,P[w].m);
    if(e.cb){v2Refund(w,e.cb);$('info').textContent+=' · '+v2T('goldCb')+' +'+money(e.cb)} // lote dorado: le devuelven la mitad
    setTimeout(()=>{m.classList.remove('pop');sd.classList.remove('won')},1600);break}
  case 'discard':if(e.sp==='mys')v2Reveal();SND.skip();stamp(t('discard'));$('info').textContent=e.sp==='mys'?v2T('noOne',dn(cur)):'';render();break; // también vienen de pulsar Saltar
  case 'noBids':if(e.sp==='mys')v2Reveal();SND.skip();stamp(t('noBidsStamp'));$('info').textContent=e.sp==='mys'?v2T('noOne',dn(cur)):'';render();break;
  case 'deal':
    stamp(t(e.broke?'brokeStamp':'afkStamp'),'win w0');
    $('info').textContent=t((e.broke?'brokeInfo':'afkInfo')+(cat==='ufc'?'U':''));
    render();break;
  case 'finish':
    clearInterval(tick);tick=0;render();$('info').textContent=t('auctionOver');
    if(net)break; // online: el servidor manda 'order' (anime) y luego 'fight'
    {const tk=++bt,go=()=>(cat==='ufc'?night:cat==='futbol'?match:run)(tk).catch(er=>{if(er!==0)throw er});
     if(cat==='anime'&&P.some(p=>p.c.length>1))lineup(CPU?{me:0,cpu:window.cpuOrder?cpuOrder():P[1].c.map((_,i)=>i)}:{me:null}).then(o=>{if(tk!==bt)return;o.forEach((x,p)=>BidEngine.order(G,p,x));go()});else go()}break;
}}
/* ---------- FOTO DEL LOTE: siempre entera (nunca recortada, ni la cabeza ni los pies), sobre una copia desenfocada de sí misma que
   rellena el recuadro, como el «modo ambiente» de YouTube. Antes se recortaba si la forma de la foto se parecía a la del recuadro ---------- */
const lotImg=c=>`<img class="bk" src="${c.img}" alt="" aria-hidden="true"><img class="fg" src="${c.img}" alt="${c.n}">`;
/* ---------- LOGO = volver al inicio (como «← Menú»; en una partida online pide confirmación porque se abandona) ---------- */
function goHome(ev){
  if(ev&&(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.button===1))return true; // abrir en otra pestaña: que lo haga el navegador
  if(ev)ev.preventDefault();
  document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));
  if(document.body.classList.contains('inlobby')&&window.olCancel)olCancel();
  else if(document.body.classList.contains('ingame')&&window.leaveGame)leaveGame(); // en partida pregunta antes (ui.js), como el botón Salir
  else toMenu();
  scrollTo(0,0);return false;
}
function timer(){$('bar').style.width=Math.max(left,0)/SECS*100+'%';$('barw').classList.toggle('low',left<=3);$('tm').textContent='0:'+pad2(Math.max(left,0));v2Cd();AW.shown=left}
function futSlot(p,c){return Math.max(0,BidEngine.futLine(P[p].c,(G.form||[])[p]).findIndex(o=>o.c&&o.c.n===c.n))} // el hueco de la formación donde ha encajado
const POS_S={es:{GK:'POR',DEF:'DEF',MID:'MED',FWD:'DEL'},en:{GK:'GK',DEF:'DEF',MID:'MID',FWD:'FWD'}};
/* equipo de cada panel: cartas con la foto llenando la carta (ui.css · .pp-sa img), lo que pagó en una esquina y debajo su
   nombre (fútbol: posición y media · UFC: división · anime: su serie). Los huecos libres dicen qué falta. */
const pips=n=>[0,1].map(i=>`<i class="${i<n?'on':''}"></i>`).join('');
const tCard=(c,meta,k='')=>`<div class="pp-s full${k}${c.gold?' v2g':''}${c.mys?' v2m':''}" style="--h:${c.h}"><i class="pp-sa">${imgOf(c.n)?`<img src="${imgOf(c.n)}" alt="${c.n}" decoding="async">`:`<span class="e">${c.e}</span>`}<em>${c.paid?money(c.paid):c.free?t('free'):ppT('rand')}</em>${c.gold?'<u class="v2-tb" aria-hidden="true">金</u>':c.mys?'<u class="v2-tb" aria-hidden="true">?</u>':''}</i><b>${dnh(c)}</b><small>${meta}</small></div>`;
const tHole=(lbl,k='',inner='')=>`<div class="pp-s${k}"><i class="pp-sa">${inner}</i><small>${lbl}</small></div>`;
function teamHtml(p){
  if(cat==='futbol'){const fb=$('fb'+p);if(fb)fb.textContent=(G.form||[])[p]||''; // fútbol: los 11 huecos de su formación, cada carta donde mejor encaja (igual que en el partido)
    return BidEngine.futLine(P[p].c,(G.form||[])[p]).map(({s,c})=>c?tCard(c,`${posT(s.pos)}${POS_ROLE[s.pos]&&POS_ROLE[s.pos]!==c.role?` (${roleT(c.role)})`:''} · ${c.ovr}`,' g-'+s.cls):tHole(posT(s.pos),' g-'+s.cls)).join('')}
  if(cat==='ufc')return UFC_DIVS.map(d=>{const c=P[p].c.find(x=>x.cls===d.k),dv=u('div_'+d.k).split(' · ')[0];return c?tCard(c,dv):tHole(dv)}).join('');
  return Array.from({length:MAXC},(_,i)=>{const c=P[p].c[i];return c?tCard(c,an(c.a)):tHole('','',`<span class="pp-n">${i+1}</span>`)}).join('');
}
// qué está pasando, en una línea: en tu panel (vas ganando, te superan, lote gratis…) y en la ficha del rival (con los saltos que le quedan)
function ppStatus(p,r){const ld=leader===p,o=out(p);
  if(r==='rv'){const s=ld?ppT('rLead',money(bid)):free===p&&!locked?ppT('rFree'):passed[p]?ppT(o?'rDone':'rPass'):CPU&&!locked?ppT('rThink'):'';
    return (s?`<span class="pp-sx">${s}</span>`:'')+`<span class="pp-sk" title="${ppT('skips')}"><small>${ppT('skips')}</small><span class="pp-pips">${pips(skips[p])}</span></span>`}
  const s=free===p&&!locked?ppT('stFree'):ld?ppT('stLead'):leader>=0&&!locked&&!passed[p]?ppT('stOut',money(bid)):passed[p]&&!(leader>=0)?ppT(o?(P[p].m<1?'stBroke':'stDone'):'stPass'):'';
  return s?`<span class="pp-sx">${s}</span>`:''}
function render(){
  v2Cd(); // la cuenta atrás se va en cuanto el lote se cierra
  $('bid').textContent=leader<0?'—':bid?money(bid):t('free');
  $('who').textContent=leader<0?t(free>=0?'freeLot':'noBids'):t('player',leader+1);
  $('who').className='who'+(leader>=0?' w'+(leader+1):'');
  $('lot').classList.toggle('lead1',leader===0);$('lot').classList.toggle('lead2',leader===1);
  for(let p=0;p<2;p++){
    const sd=$('P'+(p+1)).firstElementChild,r=roleOf(p),ctl=ctlOf(p),tk=free===p,ld=leader===p,shut=locked||passed[p],nb=nextBid(p);
    $('m'+p).textContent=money(P[p].m);
    const s=$('s'+p),h=teamHtml(p);if(s._h!==h){s.innerHTML=h;s._h=h} // solo si ha cambiado: las fotos no parpadean en cada puja
    // Lote gratis para él (el rival ya está lleno, sin dinero o ha pasado): el botón grande dice «Coger · Gratis» y es el único que se ve.
    sd.classList.toggle('take',tk);sd.classList.toggle('lead',ld);sd.classList.toggle('beat',leader>=0&&!ld&&!shut&&nb<=P[p].m);
    // Pujar: enseña la cantidad que pujarías (la última +1). Sigue activo aunque vayas ganando: se puede pujar seguido (Espacio una y otra vez).
    $('u'+p).disabled=!ctl||shut||(!tk&&nb>P[p].m);
    $('ul'+p).textContent=tk?ppT('take'):t('bidBtn');$('ua'+p).textContent=tk?ppT('free'):money(nb);
    $('g'+p).disabled=$('i'+p).disabled=!ctl||shut||tk;
    $('k'+p).disabled=!ctl||locked||ld||!(leader>=0)&&(passed[p]||skipLocked(p));
    $('kl'+p).textContent=leader>=0&&!ld?t('concede',leader+1):passed[p]?t(out(p)?'autoPass':'passed'):skipLocked(p)?t('noSkips'):t(free!==p?'skipLbl':fp?'passBoth':gives(p)?'passGift':'passFree');
    $('kp'+p).innerHTML=pips(skips[p]);
    $('k'+p).classList.toggle('conc',leader>=0&&!ld&&!locked);
    $('st'+p).innerHTML=ppStatus(p,r);
  }
}
function err(p,t){if(net&&p===net.me)askReset();$('e'+p).textContent=t;setTimeout(()=>{if($('e'+p).textContent===t)$('e'+p).textContent=''},2500)}
function place(p){if(net){if(p===net.me)net.send({t:'bid',amount:$('i'+p).value});return}apply(BidEngine.place(G,p,$('i'+p).value))}
/* PUJAR SEGUIDO (online): cada pulsación sube +1 sobre la última puja que TÚ has mandado, aunque el servidor aún no la haya confirmado.
   Antes se calculaba sobre la última confirmada y dos pulsaciones rápidas mandaban la misma cantidad (la segunda daba error).
   Se manda como mucho una puja cada ASK_MS: el servidor corta la conexión a quien manda más de 10 mensajes por segundo; si pulsas más
   rápido, las pulsaciones se juntan en una sola puja con la suma (3 pulsaciones = +3). En local la puja se aplica al momento. */
const ASK_MS=130;let ask=0,askSent=0,askAt=0,askTm=0;
function askReset(){ask=askSent=0;clearTimeout(askTm);askTm=0}
const nextBid=p=>Math.max(bid,net&&p===net.me?ask:0)+1; // lo que pujarías ahora con Pujar
function sendAsk(){askTm=0;if(!net||ask<=Math.max(bid,askSent))return;const w=askAt+ASK_MS-Date.now();if(w>0){askTm=setTimeout(sendAsk,w);return}
  askSent=ask;askAt=Date.now();net.send({t:'bid',amount:ask})}
function plus(p){if(free===p)return place(p); // puja la última +1 ($1 o 1M)
  if(net){if(p!==net.me)return;const v=nextBid(p);if(v>P[p].m)return;ask=v;if(!askTm)sendAsk();render();return}
  apply(BidEngine.place(G,p,bid+1))}
// Espacio = Pujar desde tu panel (la puja más rápida en el ordenador). No actúa si estás escribiendo o con el foco en otro botón.
document.addEventListener('keydown',e=>{if(e.key!==' '||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!(net||CPU)||!G||G.phase!=='bidding')return;
  const tg=e.target;if(tg&&(tg.isContentEditable||/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(tg.tagName)))return;
  if(document.querySelector('.modal.open,dialog[open]')||document.querySelector('.board').style.display==='none')return;
  const b=$('u'+(net?net.me:0));if(!b||b.disabled)return;e.preventDefault();b.classList.add('kp');setTimeout(()=>b.classList.remove('kp'),150);b.click()});
/* ADJUDICADO (alguien se queda el lote): ya no es un cartel que tapa la foto. La foto se queda a la vista; desde el lado de quien gana
   entra una banda de su color con trama de imprenta (quién, a quién se lleva y por cuánto), cae el sello rojo 落札 («adjudicado») y la
   foto vuela a su hueco del equipo. side: lado de la pantalla de quien gana (sin ganador concreto, la banda sube desde abajo).
   Los avisos sin ganador (lote descartado, sin pujas) siguen siendo el sello de siempre. */
const RMQ=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const ST_SEAL='<svg class="st-defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="stInk" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter></svg><i class="st-seal" aria-hidden="true">落札</i><i class="st-tone" aria-hidden="true"></i>';
function stamp(t,c,side){const s=$('stamp'),st=$('st');if(!s||!st)return;const win=/(^|\s)win(\s|$)/.test(c||'');
  st.className=c||'';st.innerHTML=t;s.className='stamp'+(win?' sold '+(side==null?'sc':'s'+side):'');
  if(win&&!s.querySelector('.st-seal'))s.insertAdjacentHTML('beforeend',ST_SEAL);s.style.display='grid'}
// la foto vendida vuela, encogiendo y con un pequeño arco, hasta su hueco en el equipo; el hueco hace «pop» al llegar. false = no vuela
function flyTo(slot,c,delay){const sa=slot&&(slot.querySelector('.pp-sa')||slot);if(!sa||!c||!c.img||RMQ()||!sa.animate)return false;
  setTimeout(()=>{const pic=$('pic'),tg=slot.isConnected?sa:null;if(!pic||!tg)return;const a=pic.getBoundingClientRect(),b=tg.getBoundingClientRect(),H=window.innerHeight||800;
    if(!a.width||!b.width||b.bottom<0||b.top>H){slot.classList.add('new');return} // su hueco no se ve (móvil): solo el «pop»
    const ch=Math.min(a.height*.82,a.width*1.1),cw=ch*.75,ax=a.left+(a.width-cw)/2,ay=a.top+(a.height-ch)/2; // sale como una carta (3:4, como su hueco) del centro de la foto
    const f=document.createElement('div');f.className='fly';f.style.cssText=`left:${ax}px;top:${ay}px;width:${cw}px;height:${ch}px;--h:${c.h}`;
    f.innerHTML=`<img src="${c.img}" alt="">`;document.body.appendChild(f);
    const dx=b.left+b.width/2-(ax+cw/2),dy=b.top+b.height/2-(ay+ch/2),k=Math.max(.06,b.width/cw),r=dx>0?7:-7;
    const an=f.animate([{transform:'scale(.9)',opacity:0},{transform:'scale(1)',opacity:1,offset:.16},{transform:`translate(${dx*.5}px,${dy*.5-Math.min(90,ch*.25)}px) scale(${(1+k)/2}) rotate(${r}deg)`,opacity:1,offset:.58},
      {transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(0deg)`,opacity:.85}],{duration:780,easing:'cubic-bezier(.5,0,.35,1)'});
    const done=()=>{f.remove();if(slot.isConnected){slot.classList.remove('new');void slot.offsetWidth;slot.classList.add('new')}};
    if(an)an.onfinish=an.oncancel=done;else done()},delay||0); // sin objeto Animation (navegador viejo): al momento
  return true}
const skipLocked=p=>skips[p]<=0&&!gives(p);
function skip(p){if(net){if(p===net.me)net.send({t:'skip'});return}apply(BidEngine.skip(G,p))}
function again(){if(window.admAgain&&admAgain())return;if(net){net.send({t:'rematch'});const b=document.querySelector('.res button');if(b){b.disabled=true;b.textContent=u('olAgainWait')}}else start(cat,!!CPU)}

/* ---------- SUBASTA 2.0: lotes especiales, guerra de pujas, cuenta atrás y «¡Al límite!» ----------
   Todo esto es pintura: las reglas (y el reembolso del lote dorado) las pone el motor, igual en local, contra la CPU y online.
   · LOTE DORADO (engine.js · gold): marco de pan de oro con su sello 金 y la regla en una banda; al venderse, el reembolso salta en
     monedas hasta el dinero de quien lo gana. En el equipo, la carta lleva su sello.
   · LOTE MISTERIOSO (mys): en lugar de la foto, una carta de tinta con un «?» a pincel, la serie y el nivel de poder (la banda de
     BidEngine.hintOf). Al adjudicarse o descartarse, la carta se da la vuelta y aparece quién era. Online el nombre ni siquiera llega antes.
   · GUERRA DE PUJAS: a la 3.ª vez que el lote cambia de manos cae la banda roja «¡Guerra de pujas!»; desde ahí el lote se tiñe de rojo
     (más cuanto más dura: --war), cada puja es un golpe de taiko más agudo, el tablero da un respingo y en los últimos segundos late
     un corazón debajo del tictac. Sale en las tres categorías.
   · CUENTA ATRÁS: 3, 2, 1 a pincel sobre la foto. Una puja con 2 segundos o menos en el reloj: «¡Al límite!». */
const V2_T={en:{gold:'Golden lot',goldD:'Win it and get half your bid back',goldCb:'Golden refund',mys:'Mystery lot',mysD:'nobody knows who it is until it’s sold',mysQ:'Who is it?',
  pw:'Power',band:['Weak','Mid','Strong','Elite','Broken'],war:'Bidding war!',warS:'Nobody backs down',snipe:'Buzzer beater!',was:'It was…',noOne:'Nobody took it. It was {0}.',
  fd:'Final duel',fdHud:'Final',fdCom:'Final duel! {a} against {b}: whoever falls loses it all.',kcS:'Fight decided'},
 es:{gold:'Lote dorado',goldD:'Quien lo gane recupera la mitad de lo que pague',goldCb:'Reembolso dorado',mys:'Lote misterioso',mysD:'nadie sabe quién es hasta que se adjudica',mysQ:'¿Quién será?',
  pw:'Poder',band:['Débil','Medio','Fuerte','Élite','Roto'],war:'¡Guerra de pujas!',warS:'Nadie se rinde',snipe:'¡Al límite!',was:'Era…',noOne:'Nadie se lo llevó. Era {0}.',
  fd:'Duelo final',fdHud:'Final',fdCom:'¡Duelo final! {a} contra {b}: quien caiga lo pierde todo.',kcS:'Combate decidido'}};
const v2T=(k,...a)=>{const d=V2_T[lang]||V2_T.en,v=d[k]??V2_T.en[k]??k;return typeof v==='string'?v.replace(/\{(\d+)\}/g,(m,i)=>a[i]??m):v};
const BAND_R=['< 400','400–599','600–799','800–899','900+'];
// el lote misterioso, tapado: lo que se sabe de él (serie y banda de poder) y nada más. done/loc: que nadie busque su foto
const mysCard=h=>({n:'?',a:(h&&h.a)||'',kind:'anime',h:268,e:'?',b:h&&h.b!=null?h.b:2,mys:1,done:true,loc:1});
const mysLive=()=>!!G&&G.sp==='mys'&&(G.phase==='bidding'||G.phase==='forced');
// «?» a pincel: un trazo grueso con el borde comido por la tinta (la misma turbulencia que el sello de «adjudicado») y su punto
const MYS_Q='<svg class="v2-qm" viewBox="0 0 100 150" aria-hidden="true" focusable="false"><defs><filter id="v2Ink" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></defs>'+
  '<g filter="url(#v2Ink)"><path d="M24 46C22 20 46 10 60 13C80 17 84 40 72 54C62 65 50 68 50 88V96" fill="none" stroke="currentColor" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="128" r="11" fill="currentColor"/></g></svg>';
const mysPic=c=>`<div class="v2-mys b${c.b}"><i class="v2-mys-k" aria-hidden="true">謎</i>${MYS_Q}</div>`;
const mysBand=c=>`<small class="trl v2-bandl b${c.b}">${v2T('pw')} · <b>${v2T('band')[c.b]||''}</b> · ${BAND_R[c.b]||''}</small>`; // lo único que se sabe de su fuerza
// lo que va encima de la foto: las líneas de tensión de la guerra de pujas (ocultas hasta que empieza) y, si el lote es especial,
// su banda (dorado: con el brillo de pan de oro que la cruza; misterioso: con su sello 謎)
const v2Rib=()=>'<i class="v2-warfx" aria-hidden="true"></i>'+(G&&G.sp==='gold'?`<i class="v2-foil" aria-hidden="true"></i><div class="v2-rib gold"><i class="v2-kan" aria-hidden="true">金</i><span><b>${v2T('gold')}</b><small>${v2T('goldD')}</small></span></div>`:
  G&&G.sp==='mys'&&cur&&cur.mys?`<div class="v2-rib mys"><i class="v2-kan" aria-hidden="true">謎</i><span><b>${v2T('mys')}</b><small>${v2T('mysD')}</small></span></div>`:'');
const re2=(el,c)=>{if(!el||!el.classList)return;el.classList.remove(c);void el.offsetWidth;el.classList.add(c)};
const AW={n:0,last:-1,on:0,shown:SECS}; // guerra de pujas del lote actual: cambios de mano, último en pujar, ¿en guerra?, segundos que se veían
function v2Lot(){ // sale un lote: se olvida la guerra del anterior y se presenta el nuevo (dorado y misterioso, con su sonido)
  AW.n=0;AW.last=-1;AW.on=0;const L=$('lot'),sp=(G&&G.sp)||'';
  L.classList.remove('war','gold','mys','rev');L.style.setProperty('--war','0');document.body.classList.remove('v2war');
  if(sp==='gold'||sp==='mys')L.classList.add(sp);
  re2(L,'v2in');v2Cd();
  if(sp==='gold')SND.gold();else if(sp==='mys'){SND.mys();if(G.cur&&!G.cur.img)wantImg([G.cur])} // su foto se busca igual, sin enseñarla (local; online llega al cerrarse)
}
function v2Slam(k,title,sub){ // banda que cae sobre la foto del lote (guerra de pujas, al límite) y se va sola
  const L=$('pic');if(!L||!L.insertAdjacentHTML)return;if(L.querySelectorAll)L.querySelectorAll('.v2-slam.'+k).forEach(x=>x.remove());
  L.insertAdjacentHTML('beforeend',`<div class="v2-slam ${k}" aria-hidden="true"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</div>`);
  const el=L.lastElementChild;setTimeout(()=>{if(el&&el.remove&&el.classList&&el.classList.contains('v2-slam'))el.remove()},1700)}
function v2Bid(e,was){ // una puja: ¿cambia de manos? (guerra) · ¿con el reloj casi a cero? (al límite)
  if(AW.last>=0&&e.p!==AW.last)AW.n++;AW.last=e.p;
  if(AW.n>=3&&!e.closing){const L=$('lot'),first=!AW.on,lv=Math.min(6,AW.n-2);AW.on=1;
    L.classList.add('war');L.style.setProperty('--war',String(lv));document.body.classList.add('v2war');
    if(first){v2Slam('war',v2T('war'),v2T('warS'));SND.war()}else SND.warBid(lv,e.p);
    if(!RMQ())re2(document.querySelector('#game .mid'),'v2shk')} // .mid y no .board: el tablero lleva dentro la barra fija del móvil
  if(was>0&&was<=2){v2Slam('snipe',v2T('snipe'));SND.snipe(e.p)}
}
function v2Cd(){ // cuenta atrás a pincel en los 3 últimos segundos, sobre la foto (fuera de la puja, nada). Cada lote rehace la foto y con ella el número
  const L=$('pic');if(!L)return;let el=document.getElementById('v2cd');
  if(!el){if(!L.insertAdjacentHTML)return;L.insertAdjacentHTML('beforeend','<b class="v2-cd" id="v2cd" aria-hidden="true"></b>');el=document.getElementById('v2cd');if(!el)return}
  const n=G&&G.phase==='bidding'&&!locked&&left>0&&left<=3?left:0,k=String(n);
  if(el.dataset&&el.dataset.n===k)return;if(el.dataset)el.dataset.n=k;
  el.textContent=n?String(n):'';el.className='v2-cd'+(n?' n'+n+(AW.on?' war':''):'');if(n)re2(el,'go')}
function v2Reveal(){ // lote misterioso adjudicado o descartado: la carta se da la vuelta y aparece quién era
  const c=cur,pic=$('pic');if(!c||c.mys||!pic)return;if(!c.img)wantImg([c],true); // sin foto aún: la emoji y, en cuanto llegue, la foto
  pic.innerHTML=(c.img?lotImg(c):`<div class="e">${c.e}</div>`)+'<i class="v2-flip" aria-hidden="true"></i><div class="stamp" id="stamp"><span id="st"></span></div>';
  pic.style.setProperty('--h',c.h);lotText();const nm=$('nm');if(nm&&nm.insertAdjacentHTML)nm.insertAdjacentHTML('afterbegin',`<small class="v2-was">${v2T('was')}</small>`);
  const L=$('lot');L.classList.remove('mys');re2(L,'rev');SND.reveal()}
function v2Refund(w,cb){ // lote dorado vendido: las monedas del reembolso saltan hasta el dinero de quien lo ha ganado
  SND.refund(w);const m=$('m'+w),box=m&&m.parentNode;if(!box||!box.insertAdjacentHTML)return;
  box.insertAdjacentHTML('beforeend',`<span class="v2-cb" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><b>+${money(cb)}</b></span>`);
  const el=box.lastElementChild;setTimeout(()=>{if(el&&el.remove&&el.classList&&el.classList.contains('v2-cb'))el.remove()},2200)}

/* ---------- ORDEN DE COMBATE (anime): antes de pelear cada jugador decide quién sale primero ----------
   Local: los dos ordenan en la misma pantalla. Online: solo ves tu equipo; el del rival sale sin orden hasta el combate. */
const LU_T={en:{title:'Battle order',sub:'Who fights first? The winner of each duel stays in with the HP they have left.',ready:'Ready',waiting:'Choosing',done:'Ready',up:'Move up',down:'Move down',hid:'Their order stays secret until the fight'},
 es:{title:'Orden de combate',sub:'¿Quién sale primero? El que gana un duelo sigue con la vida que le quede.',ready:'Listo',waiting:'Eligiendo',done:'Listo',up:'Subir',down:'Bajar',hid:'Su orden es secreto hasta el combate'}};
// iconos dibujados (mismo trazo que los de ui.js): subir, bajar y listo
const LU_ICO={up:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6"/></svg>',down:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>',
  ok:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'};
const luT=k=>(LU_T[lang]||LU_T.en)[k];
let LU=null;
function closeLineup(){closeForm();if(!LU)return;clearInterval(LU.clock);LU.el.remove();LU=null}
function lineup(o){ // o: { me: null (local) | 0 | 1, ms?, done?, send? } → en local devuelve una promesa con los dos órdenes
  closeLineup();preTeams(); // mientras se elige el orden, los dibujos del combate se descargan y el 3D los deja recortados
  return new Promise(res=>{
    const ord=[0,1].map(p=>P[p].c.map((_,i)=>i)),ready=(o.done||[false,false]).slice(),mine=p=>o.me==null||o.me===p;if(o.cpu)ready[1]=true;
    const el=document.createElement('div');el.className='modal open lu';document.body.appendChild(el);
    const end=o.ms?Date.now()+o.ms:0;
    // La ventana se monta UNA vez: al subir o bajar a un luchador solo se vuelven a pintar las columnas y las cartas se deslizan a su
    // nuevo sitio (técnica FLIP). Antes se rehacía la ventana entera y su animación de entrada la hacía desaparecer casi un segundo.
    el.innerHTML=`<div class="mbox lu-box"><div class="mh"><h3>${luT('title')}</h3>${end?'<b class="lu-tm" id="lutm"></b>':''}</div><p class="lu-sub">${luT('sub')}</p><div class="lu-cols"></div></div>`;
    const cols=el.querySelector('.lu-cols');
    LU={el,ready,paint:null,clock:0};
    /* Tú a la izquierda (online, aunque seas el jugador 2) y el rival a la derecha EN ESPEJO (retrato y número hacia fuera), con sus
       cartas centradas en la columna y del mismo alto que las tuyas: el poder de cada uno ocupa el sitio de tus flechas. Su orden, en secreto. */
    const card=(p,i,k,ctl)=>{const c=P[p].c[i],mv=d=>`data-p="${p}" data-i="${i}" data-k="${k}" data-d="${d}"`;return `<li class="lu-c" data-p="${p}" data-i="${i}" style="--h:${c.h}"><span class="lu-n">${mine(p)?k+1:'?'}</span><span class="lu-av">${spr(c)}</span><span class="lu-t"><b>${dnh(c)}</b>${trBadge(c)}<small>${an(c.a)}</small></span><span class="lu-pw"><small>${abT('pw')}</small><b>${c.pw}</b></span>${ctl?`<span class="lu-mv"><button type="button" ${mv(-1)} ${k?'':'disabled'} aria-label="${luT('up')}">${LU_ICO.up}</button><button type="button" ${mv(1)} ${k<ord[p].length-1?'':'disabled'} aria-label="${luT('down')}">${LU_ICO.down}</button></span>`:''}</li>`};
    const col=p=>{const ctl=mine(p)&&!ready[p],r=roleOf(p);return `<section class="lu-col s${sideOf(p)}${mine(p)?' mine':' theirs'}${ready[p]?' rd':''}" style="--c:var(--p${p+1});--on:var(--on${p+1})"><h4><span>${r?ppT(r==='me'?'you':'rival'):t('player',p+1)}</span>${r?`<small>${t('player',p+1)}</small>`:''}</h4><ol>${ord[p].map((i,k)=>card(p,i,k,ctl)).join('')||'<li class="lu-c e">—</li>'}</ol>${mine(p)?`<button type="button" class="lu-go" data-go="${p}" ${ready[p]?'disabled':''}>${ready[p]?LU_ICO.ok:''}<span>${luT(ready[p]?'done':'ready')}</span></button>`:`<p class="lu-st${ready[p]?' ok':''}" title="${luT('hid')}">${ready[p]?LU_ICO.ok+`<span>${luT('done')}</span>`:`<span>${luT('waiting')}</span><em class="lu-dots"><i></i><i></i><i></i></em>`}</p>`}</section>`};
    const L=flipV()?1:0,rail=`<div class="lu-vs" aria-hidden="true"><i></i><b>${t('vs')}</b><i></i></div>`;
    const RMq=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paint=mv=>{ // mv = {p, i, d}: el luchador que se acaba de mover (se anima y su botón conserva el foco)
      const y0=new Map();if(mv)cols.querySelectorAll('.lu-c[data-i]').forEach(c=>y0.set(c.dataset.p+'.'+c.dataset.i,c.getBoundingClientRect().top));
      cols.innerHTML=col(L)+rail+col(1-L);
      if(mv){
        if(!RMq())cols.querySelectorAll('.lu-c[data-i]').forEach(c=>{const y=y0.get(c.dataset.p+'.'+c.dataset.i);if(y==null||!c.animate)return;const dy=y-c.getBoundingClientRect().top;
          if(Math.abs(dy)>.5)c.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'})});
        const q=`button[data-p="${mv.p}"][data-i="${mv.i}"]`,b=cols.querySelector(`${q}[data-d="${mv.d}"]:not(:disabled)`)||cols.querySelector(`${q}:not(:disabled)`);if(b)b.focus({preventScroll:true})}
      tm()};
    const tm=()=>{const e=el.querySelector('#lutm');if(e)e.textContent=Math.max(0,Math.ceil((end-Date.now())/1000))+'s'};
    LU.paint=()=>paint();if(end)LU.clock=setInterval(tm,250);
    el.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.go!=null){const p=+b.dataset.go;ready[p]=true;if(o.send)o.send(ord[p]);paint();if((o.me==null||o.cpu)&&ready[0]&&ready[1]){closeLineup();res(o.cpu?[ord[0],o.cpu]:ord)}return}
      const p=+b.dataset.p,k=+b.dataset.k,j=k+(+b.dataset.d),a=ord[p];if(!(j>=0&&j<a.length))return;[a[k],a[j]]=[a[j],a[k]];paint({p,i:a[j],d:b.dataset.d})};
    paint();
  });
}
function netOrder(m){if(cat==='anime')lineup({me:net.me,ms:m.ms,done:m.done,send:o=>net.send({t:'order',order:o})})}
function netOrderReady(i){if(LU){LU.ready[i]=true;LU.paint()}}

/* ---------- FORMACIÓN (fútbol): antes de la subasta cada jugador elige una de las 44 de EA SPORTS FC 27 ----------
   La formación decide por cuántos jugadores de cada posición puede pujar (5-3-2 = 5 defensas, 3 medios y 2 delanteros).
   Local: primero elige el Jugador 1 y luego el 2. Contra la CPU: solo tú (la CPU elige la suya). Online: cada uno la suya, con tiempo. */
const FP_T={en:{title:'Choose your formation',sub:'You will bid for exactly the players your formation needs.',b3:'3 at the back',b4:'4 at the back',b5:'5 at the back',ready:'Ready',rand:'Random',waiting:'Choosing…',done:'Ready ✓',you:'You'},
 es:{title:'Elige tu formación',sub:'Pujarás exactamente por los jugadores que pide tu formación.',b3:'Defensa de 3',b4:'Defensa de 4',b5:'Defensa de 5',ready:'Listo',rand:'Al azar',waiting:'Eligiendo…',done:'Listo ✓',you:'Tú'}};
const fpT=k=>(FP_T[lang]||FP_T.en)[k];
const POS_L={es:{GK:'POR',CB:'DFC',LB:'LI',RB:'LD',LWB:'CAI',RWB:'CAD',CDM:'MCD',CM:'MC',LM:'MI',RM:'MD',CAM:'MCO',LW:'EI',RW:'ED',ST:'DC'}};
const posT=k=>(POS_L[lang]||{})[k]||k;
const POS_ROLE={GK:'POR',CB:'DFC',LB:'LI',LWB:'LI',RB:'LD',RWB:'LD',CDM:'MCD',CM:'MC',CAM:'MCO',LW:'EI',RW:'ED',ST:'DC'}; // el rol de la carta que es "su sitio"
const FP_C={GK:'#ffd23f',DEF:'#4aa3ff',MID:'#3ed37a',FWD:'#ff5a4a'};
// campo en vertical (ataca hacia arriba) con los 11 de la formación; los puntos se deslizan al cambiar de formación
const fpX=s=>34+s.v*27,fpY=s=>92-s.u/.7*82;
function formSvg(){return `<svg class="fp-svg" viewBox="0 0 68 100" role="img"><rect x="1" y="1" width="66" height="98" class="fp-turf"/><g class="fp-ln" fill="none"><rect x="1" y="1" width="66" height="98"/><line x1="1" y1="50" x2="67" y2="50"/><circle cx="34" cy="50" r="8"/><rect x="15" y="1" width="38" height="15"/><rect x="25" y="1" width="18" height="5.5"/><rect x="15" y="84" width="38" height="15"/><rect x="25" y="93.5" width="18" height="5.5"/></g>${Array.from({length:11},(_,i)=>`<g class="fp-d" data-i="${i}"><circle r="3.6"/><text y="7.8"></text></g>`).join('')}</svg>`}
function paintFormSvg(svg,k){const f=BidEngine.form(k);svg.setAttribute('aria-label',f.k);svg.querySelectorAll('.fp-d').forEach((g,i)=>{const s=f.slots[i];g.style.transform=`translate(${fpX(s).toFixed(2)}px,${fpY(s).toFixed(2)}px)`;g.querySelector('circle').setAttribute('fill',FP_C[s.cls]);g.querySelector('text').textContent=posT(s.pos)})}
let FP=null;
function closeForm(){if(!FP)return;clearInterval(FP.clock);FP.el.remove();FP=null}
function pickForm(o){ // o: { me: null (local) | 0 | 1 (online), cpu?, ms?, done?, send? } → en local devuelve una promesa con las dos formaciones
  closeForm();
  return new Promise(res=>{
    const F=BidEngine.FORMS,sel=[0,1].map(p=>BidEngine.form((G.form||[])[p]).k),ready=(o.done||[false,false]).slice(),end=o.ms?Date.now()+o.ms:0;
    let turn=o.me==null?0:o.me;
    const el=document.createElement('div');el.className='modal open lu fp';document.body.appendChild(el);
    FP={el,ready,sel,paint:null,clock:0};
    const mine=p=>o.me==null?p===turn:o.me===p,nameOf=p=>o.cpu&&p===1?'CPU':o.cpu&&p===0?fpT('you'):t('player',p+1);
    const grp=[['b3',3],['b4',4],['b5',5]].map(([k,n])=>`<h5>${fpT(k)}</h5><div class="fp-g">${F.filter(f=>BidEngine.form(f).need.DEF===n).map(f=>`<button type="button" data-fk="${f}">${f}</button>`).join('')}</div>`).join('');
    el.innerHTML=`<div class="mbox lu-box fp-box"><div class="mh"><h3>${fpT('title')}</h3>${end?'<b class="lu-tm" id="fptm"></b>':''}</div><p class="lu-sub">${fpT('sub')}</p>
<div class="fp-who" id="fpwho"></div>
<div class="fp-main"><figure class="fp-pitch">${formSvg()}</figure>
<div class="fp-side"><div class="fp-head"><b class="fp-name" id="fpname"></b><div class="fp-cnt" id="fpcnt"></div></div><div class="fp-list">${grp}</div></div></div>
<div class="fp-foot"><button type="button" class="fp-rand" data-frand="1">${fpT('rand')}</button><button type="button" class="lu-go" data-fgo="1" id="fpgo"></button></div></div>`;
    const box=el.querySelector('.fp-box'),svg=el.querySelector('.fp-svg'),q=id=>el.querySelector('#'+id);
    const paint=()=>{
      const k=sel[turn],f=BidEngine.form(k),lock=ready[turn]||!mine(turn),PS=POS_S[lang]||POS_S.es;
      if(box.style){box.style.setProperty('--c',`var(--p${turn+1})`);box.style.setProperty('--on',`var(--on${turn+1})`)}
      q('fpname').textContent=k;q('fpcnt').innerHTML=['DEF','MID','FWD'].map(c=>`<span style="--dc:${FP_C[c]}"><b>${f.need[c]}</b>${PS[c]}</span>`).join('');
      paintFormSvg(svg,k);
      el.querySelectorAll('[data-fk]').forEach(b=>{b.classList.toggle('on',b.dataset.fk===k);b.disabled=lock});
      const rb=el.querySelector('[data-frand]');rb.disabled=lock;
      const go=q('fpgo');go.disabled=lock;go.textContent=fpT(ready[turn]?'done':'ready');
      q('fpwho').innerHTML=[0,1].map(p=>{const vis=o.me==null||o.me===p,st=ready[p]?(vis||o.cpu?sel[p]+' ✓':fpT('done')):fpT('waiting');
        return `<span class="fp-pl${p===turn?' on':''}${ready[p]?' ok':''}" style="--c:var(--p${p+1});--on:var(--on${p+1})"><b>${nameOf(p)}</b><small>${o.cpu&&p===1?'—':st}</small></span>`}).join('');
      tm()};
    const tm=()=>{const e=q('fptm');if(e)e.textContent=Math.max(0,Math.ceil((end-Date.now())/1000))+'s'};
    FP.paint=paint;if(end)FP.clock=setInterval(tm,250);
    const show=k=>{const b=el.querySelector(`[data-fk="${k}"]`);if(b&&b.scrollIntoView)b.scrollIntoView({block:'nearest'})};
    el.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
      if(d.fk!=null){if(BidEngine.isForm(d.fk)){sel[turn]=d.fk;paint()}return}
      if(d.frand!=null){let k=sel[turn];while(F.length>1&&k===sel[turn])k=F[Math.floor(Math.random()*F.length)];sel[turn]=k;paint();show(k);return}
      if(d.fgo!=null){const p=turn;ready[p]=true;if(o.send)o.send(sel[p]);
        if(o.me==null&&!o.cpu&&p===0){turn=1;paint();show(sel[1]);return} // local: ahora elige el Jugador 2
        paint();if(o.me==null){closeForm();res([sel[0],o.cpu?(window.cpuForm?cpuForm():BidEngine.FORM0):sel[1]])}}};
    paint();show(sel[turn]);
  });
}
function netForm(m){if(cat==='futbol'&&G&&G.phase==='idle')pickForm({me:net.me,ms:m.ms,done:m.done,send:k=>net.send({t:'form',k})})}
function netFormReady(i){if(FP){FP.ready[i]=true;FP.paint()}}

/* ---------- COMBATE FINAL ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Escala logarítmica: cada POWER_BASE puntos = 10 veces más poder (250 -> 100 puntos de diferencia = x2,5).
const POWER_BASE=250,S=c=>Math.pow(10,c.pw/POWER_BASE);
const hpF=n=>Math.round(n).toLocaleString(lang==='es'?'es-ES':'en-US');
const spr=c=>imgOf(c.n)?`<img src="${imgOf(c.n)}" alt="${c.n}">`:`<div class="e">${c.e}</div>`;

/* Cortinilla de entrada al combate: dos mitades del color de cada jugador se cierran en diagonal y chocan en el centro.
   Con vs = [[nombres del equipo 1],[nombres del equipo 2]] (anime) cada mitad presenta a su equipo y un «VS» enorme cae entre los dos;
   al abrirse, las mitades se van cada una por su lado y aparece el escenario. */
/* Con equipos (anime) cada mitad los enseña DE CUERPO ENTERO, con los mismos dibujos que el combate 3D (luchadores/): el que sale primero
   delante, el más grande y pegado al centro; los demás detrás hacia fuera, mirando todos al rival. Tú, a la izquierda. Si a alguno le
   falta el dibujo (o no carga), sale su carta de siempre. 壱 / 弐 = jugador 1 / 2, de marca de agua. */
const wipeHtml=vs=>{
  const side=p=>{const s=sideOf(p),r=roleOf(p),cs=vs?(vs[p]||[]).map(n=>C(n)).filter(Boolean):[];
    const fig=(c,i)=>{const u=artUrl(c),fl=window.BV_FACE_L&&BV_FACE_L.has(c.n)?!s:!!s;
      return `<span class="wp-f${u?'':' miss'}${fl?' fl':''}" style="--h:${c.h};--i:${i}">${u?`<img class="art" src="${u}" alt="" decoding="async"${XO} onerror="this.parentNode.classList.add('miss')">`:''}<i class="wp-p">${spr(c)}</i></span>`};
    return `<div class="wp w${s}" style="--c:var(--p${p+1});--on:var(--on${p+1})"><i class="wp-k">${p?'弐':'壱'}</i>${cs.length?`<div class="wp-tm">${cs.map(fig).reverse().join('')}</div>`:''}<div class="wp-in"><small>${r?ppT(r==='me'?'you':'rival'):t('player',p+1)}</small>${cs.length?`<b class="wp-lead">${dnh(cs[0])}</b>${cs.length>1?`<span class="wp-rest">${cs.slice(1).map((c,i)=>`<em><u>${i+2}</u>${dnh(c)}</em>`).join('')}</span>`:''}`:''}</div></div>`};
  return side(flipV()?1:0)+side(flipV()?0:1)+(vs?`<i class="wp-cut"></i><b class="wp-vs"><span>${t('vs')}</span></b>`:'')+`<span class="wp-go">${t('fightWipe')}</span>`;
};
async function arenaIn(z,html,ready,vs){ // transición común · ready(E): monta el escenario mientras la cortinilla aún tapa la pantalla
  const w=$('wipe'),k=vs?' vs':'';w.innerHTML=wipeHtml(vs);w.className='wipe in'+k;SND.fx(vs?'curtain':'vs');await z(vs?900:700);
  document.querySelector('.board').style.display='none';document.body.classList.remove('auc'); // auc: subasta a pantalla completa (ui.css)
  const E=$('end');E.className='end battle';E.style.display='block';E.innerHTML=html;scrollTo(0,0);
  if(ready)try{ready(E)}catch(e){console.warn(e)}
  await z(vs?1300:450);w.className='wipe out'+k;await z(700);w.className='wipe';return E;
}
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[rnd(0,a.length-1)];
const C=n=>byN.get(n);

/* ---------- COMBATE FINAL (anime) v3: el motor resuelve todo y devuelve un guion; aquí solo se anima ----------
   HUD de juego de lucha (retrato, barras inclinadas con estela de daño, ki por segmentos, equipo), escenario por capas (nebulosa, rayos,
   suelo en perspectiva, ascuas), marcos de impacto, líneas de velocidad, zoom de cámara, técnicas con nombre propio, choques, despertar,
   habilidades únicas con su cut-in de firma y su propia animación, K.O. y doble K.O. */
const ST_LBL={es:{STR:'FUE',SPD:'VEL',DUR:'RES',TEC:'TÉC',ENE:'ENE'},en:{STR:'STR',SPD:'SPD',DUR:'DUR',TEC:'TEC',ENE:'ENG'}};
const stT=(c,st)=>{const s=st||BidEngine.stats(c),L=ST_LBL[lang]||ST_LBL.es;return '<div class="sts">'+['STR','SPD','DUR','TEC','ENE'].map(k=>`<span><small>${L[k]}</small><i><u style="width:${Math.min(100,s[k]/10)}%"></u></i><b>${s[k]}</b></span>`).join('')+'</div>'};
const AB_T={
 es:{duel:'Duelo',ki:'KI',skip:'Saltar animación',special:'Técnica especial',
  hit:['<b>{a}</b> golpea a {d}','<b>{a}</b> encadena un combo sobre {d}','<b>{a}</b> conecta un directo a {d}','Patada voladora de <b>{a}</b>','<b>{a}</b> aparece detrás de {d} y golpea','<b>{a}</b> carga contra {d}'],
  crit:['¡Golpe crítico de <b>{a}</b>!','¡<b>{a}</b> encuentra el punto débil de {d}!'],
  sp:'<b>{a}</b>: «{m}»',spc:'¡<b>{a}</b> a plena potencia: «{m}»!',
  miss:['<b>{d}</b> esquiva a {a}','<b>{d}</b> bloquea el golpe de {a}','{a} falla: <b>{d}</b> es más rápido'],missSp:'<b>{d}</b> esquiva «{m}»',
  ctr:'¡<b>{a}</b> contraataca!',clash:'¡Choque de técnicas! «{m1}» contra «{m2}»',clashWin:'¡<b>{w}</b> se impone en el choque!',
  awake:'¡<b>{a}</b> despierta su verdadero poder!',critPop:'¡Crítico!',dodgePop:'¡Esquiva!',awakePop:'¡Despertar!',clashPop:'¡Choque!',
  log:'<b>{0}</b> derrota a {1} · le quedan {2} PS',kos:'{0} K.O.',kos1:'1 K.O.',mvp:'MVP',
  uctr:'¡El cuerpo de <b>{a}</b> esquiva y contraataca solo!',uiPop:'Ultra Instinto',bfPop:'¡Destello Negro!',asPop:'¡Asura!',
  clone:'¡Un clon de <b>{a}</b> golpea a {d}!',roller:'¡<b>{a}</b> aplasta a {d} con una apisonadora!',copied:'<b>{a}</b> devuelve «{m}»',
  fc:'«{m}» vuelve contra {d} con el doble de fuerza',dko:'¡Doble K.O.!',dkoLog:'<b>{0}</b> y <b>{1}</b> caen a la vez',
  unique:'Habilidad única',illusion:'¡Ilusión!',erased:'Borrado',
  combo:'¡<b>{a}</b> lanza a {d} por los aires: combo de {n} golpes!',comboPop:'¡Combo aéreo!',hits:'golpes',
  grab:['¡<b>{a}</b> agarra a {d} y lo estampa contra el suelo!','¡<b>{a}</b> atrapa a {d} y lo estrella contra el suelo!'],grabPsy:'¡<b>{a}</b> levanta a {d} sin tocarlo y lo aplasta contra el suelo!',grabPop:'¡Agarre!',
  cross:'¡Golpe cruzado! <b>{a}</b> y <b>{d}</b> se golpean a la vez',crossPop:'¡Cruzado!',
  block:['<b>{d}</b> bloquea el golpe de {a}','<b>{d}</b> para el ataque de {a} con la guardia'],guardBreak:'¡<b>{a}</b> rompe la guardia de {d}!',blockPop:'Bloqueo',breakPop:'¡Guardia rota!',
  defi:'¡<b>{a}</b> lo da todo: «{m}»!',defiTag:'Ataque definitivo',defiPop:'¡Definitivo!',
  cmS:'Golpe',cmG:'Guardia',cmT:'Técnica',cmU:'Definitivo',cmN:'Aturdido',cmSh:'Interrumpe la técnica',cmGh:'Para el golpe y contraataca',cmTh:'Rompe la guardia · 34 % de ki',cmUh:'Bajo el 45 % de vida y con 60 % de ki',
  cmAok:'¡Lista!',cmAx:'Ya usada',cmAno:'Aún no está lista',cmPick:'Elige tu jugada',cmPick2:'Elegid en secreto',cmOk:'Elegido',cmWait:'Esperando al rival…',cmRival:'Eligiendo…',cmRivalOk:'Listo',cmCpu:'Pensando…',cmYou:'Tú',cmRv:'Rival',pw:'Poder',enIn:'Entra',fin:'Fin del combate',
  cmAuto:'AUTO',cmAutoH:'La CPU elige por ti',cmStun:'Aturdido: pierde este intercambio',cmLg:'Golpe gana a Técnica · Técnica gana a Guardia · Guardia gana a Golpe',
  hardRead:'¡Leído!',readL:'¡<b>{a}</b> le ha leído la jugada a {d}!',chg:'<b>{a}</b> se pone en guardia y carga ki',chg2:'Los dos se ponen en guardia y cargan ki',chgPop:'+KI',
  egoUp:'¡El golpe solo enciende más a <b>{a}</b>! Ultra Ego ×{n}',domG:'Dentro del dominio de <b>{a}</b> no hay guardia que valga: ¡golpe seguro!',domH:'¡<b>{d}</b> es demasiado fuerte: su guardia aguanta el golpe seguro de {a}!',surePop:'¡Golpe seguro!',
  parry:'¡<b>{d}</b> para el golpe de {a}!',parryPop:'¡Parada!',ctrPop:'¡Contraataque!',it:'¡<b>{a}</b> interrumpe la técnica de {d}!',itPop:'¡Interrumpida!',gb:'¡«{m}» de <b>{a}</b> rompe la guardia de {d}!',
  ult:{hakai:'Hakai',gates:'Night Guy',mugetsu:'Mugetsu',rumbling:'El Retumbar',wood:'Shin Sūsenju',makanko:'Makankosappo'},
  go:'¡A luchar!',victory:'¡Victoria!',draw:'¡Empate!',wishN:'Petición {n}',wishOk:'Cumplida',wishNo:'Se niega',
  wishQ:['«Ai… dame la mano»','«Ai… acaríciame la cabeza»','«Ai… dame una uña»','«Ai… dame tu hígado»','«Ai… juega conmigo»','«Ai… dame un abrazo»']},
 en:{duel:'Duel',ki:'KI',skip:'Skip animation',special:'Special technique',
  hit:['<b>{a}</b> hits {d}','<b>{a}</b> chains a combo on {d}','<b>{a}</b> lands a straight on {d}','Flying kick by <b>{a}</b>','<b>{a}</b> appears behind {d} and strikes','<b>{a}</b> charges at {d}'],
  crit:['Critical hit by <b>{a}</b>!','<b>{a}</b> finds {d}’s weak spot!'],
  sp:'<b>{a}</b>: “{m}”',spc:'<b>{a}</b> at full power: “{m}”!',
  miss:['<b>{d}</b> dodges {a}','<b>{d}</b> blocks {a}’s strike','{a} misses: <b>{d}</b> is faster'],missSp:'<b>{d}</b> dodges “{m}”',
  ctr:'<b>{a}</b> counterattacks!',clash:'Technique clash! “{m1}” vs “{m2}”',clashWin:'<b>{w}</b> wins the clash!',
  awake:'<b>{a}</b> awakens their true power!',critPop:'Critical!',dodgePop:'Dodge!',awakePop:'Awakening!',clashPop:'Clash!',
  log:'<b>{0}</b> defeats {1} · {2} HP left',kos:'{0} K.O.s',kos1:'1 K.O.',mvp:'MVP',
  uctr:'<b>{a}</b>’s body dodges and counters on its own!',uiPop:'Ultra Instinct',bfPop:'Black Flash!',asPop:'Asura!',
  clone:'A clone of <b>{a}</b> hits {d}!',roller:'<b>{a}</b> crushes {d} with a road roller!',copied:'<b>{a}</b> fires back “{m}”',
  fc:'“{m}” hits {d} back at double power',dko:'Double K.O.!',dkoLog:'<b>{0}</b> and <b>{1}</b> fall together',
  unique:'Unique ability',illusion:'Illusion!',erased:'Erased',
  combo:'<b>{a}</b> launches {d} into the air: {n}-hit combo!',comboPop:'Air combo!',hits:'hits',
  grab:['<b>{a}</b> grabs {d} and slams them into the ground!','<b>{a}</b> catches {d} and hurls them into the ground!'],grabPsy:'<b>{a}</b> lifts {d} without a touch and crushes them into the ground!',grabPop:'Grab!',
  cross:'Cross counter! <b>{a}</b> and <b>{d}</b> hit each other at once',crossPop:'Cross counter!',
  block:['<b>{d}</b> blocks {a}’s strike','<b>{d}</b> guards against {a}’s attack'],guardBreak:'<b>{a}</b> breaks {d}’s guard!',blockPop:'Block',breakPop:'Guard break!',
  defi:'<b>{a}</b> goes all out: “{m}”!',defiTag:'Ultimate attack',defiPop:'Ultimate!',
  cmS:'Strike',cmG:'Guard',cmT:'Technique',cmU:'Ultimate',cmN:'Stunned',cmSh:'Interrupts techniques',cmGh:'Parries strikes and counters',cmTh:'Breaks guards · 34% ki',cmUh:'Below 45% HP with 60% ki',
  cmAok:'Ready!',cmAx:'Already used',cmAno:'Not ready yet',cmPick:'Choose your move',cmPick2:'Choose in secret',cmOk:'Chosen',cmWait:'Waiting for your rival…',cmRival:'Choosing…',cmRivalOk:'Ready',cmCpu:'Thinking…',cmYou:'You',cmRv:'Rival',pw:'Power',enIn:'Steps in',fin:'Fight over',
  cmAuto:'AUTO',cmAutoH:'Let the CPU choose for you',cmStun:'Stunned: loses this exchange',cmLg:'Strike beats Technique · Technique beats Guard · Guard beats Strike',
  hardRead:'Hard read!',readL:'<b>{a}</b> read {d}’s move!',chg:'<b>{a}</b> guards and charges ki',chg2:'Both guard and charge ki',chgPop:'+KI',
  egoUp:'The hit only fires <b>{a}</b> up! Ultra Ego ×{n}',domG:'Inside <b>{a}</b>’s domain no guard can hold: sure hit!',domH:'<b>{d}</b> is far too strong: the guard holds against {a}’s sure hit!',surePop:'Sure hit!',
  parry:'<b>{d}</b> parries {a}’s strike!',parryPop:'Parry!',ctrPop:'Counter!',it:'<b>{a}</b> interrupts {d}’s technique!',itPop:'Interrupted!',gb:'<b>{a}</b>’s “{m}” breaks {d}’s guard!',
  ult:{hakai:'Hakai',gates:'Night Guy',mugetsu:'Mugetsu',rumbling:'The Rumbling',wood:'Shin Sūsenju',makanko:'Special Beam Cannon'},
  go:'Fight!',victory:'Victory!',draw:'Draw!',wishN:'Request {n}',wishOk:'Granted',wishNo:'Refused',
  wishQ:['“Ai… give me your hand”','“Ai… pat my head”','“Ai… give me a fingernail”','“Ai… give me your liver”','“Ai… play with me”','“Ai… give me a hug”']}};
// Rasgos: [nombre, qué hace, frase al activarse, frase alternativa]. Las reglas están en engine.js (RASGOS).
const TR_T={
 en:{touch:['Touch of God','Acts first and erases anyone with a single touch','<b>{a}</b> reaches out… one touch is enough.'],
  inf:['Infinity','The first 2 attacks never reach them','{b}’s attack stops in mid-air: <b>{a}</b>’s Infinity!'],
  time:['Time Stop','Once per duel: 2 hits that can’t be dodged','<b>{a}</b>: “Time, stop!”'],
  ui:['Untouchable','Rivals miss 28% more often',''],
  req:['Requiem','Cancels the first blow that would K.O. them · rivals can’t awaken','<b>{a}</b>’s Requiem returns the blow to zero!'],
  serious:['Serious Punch','After taking 3 hits, the next attack takes at least 55% HP','<b>{a}</b> gets serious…'],
  gate:['Gate of Truth','Each duel opens the Gate: the rival loses 40% ki and 20% HP; below 1000 power they also lose their ability, can’t awaken and pay with part of their body (−160 to everything)','<b>{a}</b> opens the Gate of Truth… {d} pays the toll'],
  domain:['Domain Expansion','Once per duel: 4 attacks that never miss, hit 40% harder and go through the guard (unless the rival is far stronger)','<b>{a}</b>: “Domain Expansion!”'],
  regen:['Regeneration','Below 60% HP heals 7% each turn (up to 4 times)','<b>{a}</b> regenerates'],
  adapt:['Adaptation','Each hit taken deals 10% less (up to 4 times)','<b>{a}</b> adapts to the attacks'],
  gen:['Genjutsu','On their first turn the rival loses 2 turns','<b>{a}</b> traps {d} in a genjutsu'],
  stun:['','','<b>{a}</b> is trapped and can’t move'],
  rage:['Berserk','Below 40% HP hits 30% harder','<b>{a}</b> goes berserk!'],
  sun:['The One','Hits 50% harder during the first 4 turns','<b>{a}</b>: the sun is at its peak!'],
  ultra:['Ultra Instinct','Rivals miss 42% more, and every dodge and every parry becomes a full-power counter',''],
  ego:['Ultra Ego','Once per duel, whenever he wants: transforms (+60 to all stats, recovers half his ki). From then on every hit taken adds 30 more (up to 5 times)','<b>{a}</b> unleashes Ultra Ego: pain only makes him stronger!'],
  hakai:['Hakai','Once per duel: destroys a rival below 20% HP (you choose when)','<b>{a}</b> raises a hand: “Hakai.”'],
  erase:['Erase','From the 2nd exchange, when you choose: 50% chance of erasing the rival on a whim','<b>{a}</b> points at {d}… and erases them.','<b>{a}</b> is distracted, playing…'],
  rewind:['Temporal Do-Over','Once per duel: undoes the first hit of 15%+ and the rival loses a turn','<b>{a}</b> rewinds time three seconds'],
  copy:['Mimicry','When hit by a technique, copies it and fires it back (twice per duel)','<b>{a}</b> copies “{m}”!'],
  clones:['Shadow Clones','A clone also strikes in their first 3 attacks','<b>{a}</b>: “Multi Shadow Clone Jutsu!”'],
  amaterasu:['Amaterasu','The first hit sets black flames: the rival burns 4% every turn','Black flames engulf {d}!'],
  burn:['','','{d} burns in the black flames'],
  meteor:['Tengai Shinsei','From the 2nd exchange, when you choose: drops 2 meteors','<b>{a}</b>: “Tengai Shinsei!”'],
  rock:['','','A meteor crashes onto {d}!','{d} dodges the meteor'],
  tsukuyomi:['Tsukuyomi','First turn: the rival loses 2 turns, 12% HP and 30% ki','<b>{a}</b>: “Welcome to my Tsukuyomi.”'],
  kamui:['Kamui','Sends the rival’s first technique to another dimension','<b>{a}</b> swallows “{m}” into another dimension!'],
  gates:['Eighth Gate','Once below 35%: Night Guy, a 60%+ blow that burns their own body','<b>{a}</b> opens the Eighth Gate: the Gate of Death!'],
  gear5:['Gear 5','Once below 50%: heals 25%, +70 to all stats and hits more often','<b>{a}</b> laughs… the Drums of Liberation are beating!'],
  asura:['Asura','More critical hits, and they hit ×2.4',''],
  quake:['Gura Gura','Techniques shake the world: 50% chance the rival loses a turn','The world cracks: {d} loses their footing!'],
  haki:['Conqueror’s Haki','From the 2nd exchange, when you choose: rivals 200+ power weaker faint; the rest lose 2 turns','<b>{a}</b> unleashes Conqueror’s Haki','{d} faints from the pressure!'],
  mugetsu:['Mugetsu','Once below 30%: a 65%+ blow, then loses their powers','<b>{a}</b> becomes the Getsuga itself: “Mugetsu.”'],
  kyoka:['Kyōka Suigetsu','The rival’s first 2 attacks hit an illusion','<b>{a}</b>: “Since when were you under the impression…?”'],
  mirage:['','','{b} attacks… an illusion. <b>{a}</b> was never there.'],
  shrine:['Malevolent Shrine','Domain: 4 sure hits at +40%, and the slashes cut the rival every turn','<b>{a}</b>: “Domain Expansion: Malevolent Shrine.”'],
  slash:['','','Dismantle slices {d}'],
  bflash:['Black Flash','15% of hits become Black Flash (×2.5, recovers ki); each one makes the next likelier',''],
  jackpot:['Jackpot','Each exchange 8% to hit the jackpot: full heal and the next 4 hits regenerate instantly','JACKPOT! <b>{a}</b> is unkillable for a while'],
  jpheal:['','','<b>{a}</b> regenerates instantly'],
  rumbling:['The Rumbling','Once below 40%: 3 Colossal Titan stomps that can’t be dodged','<b>{a}</b> unleashes the Rumbling'],
  ackerman:['Ackerman','The stronger the rival, the harder the blows: up to +80%','<b>{a}</b> sizes up the giant'],
  adult:['Adult Gon','Once below 30%: +220 to all stats for 3 turns, then burns out (−150)','<b>{a}</b> gives everything: “This is where it ends.”'],
  spent:['','','<b>{a}</b> has burned out'],
  rose:['Poor Man’s Rose','When they fall, the rose explodes: 50% damage to the rival','<b>{a}</b> smiles… and the Poor Man’s Rose goes off'],
  steal:['Skill Hunter','Steals the rival’s ability at the start of each duel','<b>{a}</b> opens the book and steals “{s}”'],
  chain:['Judgment Chain','Kills any Phantom Troupe member on the spot; against others, Emperor Time (+90, costs 3% HP a turn)','<b>{a}</b>’s chain pierces {d}’s heart','<b>{a}</b>’s eyes turn scarlet: Emperor Time'],
  hinokami:['Hinokami Kagura','After the first technique, the dance chains 3 more without ki','<b>{a}</b> dances the Dance of the Fire God'],
  anti:['Anti-Magic','Cancels the rival’s ability; techniques do 40% less to them','<b>{a}</b> cuts {d}’s “{s}” in half'],
  zawarudo:['ZA WARUDO','Once per duel: stops time, strikes and finishes with a road roller','<b>{a}</b>: “ZA WARUDO! Toki wo tomare!”'],
  roller:['','','“ROAD ROLLER DA!”'],
  heaven:['Made in Heaven','Time accelerates: almost always acts first and strikes again every 3 exchanges','<b>{a}</b>: “Made in Heaven!” Time accelerates'],
  counter:['Full Counter','Sends the rival’s first technique back at double power','<b>{a}</b>: “Full Counter!”'],
  arise:['Arise','From the 2nd exchange, when you choose: the shadow army attacks, 2 shadows +1 per rival defeated · heals 15% twice per duel below 60%, but not when badly hurt (below 25%)','<b>{a}</b>: “Arise.”'],
  shadow:['','','A shadow soldier strikes {d}'],
  geass:['Geass','One order per person: the rival’s first attack turns against them','<b>{a}</b>: “Lelouch vi Britannia commands you!”'],
  self:['','','<b>{a}</b> obeys the Geass and strikes themselves'],
  eclipse:['Eclipse','Once, when badly hurt (below 30%) or about to fall: the Eclipse. Sacrifices the Band of the Hawk, is reborn as Femto at 80% with +100 to everything for the rest of the battle, and the apostles wound the rival 10% (no teammate lost)','<b>{a}</b> calls the Eclipse and sacrifices the Band of the Hawk… Femto is born!'],
  femto:['Femto','','<b>{a}</b> is still Femto of the God Hand'],
  dnote:['Death Note','Writes the rival’s name before anyone moves: the rival kills Light with one blow and dies of a heart attack 40 s later. Both always fall','<b>{a}</b> writes {d}’s name in the Death Note…','','Heart attack · 40 s'],
  heart:['','','40 seconds later… {d}’s heart stops.'],
  sheal:['','','<b>{a}</b> drinks a System healing potion'],
  noheal:['','','<b>{a}</b> is too badly hurt to heal'],
  supreme:['Supreme Angel','Cancels the ability of any weaker rival, and rivals miss 45% more (angel instinct)','<b>{a}</b> raises a finger: {d}’s “{s}” has no power here'],
  creator:['Fragments of Light','From the 2nd exchange, when you choose: 3 strikes from the Rulers, his fragments of light, that can’t be dodged','<b>{a}</b> releases the Fragments of Light'],
  light:['','','A Fragment of Light strikes {d}'],
  forms:['Golden · Black','Below 70% becomes Golden Frieza (+50 to all); below 40%, Black Frieza (+80 more and heals 10%)','<b>{a}</b> shines gold: Golden Frieza!','<b>{a}</b> turns black… Black Frieza!','Golden Frieza','Black Frieza'],
  sixpaths:['Truth-Seeking Balls','The Truth-Seeking Balls swallow the rival’s first 2 techniques, and each one heals him 6%','The Truth-Seeking Balls swallow {b}’s “{m}”'],
  phase:['Kamui','25% of the rival’s attacks pass right through him (except ultimates)','{b}’s attack passes right through <b>{a}</b>'],
  calamity:['The Five Calamities','From the 2nd exchange, when you choose: brings a random calamity from the Dark Continent: Brion, Ai, Pap, Hellbell or Zobae','<b>{a}</b> brings back a calamity from the Dark Continent…'],
  cal0:['Brion','','<b>Brion</b>, the living weapon, tears through {d}'],
  cal1:['Ai','','The gas life form <b>Ai</b> drains {d}’s life and gives it to <b>{a}</b>'],
  cal2:['Pap','','<b>Pap</b> traps {d}: two turns without moving'],
  cal3:['Hellbell','','<b>Hellbell</b> sucks out {d}’s ki'],
  cal4:['Zobae','','{d} catches the <b>Zobae</b> disease'],
  sick:['','','The Zobae disease eats away at {d}'],
  gravity:['Gravity Magic','From the 2nd exchange, when you choose: crushes the rival with gravity for the rest of the duel, −140 to all stats and −14% HP','<b>{a}</b> crushes {d} under his gravity'],
  command:['Commandment','Whoever wounds him first breaks the commandment and is cursed: loses a turn and −80 to all stats','{d} broke the Demon King’s commandment… and is cursed'],
  wood:['Wood Release','Heals without hand signs (like Regeneration) and, once below 50%: Shin Sūsenju, a 40%+ blow that can’t be dodged','<b>{a}</b>: “Sage Art: Wood Release!”'],
  legend:['Legendary Super Saiyan','His power has no ceiling: +12 to all stats on each of his turns (up to 8 times). Once per duel below 45%: Wrath, full power (+60 more, heals 12%), and his Gigantic Roar leaves the rival a turn without moving','<b>{a}</b>’s power keeps rising… there is no ceiling'],
  wrath:['Full Power','','<b>{a}</b> loses control: “KAKAROOOT!”'],
  dim:['Amenominaka','On her 1st turn and every 3 turns (up to 3 times per duel) she drags the fight into one of her dimensions: lava (−9%), ice (the rival loses a turn), desert (−40 to all stats) or an acid ocean (−30% ki and −5%)','<b>{a}</b>: “Amenominaka!”','<b>{a}</b> shifts the world again…'],
  dim0:['Lava dimension','','{d} plunges into a sea of lava'],
  dim1:['Ice dimension','','{d} freezes solid'],
  dim2:['Desert dimension','','The sand swallows {d}: −40 to all stats'],
  dim3:['Acid ocean','','{d} sinks into an ocean of acid'],
  perfect:['Super Perfect','Namekian cells: below 60% heals 7% per turn (up to 4 times). Once per battle, a blow that would knock him out makes him self-destruct: the blast hits the rival 10% and he reforms from his core with 12% HP as Super Perfect Cell (+40 to all stats for the rest of the battle)','<b>{a}</b> swells up… “I’ll take this planet with me!”','<b>{a}</b> regenerates from a single cell: Super Perfect Cell!'],
  superp:['Super Perfect Cell','','<b>{a}</b> is still Super Perfect'],
  makanko:['Special Beam Cannon','Namekian regeneration and, from the start of each duel, he charges the Special Beam Cannon: on his 3rd turn it fires a beam that pierces everything (no dodging, no Infinity, no illusions): 30%+','<b>{a}</b> puts two fingers to his forehead and starts charging…'],
  wish:['Nanika’s Requests','From the 2nd exchange, when you choose: 3 requests to the rival, each one granted costs 27% ki and 9% HP; whoever refuses all three dies on the spot','<b>{a}</b>: “Ai… will you do something for me?”','{d} refused three times… and dies'],
  mih:['Made in Heaven','','Time accelerates: <b>{a}</b> strikes again'],
  pops:{stun:'Trapped!',adapt:'Adapted',regen:'Regen',frozen:'Frozen!'}},
 es:{touch:['Toque de Dios','Actúa primero y borra a cualquiera de un solo toque','<b>{a}</b> extiende la mano… basta un toque.'],
  inf:['Infinito','Los 2 primeros ataques no le llegan','El ataque de {b} se frena en el aire: ¡Infinito de <b>{a}</b>!'],
  time:['Tiempo detenido','1 vez por duelo: 2 golpes imposibles de esquivar','<b>{a}</b>: «¡Tiempo, detente!»'],
  ui:['Intocable','El rival falla un 28 % más',''],
  req:['Requiem','Anula el primer golpe que le dejaría K.O. · el rival no puede despertar','¡El Requiem de <b>{a}</b> devuelve el golpe a cero!'],
  serious:['Golpe serio','Tras recibir 3 golpes, su siguiente ataque quita al menos un 55 %','<b>{a}</b> se pone serio…'],
  gate:['La Puerta de la Verdad','Cada duelo abre la Puerta: el rival pierde un 40 % de ki y un 20 % de vida; con menos de 1000 de poder, además pierde su habilidad, no puede despertar y paga con parte de su cuerpo (−160 a todo)','<b>{a}</b> abre la Puerta de la Verdad… {d} paga el peaje'],
  domain:['Expansión de dominio','1 vez por duelo: 4 ataques que no fallan, hacen un 40 % más y atraviesan la guardia (salvo la de alguien mucho más fuerte)','<b>{a}</b>: «¡Expansión de dominio!»'],
  regen:['Regeneración','Por debajo del 60 % se cura un 7 % por turno (hasta 4 veces)','<b>{a}</b> se regenera'],
  adapt:['Adaptación','Cada golpe recibido le hace un 10 % menos (hasta 4 veces)','<b>{a}</b> se adapta a los ataques'],
  gen:['Genjutsu','En su primer turno el rival pierde 2 turnos','<b>{a}</b> atrapa a {d} en un genjutsu'],
  stun:['','','<b>{a}</b> está atrapado y no puede moverse'],
  rage:['Furia','Por debajo del 40 % pega un 30 % más','¡<b>{a}</b> entra en furia!'],
  sun:['The One','Pega un 50 % más en sus 4 primeros turnos','<b>{a}</b>: ¡el sol está en lo más alto!'],
  ultra:['Ultra Instinto','El rival falla un 42 % más, y cada esquiva y cada parada es un contraataque a plena potencia',''],
  ego:['Ultra Ego','1 vez por duelo, cuando quiera: se transforma (+60 a todo y recupera la mitad del ki). Desde entonces cada golpe que recibe le sube 30 más (hasta 5 veces)','¡<b>{a}</b> desata el Ultra Ego: el dolor solo le hace más fuerte!'],
  hakai:['Hakai','1 vez por duelo: destruye a un rival por debajo del 20 % (tú eliges cuándo)','<b>{a}</b> levanta la mano: «Hakai».'],
  erase:['Borrar','Desde el 2.º intercambio, cuando tú quieras: 50 % de borrar al rival por capricho','<b>{a}</b> señala a {d}… y lo borra.','<b>{a}</b> se distrae jugando…'],
  rewind:['Retroceso temporal','1 vez por duelo: deshace el primer golpe de más del 15 % y el rival pierde un turno','<b>{a}</b> rebobina el tiempo tres segundos'],
  copy:['Imitación','Cuando le alcanza una técnica, la copia y la devuelve (2 veces por duelo)','¡<b>{a}</b> copia «{m}»!'],
  clones:['Multiclones de Sombra','En sus 3 primeros ataques un clon también golpea','<b>{a}</b>: «¡Multiclones de Sombra!»'],
  amaterasu:['Amaterasu','Su primer golpe prende llamas negras: el rival arde un 4 % cada turno','¡Las llamas negras envuelven a {d}!'],
  burn:['','','{d} arde en las llamas negras'],
  meteor:['Tengai Shinsei','Desde el 2.º intercambio, cuando tú quieras: deja caer 2 meteoritos','<b>{a}</b>: «¡Tengai Shinsei!»'],
  rock:['','','¡Un meteorito se estrella contra {d}!','{d} esquiva el meteorito'],
  tsukuyomi:['Tsukuyomi','Primer turno: el rival pierde 2 turnos, un 12 % de vida y un 30 % de ki','<b>{a}</b>: «Bienvenido a mi Tsukuyomi».'],
  kamui:['Kamui','Manda la primera técnica del rival a otra dimensión','¡<b>{a}</b> se traga «{m}» a otra dimensión!'],
  gates:['Octava Puerta','1 vez por debajo del 35 %: Night Guy, un golpe de más del 60 % que le quema el cuerpo','¡<b>{a}</b> abre la Octava Puerta: la Puerta de la Muerte!'],
  gear5:['Gear 5','1 vez por debajo del 50 %: se cura un 25 %, +70 a todo y acierta más','<b>{a}</b> se ríe… ¡suenan los Tambores de la Liberación!'],
  asura:['Asura','Más críticos, y sus críticos pegan ×2,4',''],
  quake:['Gura Gura','Sus técnicas parten el mundo: 50 % de que el rival pierda un turno','¡El mundo se agrieta: {d} pierde el equilibrio!'],
  haki:['Haki del Rey','Desde el 2.º intercambio, cuando tú quieras: los rivales con 200 de poder menos se desmayan; el resto pierde 2 turnos','<b>{a}</b> desata el Haki del Rey','¡{d} se desmaya por la presión!'],
  mugetsu:['Mugetsu','1 vez por debajo del 30 %: un golpe de más del 65 %, y después pierde sus poderes','<b>{a}</b> se convierte en el Getsuga: «Mugetsu».'],
  kyoka:['Kyōka Suigetsu','Los 2 primeros ataques del rival golpean una ilusión','<b>{a}</b>: «¿Desde cuándo creías que…?»'],
  mirage:['','','{b} ataca… a una ilusión. <b>{a}</b> nunca estuvo ahí.'],
  shrine:['Santuario Malévolo','Dominio: 4 golpes seguros con un 40 % más, y los cortes hieren al rival cada turno','<b>{a}</b>: «Expansión de dominio: Santuario Malévolo».'],
  slash:['','','Desmantelar corta a {d}'],
  bflash:['Destello Negro','El 15 % de sus golpes son Destello Negro (×2,5, recupera ki); cada uno hace más probable el siguiente',''],
  jackpot:['Jackpot','Cada intercambio, 8 % de premio: se cura entero y regenera al instante los 4 golpes siguientes','¡JACKPOT! <b>{a}</b> es inmortal durante un rato'],
  jpheal:['','','<b>{a}</b> se regenera al instante'],
  rumbling:['El Retumbar','1 vez por debajo del 40 %: 3 pisotones de Titanes Colosales imposibles de esquivar','<b>{a}</b> desata el Retumbar'],
  ackerman:['Ackerman','Cuanto más fuerte el rival, más duro pega: hasta un 80 % más','<b>{a}</b> mide al gigante'],
  adult:['Gon adulto','1 vez por debajo del 30 %: +220 a todo durante 3 turnos; después se consume (−150)','<b>{a}</b> lo da todo: «Esto se acaba aquí».'],
  spent:['','','<b>{a}</b> se ha consumido'],
  rose:['Rosa del Pobre','Al caer, la rosa explota: un 50 % de daño al rival','<b>{a}</b> sonríe… y la Rosa del Pobre explota'],
  steal:['Skill Hunter','Roba la habilidad del rival al empezar cada duelo','<b>{a}</b> abre el libro y roba «{s}»'],
  chain:['Cadena del Juicio','Mata al instante a cualquier miembro de la Brigada Fantasma; contra el resto, Emperor Time (+90, cuesta un 3 % de vida por turno)','La cadena de <b>{a}</b> atraviesa el corazón de {d}','Los ojos de <b>{a}</b> se vuelven escarlata: Emperor Time'],
  hinokami:['Hinokami Kagura','Tras su primera técnica, la danza encadena 3 más sin gastar ki','<b>{a}</b> baila la Danza del Dios del Fuego'],
  anti:['Anti-magia','Anula la habilidad del rival; las técnicas le hacen un 40 % menos','<b>{a}</b> parte en dos «{s}» de {d}'],
  zawarudo:['ZA WARUDO','1 vez por duelo: detiene el tiempo, golpea y remata con una apisonadora','<b>{a}</b>: «¡ZA WARUDO! ¡Toki wo tomare!»'],
  roller:['','','«¡ROAD ROLLER DA!»'],
  heaven:['Made in Heaven','El tiempo se acelera: casi siempre actúa primero y cada 3 intercambios golpea otra vez','<b>{a}</b>: «¡Made in Heaven!» El tiempo se acelera'],
  counter:['Full Counter','Devuelve la primera técnica del rival con el doble de fuerza','<b>{a}</b>: «¡Full Counter!»'],
  arise:['Arise','Desde el 2.º intercambio, cuando tú quieras: ataca su ejército de sombras, 2 sombras +1 por cada rival derrotado · se cura un 15 % dos veces por duelo por debajo del 60 %, pero no si está muy tocado (menos del 25 %)','<b>{a}</b>: «Arise».'],
  shadow:['','','Un soldado de las sombras golpea a {d}'],
  geass:['Geass','Una orden por persona: el primer ataque del rival se vuelve contra él','<b>{a}</b>: «¡Lelouch vi Britannia te lo ordena!»'],
  self:['','','<b>{a}</b> obedece el Geass y se golpea'],
  eclipse:['Eclipse','1 vez, cuando está muy tocado (menos del 30 %) o a punto de caer: el Eclipse. Sacrifica a la Banda del Halcón, renace como Femto al 80 % con +100 a todo el resto del combate y los apóstoles hieren al rival un 10 % (sin perder a ningún compañero)','<b>{a}</b> desata el Eclipse y sacrifica a la Banda del Halcón… ¡nace Femto!'],
  femto:['Femto','','<b>{a}</b> sigue siendo Femto de la Mano de Dios'],
  dnote:['Death Note','Escribe el nombre del rival antes que nadie: el rival mata a Light de un golpe y 40 s después muere de un ataque al corazón. Caen los dos siempre','<b>{a}</b> escribe el nombre de {d} en el Death Note…','','Ataque al corazón · 40 s'],
  heart:['','','40 segundos después… el corazón de {d} se para.'],
  sheal:['','','<b>{a}</b> se bebe una poción de curación del Sistema'],
  noheal:['','','<b>{a}</b> está demasiado tocado para curarse'],
  supreme:['Ángel Supremo','Anula la habilidad de cualquier rival con menos poder que él, y el rival falla un 45 % más (instinto de ángel)','<b>{a}</b> levanta un dedo: «{s}» de {d} no sirve de nada aquí'],
  creator:['Fragmentos de Luz','Desde el 2.º intercambio, cuando tú quieras: 3 golpes de los Gobernantes, sus fragmentos de luz, que no se pueden esquivar','<b>{a}</b> libera los Fragmentos de Luz'],
  light:['','','Un Fragmento de Luz golpea a {d}'],
  forms:['Golden · Black','Por debajo del 70 % se vuelve Golden Freezer (+50 a todo); por debajo del 40 %, Black Freezer (+80 más y se cura un 10 %)','<b>{a}</b> brilla en oro: ¡Golden Freezer!','<b>{a}</b> se vuelve negro… ¡Black Freezer!','Golden Freezer','Black Freezer'],
  sixpaths:['Esferas Buscadoras de la Verdad','Las Esferas Buscadoras de la Verdad se tragan las 2 primeras técnicas del rival, y cada una le cura un 6 %','Las Esferas Buscadoras de la Verdad se tragan «{m}» de {b}'],
  phase:['Kamui','El 25 % de los ataques del rival le atraviesan (menos los definitivos)','El ataque de {b} atraviesa a <b>{a}</b>'],
  calamity:['Las Cinco Calamidades','Desde el 2.º intercambio, cuando tú quieras: trae una calamidad del Continente Oscuro al azar: Brion, Ai, Pap, Hellbell o Zobae','<b>{a}</b> trae una calamidad del Continente Oscuro…'],
  cal0:['Brion','','<b>Brion</b>, el arma viviente, arrasa a {d}'],
  cal1:['Ai','','La forma de vida gaseosa <b>Ai</b> le roba la vida a {d} y se la da a <b>{a}</b>'],
  cal2:['Pap','','<b>Pap</b> atrapa a {d}: dos turnos sin moverse'],
  cal3:['Hellbell','','<b>Hellbell</b> le chupa el ki a {d}'],
  cal4:['Zobae','','{d} contrae la enfermedad <b>Zobae</b>'],
  sick:['','','La enfermedad Zobae consume a {d}'],
  gravity:['Magia de Gravedad','Desde el 2.º intercambio, cuando tú quieras: aplasta al rival con su gravedad el resto del duelo, −140 a todo y −14 % de vida','<b>{a}</b> aplasta a {d} con su gravedad'],
  command:['Mandamiento','El primero que le hiere rompe el mandamiento y queda maldito: pierde un turno y −80 a todo','{d} ha roto el mandamiento del Rey Demonio… y queda maldito'],
  wood:['Mokuton','Se cura sin sellos (como la Regeneración) y, 1 vez por debajo del 50 %: Shin Sūsenju, un golpe de más del 40 % que no se esquiva','<b>{a}</b>: «¡Arte Sabio: Mokuton!»'],
  legend:['Súper Saiyajin Legendario','Su poder no tiene techo: +12 a todo en cada uno de sus turnos (hasta 8 veces). 1 vez por duelo, por debajo del 45 %: la Ira, a plena potencia (+60 más, se cura un 12 %), y su Rugido Gigante deja al rival un turno sin moverse','El poder de <b>{a}</b> no deja de subir… no tiene techo'],
  wrath:['Plena potencia','','<b>{a}</b> pierde el control: «¡KAKAROOOTO!»'],
  dim:['Amenominaka','En su 1.er turno y cada 3 (hasta 3 veces por duelo) arrastra el combate a una de sus dimensiones: lava (−9 %), hielo (el rival pierde un turno), desierto (−40 a todo) u océano de ácido (−30 % de ki y −5 %)','<b>{a}</b>: «¡Amenominaka!»','<b>{a}</b> vuelve a cambiar el mundo…'],
  dim0:['Dimensión de lava','','{d} cae a un mar de lava'],
  dim1:['Dimensión de hielo','','{d} se queda congelado'],
  dim2:['Dimensión del desierto','','La arena se traga a {d}: −40 a todo'],
  dim3:['Océano de ácido','','{d} se hunde en un océano de ácido'],
  perfect:['Súper Perfecto','Células de namekiano: por debajo del 60 % se cura un 7 % por turno (hasta 4 veces). 1 vez por combate, un golpe que lo iba a tumbar le hace autodestruirse: la explosión le quita un 10 % al rival y renace de su núcleo con un 12 % de vida como Cell Súper Perfecto (+40 a todo el resto del combate)','<b>{a}</b> se hincha… «¡Me llevaré este planeta conmigo!»','<b>{a}</b> se regenera desde una sola célula: ¡Cell Súper Perfecto!'],
  superp:['Cell Súper Perfecto','','<b>{a}</b> sigue siendo Súper Perfecto'],
  makanko:['Makankosappo','Se regenera como un namekiano y, desde que empieza cada duelo, carga el Makankosappo: en su 3.er turno dispara un rayo que lo atraviesa todo (no se esquiva, ni lo paran el Infinito ni las ilusiones): 30 %+','<b>{a}</b> se lleva dos dedos a la frente y empieza a cargar…'],
  wish:['Las peticiones de Nanika','Desde el 2.º intercambio, cuando tú quieras: 3 peticiones al rival, cada una que cumple le cuesta un 27 % de ki y un 9 % de vida; si se niega a las tres, muere al instante','<b>{a}</b>: «Ai… ¿harías algo por mí?»','{d} se ha negado tres veces… y muere'],
  mih:['Made in Heaven','','El tiempo se acelera: <b>{a}</b> golpea otra vez'],
  pops:{stun:'¡Atrapado!',adapt:'Adaptado',regen:'Regenera',frozen:'¡Congelado!'}}};
const trT=(k,i)=>{const d=TR_T[lang]||TR_T.en,v=d[k];return v?v[i]||'':''};
// Habilidades únicas (una por personaje icónico) y su color de firma
const SIGC={touch:'#fff3c4',inf:'#7fd8ff',serious:'#ffd23f',sun:'#ffb02e',ultra:'#dfe7ff',ego:'#b04dff',hakai:'#a43cff',erase:'#ffffff',rewind:'#7ad7ff',copy:'#ff4d6d',
 clones:'#ff9d2e',amaterasu:'#a35cff',meteor:'#ff7a2e',tsukuyomi:'#ff2a3a',kamui:'#8f6bff',gates:'#3dff9e',gear5:'#ffffff',asura:'#7dff8a',quake:'#cfe9ff',haki:'#ff2a2a',
 mugetsu:'#aab2c8',kyoka:'#8affd0',shrine:'#ff1f3d',bflash:'#ff1f3d',jackpot:'#ffd23f',rumbling:'#ffb27a',ackerman:'#c9d6e3',adult:'#ffd23f',rose:'#ff9ec4',steal:'#b07cff',
 chain:'#ffcf5a',hinokami:'#ff6a00',anti:'#9dff6a',zawarudo:'#ffd23f',heaven:'#9be7ff',counter:'#ff3b6b',arise:'#8a7cff',geass:'#ff2a55',eclipse:'#ff1f1f',gate:'#f4efe2',dnote:'#f2f2f2',
 supreme:'#eaf3ff',creator:'#fff1b8',forms:'#ffd23f',sixpaths:'#cfc6ff',phase:'#ff8a2e',calamity:'#8b5cff',gravity:'#7b3cff',command:'#d4142e',wood:'#5fc46a',
 legend:'#3dff7a',dim:'#d6c8ff',perfect:'#7dffb0',makanko:'#ffd84d',wish:'#ff5fa8'};
const UNQ=new Set(Object.keys(SIGC));
const trB=k=>k?`<em class="trb${UNQ.has(k)?' u':''}" title="${trT(k,1)}"${UNQ.has(k)?` style="--sc:${SIGC[k]}"`:''}>${UNQ.has(k)?'★':'✦'} ${trT(k,0)}</em>`:'';
const trBadge=c=>c&&c.tr?trB(c.tr):'';
const abT=(k,...a)=>{let s=(AB_T[lang]||AB_T.es)[k];if(Array.isArray(s))s=s[(a[0]||0)%s.length];return String(s??k)};
const abF=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>o[k]??m);
const mvOf=(c,v)=>{const l=c?(lang==='es'?c.mvEs:c.mv)||c.mv||[]:[];return l.length?l[(v||0)%l.length]:abT('special')};
const mvEn=(c,v)=>{const l=c&&c.mv||[];return l.length?l[(v||0)%l.length]:''}; // nombre en inglés: VFX elige la animación de la técnica por él
let ABS=1; // las peleas siempre a velocidad normal
function abArena(){ // placas y luchadores: la clase a0/a1 es el LADO (sideOf: tú siempre a la izquierda); los id, el jugador
  const plate=p=>`<div class="ab-pl a${sideOf(p)}" style="--c:var(--p${p+1});--on:var(--on${p+1})">
<div class="ab-face" id="abfc${p}"></div>
<div class="ab-pm"><div class="ab-who"><span>${t('player',p+1)}</span><b id="abn${p}">—</b></div><div class="ab-trn" id="abtr${p}"></div>
<div class="ab-life"><div class="ab-hpn"><span class="lb">${u('ps')}</span><b id="abhp${p}">—</b><small id="abhm${p}"></small></div>
<div class="ab-bar ab-hp"><i class="g" id="abg${p}"></i><i class="v" id="abh${p}"></i></div>
<div class="ab-bar ab-ki"><i id="abk${p}"></i></div></div>
<div class="ab-tm" id="abt${p}"></div></div><div class="ab-stw" id="abs${p}"></div></div>`;
  const emb=Array.from({length:18},(_,i)=>`<s style="left:${rnd(2,98)}%;--s:${rnd(3,7)}px;--d:${rnd(6,13)}s;--dl:-${rnd(0,13)}s;--x:${rnd(-70,70)}px;--ec:var(--p${i%2+1})"></s>`).join('');
  const fighter=p=>`<div class="ab-f a${sideOf(p)}" id="abf${p}" style="--c:var(--p${p+1})"><i class="ab-aura"></i><div class="ab-card" id="abc${p}"></div><i class="ab-shd"></i></div>`;
  const L=flipV()?1:0; // el jugador que va a la izquierda
  return `<div class="ab${L?' fl':''}" id="ab"><div class="ab-top">${plate(L)}<div class="ab-c"><small>${abT('duel')}</small><b id="abdn">1</b></div>${plate(1-L)}</div>
<div class="ab-stage" id="abst"><div class="ab-world" id="abw"><div class="ab-sky"></div><div class="ab-neb"></div><div class="ab-alt"></div><div class="ab-floor"></div><div class="ab-emb">${emb}</div><canvas class="ab-bk" aria-hidden="true"></canvas>${fighter(0)}${fighter(1)}</div>
<div class="ab-spl"></div><div class="ab-vig"></div><canvas class="ab-cv" aria-hidden="true"></canvas><div class="ab-fx" id="abfx"></div></div>
<div class="ab-com" id="abcom" aria-live="polite"></div>
<div class="ab-bot"><div class="ab-dlg" id="abdl"></div></div>
<div class="ab-cmd" id="abcmd" aria-live="polite"></div>
<div class="ab-log" id="ablog"></div>
<svg class="ab-defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="abInk" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G"/></filter></svg></div>`; // abInk: borde de sello de tinta (Leído, 勝)
}
// Elemento de las técnicas (solo cambia el color y el estilo del rayo). Sin elemento = color del jugador.
const ELEM={fire:['Mereoleona','Deidara','Ace','Tanjiro','Feitan','Rengoku','Roy Mustang','Jogo','Escanor','Demon King'],
 bolt:['Fourth Raikage','Sasuke','Minato','Hajime Kashimo','Zeus','Killua','Zenitsu','Thor','Killer B'],
 water:['Dagon','Uraume','Whitebeard','Giyu','Kisame','Noelle','Tobirama Senju'],
 dark:['Light Yagami','Lucifero','Dante Zogratis','Shisui Uchiha','Kabuto','Sung Jin-Woo','Yami','Pride','Muzan','Madara','Itachi','Obito','Sukuna','Mahito','Kenjaku','Geto','Dio Brando','Zeldris','Aizen','Choso','Father','Griffith','Meruem','Kaneki','Chrollo Lucilfer','Orochimaru','Pain'],
 light:['Nanika','Giorno Giovanna','God','Grand Priest','Whis','Hagoromo Otsutsuki','Netero','Saitama','Van Hohenheim','Yuki Tsukumo'],
 void:['Kaguya Otsutsuki','Gojo','Frieza','Beerus','Zeno','Truth','Rick Sanchez','Boros'],
 wind:['Danzo','Takako Uro','Naruto','Zoro','Yuno','Asta'],
 psy:['Tatsumaki','Mob','Broly','Hashirama']};
const ELC={fire:['#ff6a00','#ffe08a'],bolt:['#5fd0ff','#ffffff'],water:['#1f7bff','#bfe9ff'],dark:['#8a2be2','#14021f'],light:['#ffc400','#fffbe6'],void:['#b13cff','#ffd1ff'],wind:['#39e6a0','#f0fff8'],psy:['#2bff6e','#e6ffe9']};
const ELN={};for(const k in ELEM)ELEM[k].forEach(n=>ELN[n]=k);
// Colores del choque de técnicas (el 3D hace lo mismo en f3d/tech.js): el de cada uno, muy vivo; si se parecen o uno es blanco o gris,
// los de los jugadores (rojo contra azul, como las placas). Así siempre se ve de un vistazo qué energía es de quién.
const hexHsl=h=>{let x=String(h||'#888').replace('#','');if(x.length===3)x=x.replace(/./g,'$&$&');const n=parseInt(x,16)||0,r=(n>>16)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let hh=0,s=0;
  if(d){s=d/(1-Math.abs(2*l-1));hh=(mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4)/6}return[hh,s,l]};
const hslHex=(h,s,l)=>{const f=n=>{const k=(n+h*12)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
const liteHex=(h,k)=>{const[hh,s,l]=hexHsl(h);return hslHex(hh,s,l+(1-l)*k)};
const clashCols=(c0,c1,p0='#ff3344',p1='#4aa3ff')=>{let A=hexHsl(c0),B=hexHsl(c1),dh=Math.abs(A[0]-B[0]);dh=Math.min(dh,1-dh);
  if(dh<.16||A[1]<.35||B[1]<.35||A[2]>.85||B[2]>.85){A=hexHsl(p0);B=hexHsl(p1)}return[hslHex(A[0],Math.max(.88,A[1]),.55),hslHex(B[0],Math.max(.88,B[1]),.55)]};
// Comentarista: frases según lo que pasa (diferencia de poder, remontadas, sorpresas…)
const COM_T={en:{first:'First blood!',gap:['<b>{a}</b> is toying with {b}…','This looks like a mismatch!'],even:'Evenly matched: anything can happen!',
  comeback:'What a comeback by <b>{a}</b>!',flawless:'Flawless! <b>{a}</b> didn’t take a scratch.',upset:'Upset! <b>{a}</b> beats a far stronger rival!',
  close:'<b>{a}</b> survives by a thread!',last:'<b>{a}</b> is {p}’s last hope!',combo:'{0} HITS'},
 es:{first:'¡Primera sangre!',gap:['<b>{a}</b> está jugando con {b}…','¡Esto parece muy desigual!'],even:'¡Igualadísimo: puede pasar cualquier cosa!',
  comeback:'¡Qué remontada de <b>{a}</b>!',flawless:'¡Impecable! <b>{a}</b> no ha recibido ni un rasguño.',upset:'¡Sorpresa! <b>{a}</b> tumba a un rival mucho más fuerte',
  close:'¡<b>{a}</b> sobrevive por los pelos!',last:'<b>{a}</b> es la última esperanza de {p}',combo:'{0} GOLPES'}};
const comT=k=>(COM_T[lang]||COM_T.en)[k];
const STAGE_FX=['dz0','dz1','tstop','fin','gen','god','tsk','ecl','mih','shr','rmb','mug','hki','dark','rwd','ult','dmL','dmI','dmS','dmA'];
const DIM_C=[['dmL','#ff5a1f'],['dmI','#bfefff'],['dmS','#e8b860'],['dmA','#9dff3d']]; // Amenominaka (Kaguya): clase del escenario y color de cada dimensión
/* ---------- VFX: efectos del combate de anime en dos lienzos ----------
   DETRÁS de los luchadores (dentro del mundo: se mueve con la cámara)
     · aura de llamas por capas, como se dibuja en el anime: tranquila en reposo y desbocada al despertar o transformarse
       (Ultra Ego morada, Gear 5 blanca, Gon adulto dorada, Octava Puerta verde; anti-magia y Amaterasu en negro…)
     · imágenes residuales al lanzarse a por el rival
     · el suelo se va destrozando: cráteres con grietas al rojo que se enfrían y se quedan hasta el final del combate
     · círculo de dominio girando en el suelo mientras dura una expansión de dominio
   DELANTE
     · cada técnica famosa con su animación (se elige por el nombre): Púrpura Hueco (rojo + azul), Rasengan y Rasen Shuriken,
       Genkidama y Bola de la Muerte cayendo del cielo, Getsuga Tenshō negro y rojo, cortes en cruz, Chidori, fuego y la flecha
       de Fuga, agua y arena, ráfagas Ora Ora / Muda Muda, el Puñetazo Serio que parte la pantalla, Shinra Tensei, Gura Gura,
       agujeros negros y Chibaku Tensei, pétalos de Senbonzakura, sangre, sombras, papel, hielo… El resto, un rayo de energía.
     · choques de técnicas, impactos, explosiones con humo y escombros, rocas que levitan al transformarse,
       retroceso en los golpes fuertes (y salir despedido al caer) y la desintegración en polvo
   Solo decora: no toca el guion ni el resultado. Baja la calidad sola si el móvil no llega y se apaga cuando el escenario desaparece. */
const VFX=(()=>{
  const TAU=Math.PI*2,rr=(a,b)=>a+Math.random()*(b-a),now=()=>typeof performance!=='undefined'?performance.now():Date.now();
  const RAF=typeof requestAnimationFrame==='function',RM=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv=null,c=null,bk=null,b=null,sc=null,s=null,st=null,on=false,last=0,q=1,lagN=0,okN=0,dpr=1,cw=0,ch=0,cr={left:0,top:0,k:1},br={left:0,top:0,k:1},slowT=0,slowS=1,stopT=0,frame=0,clash=null,TT=0,dom=0,domC='#ffffff';
  const P=[],F=[],CK=[],PEND=new Set(),SPR=new Map(),SMK=new Map(),KN=[null,null],QUIET=[0,0],AU=[0,1].map(()=>({boost:0,prev:'',card:'',trail:0,tr:[]}));
  const okc=x=>/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(x||'').trim())?String(x).trim():null;
  const rgba=(h,a)=>{let x=String(h).replace('#','');if(x.length===3)x=x.replace(/./g,'$&$&');const n=parseInt(x,16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`};
  const mkc=(w,h)=>{const e=document.createElement('canvas');e.width=w;e.height=h;return e};
  const grad=stops=>{const e=mkc(64,64),g=e.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);stops.forEach(([o,cc])=>gr.addColorStop(o,cc));g.fillStyle=gr;g.fillRect(0,0,64,64);return e};
  const spr=col=>{let e=SPR.get(col);if(!e){e=grad([[0,'rgba(255,255,255,.9)'],[.2,rgba(col,.95)],[.55,rgba(col,.3)],[1,rgba(col,0)]]);SPR.set(col,e)}return e};
  const smk=col=>{let e=SMK.get(col);if(!e){e=grad([[0,rgba(col,.6)],[.5,rgba(col,.28)],[1,rgba(col,0)]]);SMK.set(col,e)}return e};
  const pcol=p=>{try{return okc(getComputedStyle(document.body).getPropertyValue('--p'+(p+1)))||(p?'#4aa3ff':'#ffb02e')}catch(e){return p?'#4aa3ff':'#ffb02e'}};
  const EL=p=>{const cd=document.getElementById('abc'+p),n=cd&&cd.dataset.n,k=n&&ELN[n];return k?{k,c:ELC[k][0],c2:ELC[k][1]}:{k:'',c:pcol(p),c2:'#ffffff'}};
  const sync=()=>{if(cv){const r=cv.getBoundingClientRect();cr={left:r.left,top:r.top,k:1}}if(bk){const r=bk.getBoundingClientRect();br={left:r.left,top:r.top,k:r.width/(bk.offsetWidth||r.width||1)||1}}};
  const box=(p,f,o)=>{const e=document.getElementById('abc'+p);if(!e||!e.firstElementChild)return null;const r=e.getBoundingClientRect();if(!r.width)return null;
    const k=o.k||1,x=(r.left-o.left)/k,y=(r.top-o.top)/k,w=r.width/k,h=r.height/k;return {x,y,w,h,cx:x+w/2,cy:y+h*(f==null?.45:f)}};
  const rect=(p,f)=>box(p,f,cr),brect=(p,f)=>box(p,f,br);
  const rate=(n,dt)=>{const x=n*dt;return Math.floor(x)+(Math.random()<x%1?1:0)};
  const add=o=>{if(P.length>(o.k==='px'?5200:1800*q))return;o.m=o.l;P.push(o)};
  const fx=o=>{o.t=0;F.push(o);return o};
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),lerp=(p,z,t)=>[p[0]+(z[0]-p[0])*t,p[1]+(z[1]-p[1])*t];
  const dirOf=a=>a?-1:1,ORG=a=>{const A=rect(a,.42);return A?[A.cx+dirOf(a)*(A.w*.5+14),A.cy]:null},TGT=a=>{const D=rect(1-a,.42);return D?[D.cx-dirOf(a)*D.w*.08,D.cy]:null};
  const glowAt=(x,y,z,col,al)=>{if(!(z>0))return;c.globalAlpha=al==null?1:Math.max(0,Math.min(1,al));c.drawImage(spr(col),x-z/2,y-z/2,z,z)};
  const rockShape=()=>Array.from({length:7},()=>rr(.62,1));
  function fit(){dpr=Math.min(2,window.devicePixelRatio||1);const r=cv.getBoundingClientRect();cw=r.width;ch=r.height;const w=Math.max(1,Math.round(cw*dpr)),h=Math.max(1,Math.round(ch*dpr));
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    if(bk&&(bk.width!==w||bk.height!==h)){bk.width=w;bk.height=h;const o=sc;sc=mkc(w,h);s=sc.getContext('2d');if(o)s.drawImage(o,0,0,w,h)}}

  /* ---- piezas sueltas ---- */
  function ring(x,y,r1,col,d,lw,fl){fx({d:d||.45,dw:f=>{const T=f.t/f.d,r=4+(r1-4)*(1-Math.pow(1-T,3));c.globalAlpha=(1-T)*.85;c.strokeStyle=col;c.lineWidth=(lw||4)*(1-T)+1;c.beginPath();c.ellipse(x,y,r,r*(fl||1),0,0,TAU);c.stroke()}})}
  function flare(x,y,z,col,d){fx({d:d||.25,dw:f=>{const T=f.t/f.d;glowAt(x,y,z*(1+T*.4),col,Math.pow(1-T,1.5))}})}
  function flash(col,a,d){fx({d:d||.3,dw:f=>{c.globalAlpha=(1-f.t/f.d)*(a||.5);c.fillStyle=col;c.fillRect(0,0,cw,ch)}})}
  function zig(x1,y1,x2,y2,disp){let pts=[[x1,y1],[x2,y2]];for(let k=0;k<5;k++){const n=[pts[0]];for(let i=0;i<pts.length-1;i++){const a=pts[i],z=pts[i+1],dx=z[0]-a[0],dy=z[1]-a[1],L=Math.hypot(dx,dy)||1,o=(Math.random()-.5)*disp*L;n.push([(a[0]+z[0])/2-dy/L*o,(a[1]+z[1])/2+dx/L*o],z)}pts=n}return pts}
  function line3(pts,col,dark){const pth=()=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]))};c.lineCap='round';c.lineJoin='round';
    if(dark){pth();c.strokeStyle='#000';c.lineWidth=6;c.stroke();pth();c.strokeStyle=col;c.lineWidth=1.8;c.stroke();return}
    pth();c.strokeStyle=rgba(col,.25);c.lineWidth=10;c.stroke();pth();c.strokeStyle=col;c.lineWidth=3.2;c.stroke();pth();c.strokeStyle='#fff';c.lineWidth=1.2;c.stroke()}
  function bolt(x1,y1,x2,y2,col,d,disp,dark){let pts=null,tt=-1;const o={d:d||.15};o[dark?'dws':'dw']=f=>{if(!pts||f.t-tt>.045){pts=zig(x1,y1,x2,y2,disp||.35);tt=f.t}c.globalAlpha=1-f.t/f.d;line3(pts,col,dark)};fx(o)}
  function slashLine(x1,y1,x2,y2,col,d){fx({d:d||.26,dw:f=>{const T=f.t/f.d,h=Math.min(1,T*4);c.globalAlpha=1-T;c.lineCap='round';c.beginPath();c.moveTo(x1,y1);c.lineTo(x1+(x2-x1)*h,y1+(y2-y1)*h);c.strokeStyle=rgba(col,.45);c.lineWidth=12;c.stroke();c.strokeStyle='#fff';c.lineWidth=2.4;c.stroke()}})}
  function sparks(x,y,n,col,o){o=o||{};for(let i=0;i<n*q;i++){const an=o.ang==null?rr(0,TAU):o.ang+rr(-(o.spread||1.2),o.spread||1.2),sp=rr(o.min||150,o.max||600);
    add({k:'s',x,y,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-rr(0,o.up||0),l:rr(.16,o.life||.42),s:rr(1.6,o.size||3.2),c:Math.random()<.35?'#ffffff':col,dr:3,g:o.g==null?450:o.g})}}
  function dust(x,y,n,dir,col){for(let i=0;i<n*q;i++)add({k:'m',x:x+rr(-20,20),y,vx:(dir||(Math.random()<.5?-1:1))*rr(120,460),vy:-rr(5,50),l:rr(.6,1.1),s:rr(40,80),c:col||'#4a4258',a:.45,dr:2.8})}
  function chips(x,y,n,fl){for(let i=0;i<n*q;i++)add({k:'d',x,y,vx:rr(-320,320),vy:-rr(150,520),l:rr(.7,1.3),s:rr(3,9),c:'#2a2533',g:1400,dr:.6,fl,rot:rr(0,TAU),vr:rr(-12,12)})}
  function word(t,x,y,z,col){fx({d:.5,dws:f=>{const T=f.t/f.d,sz=z*(1+T*.35);c.save();c.globalAlpha=Math.max(0,1-T*T);c.translate(x,y-T*34);c.rotate(-.12);c.font=`900 ${sz}px "Big Shoulders Display",Impact,sans-serif`;
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=sz*.22;c.strokeStyle='#000';c.strokeText(t,0,0);c.fillStyle=col;c.fillText(t,0,0);c.restore()}})}
  // impacto en el suelo: una quemadura suave que se apaga en un par de segundos (lienzo de atrás) y grietas de energía del color del golpe que brillan y se enfrían.
  // Antes las grietas se pintaban en negro y no se borraban nunca: se amontonaban rayajos negros debajo de cada luchador.
  let scT=0;
  function scar(x,y,r,col,hole){if(!s||!(r>0))return;s.setTransform(dpr,0,0,dpr,0,0);s.globalCompositeOperation='source-over';scT=now();const C=okc(col)||'#ff7a2e';
    if(hole!==false){s.save();s.translate(x,y);s.scale(1,.24);const g=s.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(6,3,12,.5)');g.addColorStop(.5,rgba(C,.14));g.addColorStop(1,rgba(C,0));
      s.globalAlpha=1;s.fillStyle=g;s.beginPath();s.arc(0,0,r,0,TAU);s.fill();s.restore()}
    const lines=[];for(let i=0,n=r>60?7:5;i<n;i++){let a=rr(0,TAU),px=x+Math.cos(a)*r*.38,py=y+Math.sin(a)*r*.38*.24;const pts=[[px,py]];
      for(let k=0;k<3;k++){a+=rr(-.45,.45);const L=r*rr(.16,.3);px+=Math.cos(a)*L;py+=Math.sin(a)*L*.26;pts.push([px,py])}lines.push(pts)}
    CK.push({lines,col:C,t:0,d:1.1})}
  function fadeScars(dt){if(!s||!scT)return;s.setTransform(1,0,0,1,0,0);
    if(now()-scT>3200){s.clearRect(0,0,sc.width,sc.height);scT=0;return} // al rato se limpia del todo: sin restos
    s.globalCompositeOperation='destination-out';s.globalAlpha=1;s.fillStyle='rgba(0,0,0,'+Math.min(1,dt*1.4)+')';s.fillRect(0,0,sc.width,sc.height);s.globalCompositeOperation='source-over'}
  const craterAt=(p,r,col,hole)=>{const B=brect(p,.5);if(B)scar(B.cx,B.y+B.h*1.01,r,col,hole)};
  function boomAt(x,y,col,k,fl,vic){flare(x,y,260*k,col,.45);flare(x,y,150*k,'#ffffff',.22);ring(x,y,220*k,col,.6,6);
    sparks(x,y,60*k,col,{max:950*k,life:.6,size:5,g:300});
    for(let i=0;i<22*k*q;i++){const an=rr(0,TAU),sp=rr(40,260*k);add({k:'g',x,y,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-40,l:rr(.3,.7),s:rr(30,70)*k,c:col,dr:2.2})}
    for(let i=0;i<12*k*q;i++)add({k:'m',x:x+rr(-30,30),y:y+rr(-20,20),vx:rr(-90,90),vy:-rr(10,90),l:rr(.9,1.6),s:rr(70,140)*k,c:'#2a2433',a:.55});
    chips(x,y,10*k,fl||ch*.9);if(vic!=null)craterAt(vic,70*k,col);stopT=now()+110}

  /* ---- AURA de llamas: la silueta se recalcula cada fotograma con ruido, en tres capas (exterior suave → núcleo brillante) ---- */
  const AURS={aw:[null,1.5],rg:['#ff2a2a',1.3],ego:['#b04dff',1.45],g5:['#ffffff',1.55],emp:['#ff2a3a',1.2],hk:['#ff6a00',1.3],adult:['#ffd23f',1.8],gt:['#3dff9e',1.8],jp:['#ffd23f',1.2],fzg:['#ffd23f',1.6],fzb:['#7a3cc9',1.8],win:[null,.8],
    frz:['#bfefff',.8],mkc:['#ffd84d',.9],lgd:['#2bff6e',1.25],spc:['#7dffb0',1.35],lgw:['#3dff7a',1.95],swell:['#ff3b3b',1.8]};
  const POW=['aw','rg','ego','g5','emp','hk','adult','gt','jp','fzg','fzb']; // cuando aparece una de estas: estallido de poder
  function auraOf(p){const f=document.getElementById('abf'+p);if(!f)return null;const L=f.classList;if(L.contains('ko')||L.contains('dust')||L.contains('gone'))return null;
    const e=EL(p);let col=e.c,c2=e.c2,lv=.3,dark=null;
    for(const k in AURS)if(L.contains(k)){col=AURS[k][0]||pcol(p);c2='#ffffff';lv=Math.max(lv,AURS[k][1])}
    if(L.contains('anti'))dark='#050505';if(L.contains('burn'))dark='#14001f';if(L.contains('fzb'))dark='#0a0612';if(L.contains('sick'))dark='#06210c';if(L.contains('spent'))lv=.06;if(dark)lv=Math.max(lv,1);
    if(st.classList.contains('dz'+p))lv+=.35;
    return {col,c2,lv,dark}}
  function auraPts(cx,cy,w,h,k,t,m){const N=46,out=[],rx=w/2+(8+16*k)*m,ry=h/2+(6+10*k)*m,top=(22+52*k)*m;
    for(let i=0;i<N;i++){const th=i/N*TAU-Math.PI/2,si=Math.sin(th),co=Math.cos(th),up=Math.max(0,-si);
      const n=Math.sin(th*5+t*9)*.5+Math.sin(th*9-t*13)*.3+Math.sin(th*13+t*19)*.2,tg=Math.pow(Math.max(0,Math.sin(th*6-t*11)),3);
      out.push([cx+co*rx*(1+.07*n-(si>0?.24*si:0))+co*up*top*.18*n,cy+si*ry-up*up*top*(.6+.25*n)-up*top*.75*tg])}
    return out}
  function smooth(g,pts){const n=pts.length;g.beginPath();g.moveTo((pts[n-1][0]+pts[0][0])/2,(pts[n-1][1]+pts[0][1])/2);for(let i=0;i<n;i++){const a=pts[i],z=pts[(i+1)%n];g.quadraticCurveTo(a[0],a[1],(a[0]+z[0])/2,(a[1]+z[1])/2)}g.closePath()}
  function drawAura(p){const S=auraOf(p),r=brect(p,.5);if(!S||!r)return;const k=Math.min(2.8,S.lv+AU[p].boost),cx=r.cx,cy=r.y+r.h*.56;
    [[1.45,.12],[1,.22],[.5,.4]].forEach(([m,al],i)=>{const pts=auraPts(cx,cy,r.w,r.h,k,TT*(1+i*.23)+i*1.7+p*3.1,m);
      if(S.dark){b.globalCompositeOperation='source-over';b.globalAlpha=Math.min(.92,al*2.4);b.fillStyle=i===2?'#000000':S.dark}
      else{b.globalCompositeOperation='lighter';b.globalAlpha=Math.min(1,al*(.45+k*.5));b.fillStyle=i===2?S.c2:S.col}
      smooth(b,pts);b.fill()});
    const gw=r.w*(.9+k*.35);b.save();b.translate(cx,r.y+r.h*1.01);b.scale(1,.22);b.globalCompositeOperation=S.dark?'source-over':'lighter';b.globalAlpha=Math.min(1,.25+k*.25);
    const g=b.createRadialGradient(0,0,0,0,0,gw);g.addColorStop(0,rgba(S.dark||S.col,S.dark?.6:.45));g.addColorStop(1,rgba(S.dark||S.col,0));b.fillStyle=g;b.beginPath();b.arc(0,0,gw,0,TAU);b.fill();b.restore()}
  // imágenes residuales: copias del luchador que se quedan atrás al lanzarse
  function drawTrail(p){const A=AU[p],t=now();if(t<A.trail){const r=brect(p,.5);if(r)A.tr.push({r,t})}while(A.tr.length&&t-A.tr[0].t>240)A.tr.shift();if(!A.tr.length)return;
    const im=document.querySelector('#abc'+p+' img');if(!im||!im.complete||!im.naturalWidth)return;b.globalCompositeOperation='source-over';
    for(const e of A.tr){const age=(t-e.t)/240;if(age<.12)continue;const r=e.r,k=Math.max(r.w/im.naturalWidth,r.h/im.naturalHeight),sw=r.w/k,sh=r.h/k;
      b.globalAlpha=.32*(1-age);b.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)*.12,sw,sh,r.x,r.y,r.w,r.h)}}
  function drawCracks(){b.globalCompositeOperation='lighter';b.lineCap='round';b.lineJoin='round';
    for(const k of CK){const a=Math.pow(Math.max(0,1-k.t/k.d),1.6);for(const pts of k.lines){b.beginPath();pts.forEach((p,i)=>i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1]));b.globalAlpha=.4*a;b.strokeStyle=k.col;b.lineWidth=4;b.stroke();b.globalAlpha=.75*a;b.strokeStyle='#fff2c8';b.lineWidth=1.1;b.stroke()}}}
  // círculo de dominio en el suelo
  function drawDomain(dt){const L=st.classList,want=L.contains('dz0')||L.contains('dz1');if(want)domC=L.contains('shr')?'#ff1f3d':pcol(L.contains('dz0')?0:1);dom+=((want?1:0)-dom)*Math.min(1,dt*4);if(dom<.01)return;
    const x=cw/2,y=ch*.9,R=cw*.46*(.55+.45*dom),k=.22,E=(r,a)=>[x+Math.cos(a)*r,y+Math.sin(a)*r*k],rot=TT*.35;
    b.globalCompositeOperation='lighter';b.save();b.translate(x,y);b.scale(1,k);const g=b.createRadialGradient(0,0,R*.15,0,0,R);g.addColorStop(0,rgba(domC,.35*dom));g.addColorStop(1,rgba(domC,0));b.globalAlpha=1;b.fillStyle=g;b.beginPath();b.arc(0,0,R,0,TAU);b.fill();b.restore();
    b.strokeStyle=domC;b.lineWidth=2.4;b.globalAlpha=.65*dom;for(const f of[1,.93,.62]){b.beginPath();b.ellipse(x,y,R*f,R*f*k,0,0,TAU);b.stroke()}
    b.globalAlpha=.55*dom;for(let i=0;i<24;i++){const a=rot+i/24*TAU,p1=E(R*.93,a),p2=E(R*(i%2?.86:.79),a);b.beginPath();b.moveTo(p1[0],p1[1]);b.lineTo(p2[0],p2[1]);b.stroke()}
    for(const off of[0,Math.PI/3]){b.beginPath();for(let i=0;i<=3;i++){const p=E(R*.62,-rot*1.6+off+i*TAU/3);i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1])}b.stroke()}}
  function drawBack(dt){fadeScars(dt);b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';b.globalAlpha=1;b.clearRect(0,0,bk.width,bk.height);if(sc)b.drawImage(sc,0,0);
    b.setTransform(dpr,0,0,dpr,0,0);drawCracks();drawDomain(dt);drawTrail(0);drawTrail(1);drawAura(0);drawAura(1);b.globalAlpha=1;b.globalCompositeOperation='source-over'}
  // estallido de poder: el aura se desboca, el suelo se agrieta, el polvo sale disparado y las rocas levitan
  function powerUp(p){if(!on)return;const R=rect(p,.5);if(!R)return;const S=auraOf(p),col=(S&&!S.dark&&S.col)||pcol(p),gy=R.y+R.h*1.02;AU[p].boost=Math.max(AU[p].boost,1.6);
    craterAt(p,R.w*.95,col,false);dust(R.cx-R.w*.3,gy,8,-1);dust(R.cx+R.w*.3,gy,8,1);
    for(let i=0;i<14*q;i++){const sd=Math.random()<.5?-1:1;add({k:'rk',x:R.cx+sd*R.w*rr(.62,1.6),y:gy-rr(0,8),vx:rr(-20,20),vy:-rr(90,230),dr:2.4,l:rr(1.8,2.6),s:rr(5,13),rot:rr(0,TAU),vr:rr(-2.5,2.5),age:0,hov:rr(1,1.5),fl:gy,sh:rockShape(),c:col})}
    stopT=now()+60}
  function scanPower(){for(const p of[0,1]){const f=document.getElementById('abf'+p),cd=document.getElementById('abc'+p);if(!f||!cd)continue;const A=AU[p],cur=POW.filter(k=>f.classList.contains(k)).join(' '),n=cd.dataset.n||'';
    if(A.card!==n){A.card=n;A.prev=cur;continue} // luchador nuevo: no cuenta como transformación
    if(cur!==A.prev){const old=A.prev.split(' ');A.prev=cur;if(cur.split(' ').some(k=>k&&!old.includes(k)))powerUp(p)}}}

  /* ---- TÉCNICAS: una línea de tiempo por técnica; la promesa se cumple en el instante del impacto ---- */
  function tl(d,hitAt,o){let res;const pr=new Promise(r=>res=r),f=fx(Object.assign({d:Math.max(d,hitAt+.02),hit:hitAt,done:false,res},o)),up0=f.up;PEND.add(f);
    f.up=(ff,dt)=>{if(up0)up0(ff,dt);if(!ff.done&&ff.t>=ff.hit){ff.done=true;PEND.delete(ff);if(ff.vic!=null)QUIET[ff.vic]=now()+450;if(ff.onHit)ff.onHit(ff);res()}};return pr}
  function beamT(a,big,C,core){core=okc(core)||'#ffffff';
    return tl(.74,.24,{vic:1-a,dw:f=>{const O=ORG(a),T=TGT(a);if(!O||!T)return;const head=ease(f.t/.2),fade=f.t>.55?Math.max(0,1-(f.t-.55)/.19):1,x1=O[0]+(T[0]-O[0])*head,y1=O[1]+(T[1]-O[1])*head,w=(big?46:31)*(1+.14*Math.sin(f.t*80))*fade;
        c.lineCap='round';for(const[lw,cc,al]of[[w*2.5,C,.16],[w*1.45,C,.42],[w*.85,C,.85],[w*.4,core,1]]){c.globalAlpha=al*fade;c.strokeStyle=cc;c.lineWidth=lw;c.beginPath();c.moveTo(O[0],O[1]);c.lineTo(x1,y1);c.stroke()}
        glowAt(O[0],O[1],w*3.4,C,fade);if(head>=1)glowAt(x1,y1,w*4.8,C,fade)},
      up:(f,dt)=>{const O=ORG(a),T=TGT(a);if(!O||!T)return;const head=ease(f.t/.2);for(let i=rate(80*q,dt);i--;){const u=Math.random()*head;add({k:'s',x:O[0]+(T[0]-O[0])*u,y:O[1]+(T[1]-O[1])*u+rr(-14,14),vx:(T[0]-O[0])*rr(.8,1.6),vy:rr(-60,60),l:rr(.15,.3),s:rr(1.5,3),c:Math.random()<.5?C:'#ffffff',dr:3})}
        if(head>=1&&f.t<.6)sparks(T[0],T[1],rate(70,dt),C,{max:520,g:200})},
      onHit:()=>{const D=rect(1-a,.45);if(D)craterAt(1-a,big?70:45,C)}})}
  // esfera en la mano (Rasengan, Bijūdama, puño gigante…) que se lanza contra el rival
  function sphereT(a,big,C,v){const R0=(v==='fist'?56:big?46:38),dark=v==='dark',hitAt=.52;
    const pos=f=>{const O=ORG(a),T=TGT(a);if(!O||!T)return null;return f.t<.3?O:lerp(O,T,ease((f.t-.3)/(hitAt-.3)))};
    const rad=f=>f.t<.3?R0*ease(f.t/.3):f.t<hitAt?R0:R0*(1+(f.t-hitAt)*4.5),fade=f=>f.t<hitAt?1:Math.max(0,1-(f.t-hitAt)/.3);
    return tl(.85,hitAt,{vic:1-a,
      dws:dark?f=>{const p=pos(f);if(!p)return;c.globalAlpha=.92*fade(f);c.fillStyle='#07020f';c.beginPath();c.arc(p[0],p[1],rad(f),0,TAU);c.fill()}:null,
      dw:f=>{const p=pos(f);if(!p)return;const r=rad(f),al=fade(f);glowAt(p[0],p[1],r*5,C,.95*al);if(!dark)glowAt(p[0],p[1],r*2.3,'#ffffff',.9*al);
        c.globalAlpha=.85*al;c.strokeStyle=dark?C:'#ffffff';c.lineWidth=2.2;for(let i=0;i<3;i++){const a0=f.t*18+i*TAU/3;c.beginPath();c.arc(p[0],p[1],r*.72,a0,a0+1.6);c.stroke()}
        if(v==='shuriken')for(let i=0;i<4;i++){const a0=f.t*22+i*TAU/4,P0=[p[0]+Math.cos(a0)*r*.8,p[1]+Math.sin(a0)*r*.8];c.globalAlpha=.85*al;c.fillStyle='#e8fbff';c.beginPath();c.moveTo(P0[0],P0[1]);
          c.quadraticCurveTo(p[0]+Math.cos(a0+.55)*r*3,p[1]+Math.sin(a0+.55)*r*3,p[0]+Math.cos(a0+1)*r*3.7,p[1]+Math.sin(a0+1)*r*3.7);c.quadraticCurveTo(p[0]+Math.cos(a0+.25)*r*1.9,p[1]+Math.sin(a0+.25)*r*1.9,P0[0],P0[1]);c.fill()}},
      up:(f,dt)=>{const p=pos(f);if(!p||f.t>hitAt)return;for(let i=rate(40*q,dt);i--;){const an=rr(0,TAU),R=R0*rr(1.6,2.6);add({k:'s',x:p[0]+Math.cos(an)*R,y:p[1]+Math.sin(an)*R,vx:-Math.cos(an)*R*4+Math.sin(an)*R*6,vy:-Math.sin(an)*R*4-Math.cos(an)*R*6,l:.2,s:rr(1.4,2.6),c:Math.random()<.5?'#ffffff':C,dr:0})}},
      onHit:()=>{const T=TGT(a),D=rect(1-a,.45);if(T)boomAt(T[0],T[1],dark?'#b08cff':C,big?1.2:.9,D&&D.y+D.h*1.03,1-a)}})}
  // esfera gigante que se forma en el cielo y cae (Genkidama, Bola de la Muerte, meteoritos)
  function skyT(a,big,C){const hitAt=.85;
    const geo=f=>{const D=rect(1-a,.42);if(!D)return null;const Rm=Math.min(ch*.36,170),g=ease(f.t/.55),r=Rm*(.25+.75*g),x0=cw/2+(D.cx-cw/2)*.35,y0=-r*.15+ch*.08;
      if(f.t<.55)return {x:x0,y:y0,r};const u=ease((f.t-.55)/(hitAt-.55));return {x:x0+(D.cx-x0)*u,y:y0+(D.cy-y0)*u,r:f.t<hitAt?r:r*(1+(f.t-hitAt)*3)}};
    return tl(1.3,hitAt,{vic:1-a,dw:f=>{const g=geo(f);if(!g)return;const al=f.t>hitAt?Math.max(0,1-(f.t-hitAt)/.4):1;glowAt(g.x,g.y,g.r*3.2,C,.75*al);glowAt(g.x,g.y,g.r*2,C,.9*al);glowAt(g.x,g.y,g.r*1.1,'#ffffff',.7*al);
        c.globalAlpha=.45*al;c.strokeStyle='#ffffff';c.lineWidth=2;for(let i=0;i<4;i++){const a0=f.t*3+i*TAU/4;c.beginPath();c.arc(g.x,g.y,g.r*.62,a0,a0+1.1);c.stroke()}},
      up:(f,dt)=>{const g=geo(f);if(!g||f.t>.6)return;for(let i=rate(90*q,dt);i--;){const x=rr(0,cw),y=ch*rr(.72,1);add({k:'s',x,y,vx:(g.x-x)*rr(.9,1.3),vy:(g.y-y)*rr(.9,1.3),l:rr(.5,.8),s:rr(1.4,2.6),c:Math.random()<.25?'#ffffff':C,dr:0})}}, // la energía sube de todo el escenario
      onHit:()=>{const D=rect(1-a,.45);if(D){boomAt(D.cx,D.cy,C,2.1,D.y+D.h*1.03,1-a);flash('#ffffff',.6,.4)}}})}
  // Púrpura Hueco: Azul + Rojo se juntan y la esfera púrpura borra todo a su paso
  function purpleT(a){const hitAt=.66,dir=dirOf(a);
    const S=f=>{const O=ORG(a),T=TGT(a);if(!O||!T)return null;const blue=[O[0]+dir*10,O[1]-72],red=[O[0]+dir*10,O[1]+72];
      if(f.t<.32)return {ph:0,g:ease(f.t/.32),blue,red,O,T};if(f.t<.46){const u=ease((f.t-.32)/.14);return {ph:1,u,blue:lerp(blue,O,u),red:lerp(red,O,u),O,T}}
      const u=Math.min(1.7,(f.t-.46)/(hitAt-.46));return {ph:2,u,p:[O[0]+(T[0]-O[0])*u,O[1]+(T[1]-O[1])*u],O,T}};
    return tl(1.3,hitAt,{vic:1-a,
      dws:f=>{const k=S(f);if(!k||k.ph<2)return;c.globalAlpha=.62*Math.max(0,Math.min(1,1.25-(f.t-hitAt)/.55));c.strokeStyle='#04010a';c.lineCap='butt';c.lineWidth=124;c.beginPath();c.moveTo(k.O[0],k.O[1]);c.lineTo(k.p[0],k.p[1]);c.stroke()}, // el espacio queda borrado
      dw:f=>{const k=S(f);if(!k)return;
        if(k.ph<2){const r=k.ph?32:32*k.g;for(const[p,col]of[[k.blue,'#2a7bff'],[k.red,'#ff2a3a']]){glowAt(p[0],p[1],r*5.4,col,1);glowAt(p[0],p[1],r*2.2,col,1);glowAt(p[0],p[1],r*1.2,'#ffffff',.85);c.globalAlpha=.9;c.strokeStyle=col;c.lineWidth=3;
            for(let i=0;i<2;i++){const a0=f.t*16+i*Math.PI;c.beginPath();c.arc(p[0],p[1],r*1.25,a0,a0+1.8);c.stroke()}}
          if(k.ph===1&&k.u>.75)glowAt(k.O[0],k.O[1],1100*(k.u-.75),'#c27bff',1)}
        else{const r=68*(1+.08*Math.sin(f.t*60)),al=f.t>hitAt+.35?Math.max(0,1-(f.t-hitAt-.35)/.3):1,e=Math.max(0,1-(f.t-hitAt)/.6);glowAt(k.p[0],k.p[1],r*5,'#b13cff',al);glowAt(k.p[0],k.p[1],r*2.6,'#c86bff',al);glowAt(k.p[0],k.p[1],r*1.5,'#ffd1ff',al);glowAt(k.p[0],k.p[1],r*.8,'#ffffff',al);
          c.globalAlpha=.85*al;c.strokeStyle='#ffe6ff';c.lineWidth=3;for(let i=0;i<3;i++){const a0=-f.t*14+i*TAU/3;c.beginPath();c.arc(k.p[0],k.p[1],r*.7,a0,a0+1.4);c.stroke()}
          c.globalAlpha=.6*e;c.strokeStyle='#b13cff';c.lineWidth=4;c.beginPath();c.moveTo(k.O[0],k.O[1]-64);c.lineTo(k.p[0],k.p[1]-64);c.moveTo(k.O[0],k.O[1]+64);c.lineTo(k.p[0],k.p[1]+64);c.stroke()}},
      onHit:()=>{const D=rect(1-a,.45);if(D){boomAt(D.cx,D.cy,'#b13cff',1.5,D.y+D.h*1.03,1-a);flash('#e9c6ff',.5,.35)}}})}
  // media luna de energía (Getsuga Tenshō, cortes de espada, en cruz)
  function crescent(g,x,y,R,th,dir,rot){const N=18,pts=[];for(let i=0;i<=N;i++){const tt=-1+2*i/N,an=1.05*tt;pts.push([Math.cos(an)*R-R,Math.sin(an)*R])}
    for(let i=N;i>=0;i--){const tt=-1+2*i/N,an=1.05*tt,w=th*(1-tt*tt);pts.push([Math.cos(an)*(R-w)-R,Math.sin(an)*(R-w)])}
    const co=Math.cos(rot||0),si=Math.sin(rot||0);g.beginPath();pts.forEach(([px,py],i)=>{px*=dir;const X=x+px*co-py*si,Y=y+px*si+py*co;i?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath()}
  function slashT(a,big,C,v){const dark=v==='getsuga',cross=v==='cross',hitAt=.22,R=(big?1:.85)*Math.min(ch*.42,170),dir=dirOf(a),rots=cross?[-.6,.6]:[0];
    const pos=f=>{const O=ORG(a),T=TGT(a);if(!O||!T)return null;const u=Math.min(1.6,f.t/hitAt);return [O[0]+(T[0]-O[0])*u,O[1]+(T[1]-O[1])*u]},fd=f=>f.t>hitAt?Math.max(0,1-(f.t-hitAt)/.28):1;
    return tl(.52,hitAt,{vic:1-a,
      dws:dark?f=>{const p=pos(f);if(!p)return;c.globalAlpha=.95*fd(f);c.fillStyle='#050007';for(const r of rots){crescent(c,p[0],p[1],R,R*.34,dir,r);c.fill()}}:null,
      dw:f=>{const p=pos(f);if(!p)return;const al=fd(f);for(let k=3;k>=1;k--){const q2=pos({t:Math.max(0,f.t-k*.03)});if(q2)for(const r of rots){c.globalAlpha=.16*al*(1-k/4);c.fillStyle=C;crescent(c,q2[0],q2[1],R,R*.3,dir,r);c.fill()}} // estela
        for(const r of rots){c.globalAlpha=.32*al;c.fillStyle=C;crescent(c,p[0]+dir*6,p[1],R*1.1,R*.46,dir,r);c.fill();
        if(dark){c.globalAlpha=.95*al;c.strokeStyle=C;c.lineWidth=4;crescent(c,p[0],p[1],R,R*.34,dir,r);c.stroke()}
        else{c.globalAlpha=.9*al;c.fillStyle=C;crescent(c,p[0],p[1],R,R*.3,dir,r);c.fill();c.globalAlpha=al;c.fillStyle='#ffffff';crescent(c,p[0],p[1],R*.97,R*.12,dir,r);c.fill()}}},
      onHit:()=>{const D=rect(1-a,.45);if(!D)return;for(let i=0;i<(cross?2:1);i++){const an=(cross?(i?.75:-.75):rr(-.4,.4))+Math.PI/2,L=D.h*1.15;slashLine(D.cx-Math.cos(an)*L/2,D.cy-Math.sin(an)*L/2,D.cx+Math.cos(an)*L/2,D.cy+Math.sin(an)*L/2,C,.32)}
        sparks(D.cx,D.cy,30,C,{max:700});flare(D.cx,D.cy,170,C,.25);craterAt(1-a,big?60:40,C)}})}
  // Chidori / Raikiri: chisporroteo en la mano y relámpagos que atraviesan al rival
  function lightningT(a,big,C,v){const fl=v==='flash',hitAt=fl?.12:.3;
    return tl(.62,hitAt,{vic:1-a,
      up:(f,dt)=>{const O=ORG(a),T=TGT(a);if(!O||!T)return;
        if(f.t<hitAt&&!fl&&Math.random()<dt*42){const an=rr(0,TAU),L=rr(20,48);bolt(O[0],O[1],O[0]+Math.cos(an)*L,O[1]+Math.sin(an)*L,C,.07,.5)}
        if(f.t>=hitAt-.06&&f.t<hitAt+.2&&Math.random()<dt*30)bolt(fl?O[0]-dirOf(a)*120:O[0],O[1],T[0]+dirOf(a)*(fl?160:0),T[1]+rr(-20,20),C,.09,fl?.12:.22)},
      dw:f=>{const O=ORG(a);if(O&&f.t<hitAt)glowAt(O[0],O[1],60+130*f.t/hitAt,C,.9)},
      onHit:()=>{const T=TGT(a);if(!T)return;for(let i=0;i<7;i++){const an=rr(0,TAU),L=rr(60,170);bolt(T[0],T[1],T[0]+Math.cos(an)*L,T[1]+Math.sin(an)*L,C,.25,.45)}flare(T[0],T[1],220,C,.3);sparks(T[0],T[1],30,C,{max:700});craterAt(1-a,45,C)}})}
  // fuego: chorro de llamas, la flecha de Fuga o las llamas negras de Amaterasu
  function fireT(a,big,C,v){
    if(v==='black')return tl(1.1,.25,{vic:1-a,up:(f,dt)=>{const D=rect(1-a,.45);if(!D||f.t<.05)return;for(let i=rate(90*q,dt);i--;)add({k:'m',x:D.x+rr(0,D.w),y:D.y+D.h*rr(.2,1),vx:rr(-20,20),vy:-rr(80,200),l:rr(.4,.8),s:rr(30,60),c:'#0d0016',a:.85})}});
    if(v==='arrow'){const hitAt=.5,pos=f=>{const O=ORG(a),T=TGT(a);if(!O||!T)return null;return f.t<.32?[O,0]:[lerp(O,T,ease((f.t-.32)/(hitAt-.32))),1]};
      return tl(1.05,hitAt,{vic:1-a,dw:f=>{const r=pos(f);if(!r||f.t>hitAt)return;const p=r[0],dir=dirOf(a),L=r[1]?130:60+80*f.t/.32;
          c.globalAlpha=1;c.strokeStyle='#ffe08a';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(p[0]-dir*L,p[1]);c.lineTo(p[0]+dir*18,p[1]);c.stroke();
          c.fillStyle='#fff6d0';c.beginPath();c.moveTo(p[0]+dir*36,p[1]);c.lineTo(p[0]+dir*6,p[1]-15);c.lineTo(p[0]+dir*6,p[1]+15);c.closePath();c.fill();glowAt(p[0],p[1],150,C,.9)},
        up:(f,dt)=>{const r=pos(f);if(!r||f.t>hitAt)return;const p=r[0];for(let i=rate(120*q,dt);i--;)add({k:'g',x:p[0]-dirOf(a)*rr(0,90),y:p[1]+rr(-12,12),vx:-dirOf(a)*rr(40,160),vy:-rr(30,140),l:rr(.25,.5),s:rr(14,30),c:Math.random()<.4?'#ffe08a':C,dr:1.6,g:-160,shr:1})},
        onHit:()=>{const D=rect(1-a,.45);if(D){boomAt(D.cx,D.cy,C,1.9,D.y+D.h*1.03,1-a);flash('#ffb066',.55,.4)}}})}
    const hitAt=.28;return tl(.85,hitAt,{vic:1-a,
      up:(f,dt)=>{const O=ORG(a),T=TGT(a);if(!O||!T)return;
        if(f.t<.5)for(let i=rate(220*q,dt);i--;){const sp=rr(.9,1.25)/.28;add({k:'g',x:O[0],y:O[1]+rr(-8,8),vx:(T[0]-O[0])*sp+rr(-40,40),vy:(T[1]-O[1])*sp+rr(-90,90),l:rr(.22,.38),s:rr(16,34)*(big?1.3:1),c:Math.random()<.35?'#ffe08a':C,dr:.8,g:-120,grow:2.2})}
        const D=rect(1-a,.45);if(D&&f.t>hitAt&&f.t<.8)for(let i=rate(60*q,dt);i--;)add({k:'g',x:D.x+rr(0,D.w),y:D.y+D.h*rr(.3,1),vx:rr(-30,30),vy:-rr(80,220),l:rr(.3,.6),s:rr(18,34),c:Math.random()<.3?'#ffe08a':C,dr:1.4,g:-80,shr:1})},
      onHit:()=>{const T=TGT(a);if(T){flare(T[0],T[1],260,C,.35);sparks(T[0],T[1],26,'#ffe08a',{max:600});craterAt(1-a,50,C)}}})}
  // agua (o arena): una ola que serpentea hasta el rival y revienta
  function waterT(a,big,C,v){const sand=v==='sand',hitAt=.36;
    return tl(.9,hitAt,{vic:1-a,up:(f,dt)=>{const O=ORG(a),T=TGT(a);if(!O||!T||f.t>.45)return;for(let i=rate(200*q,dt);i--;)add({k:sand?'sd':'w',ox:O[0],oy:O[1]+rr(-10,10),tx:T[0],ty:T[1],u:0,sp:rr(2.6,3.4),amp:rr(30,62)*(Math.random()<.5?1:-1),ph:rr(0,TAU),x:O[0],y:O[1],l:rr(.4,.55),s:sand?rr(3,6):rr(8,16),c:sand?(Math.random()<.5?'#d8b26a':'#a9854a'):(Math.random()<.4?'#ffffff':C)})},
      onHit:()=>{const T=TGT(a);if(!T)return;for(let i=0;i<40*q;i++){const an=-Math.PI/2+rr(-1.4,1.4),sp=rr(150,520);add({k:sand?'sd':'g',x:T[0],y:T[1],vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,l:rr(.4,.9),s:sand?rr(3,6):rr(6,13),c:sand?'#c9a35e':(Math.random()<.5?'#ffffff':C),dr:.8,g:1100})}
        if(!sand)ring(T[0],T[1],140,C,.4,4);for(let i=0;i<8*q;i++)add({k:'m',x:T[0],y:T[1],vx:rr(-80,80),vy:-rr(10,60),l:rr(.6,1),s:rr(50,90),c:sand?'#6b5534':'#9fd0ff',a:.35})}})}
  // ráfaga de golpes (Ora Ora, Muda Muda, Golpes Normales Consecutivos…)
  function barrageT(a,big,C,o,name){const hitAt=.62,wd=/ora/i.test(name)?'ORA':/muda/i.test(name)?'MUDA':/dora/i.test(name)?'DORA':'';let nx=0;
    return tl(.85,hitAt,{vic:1-a,up:(f,dt)=>{if(f.t<.05||f.t>hitAt||f.t<nx)return;nx=f.t+.045;const D=rect(1-a,.42);if(!D)return;const x=D.cx-dirOf(a)*D.w*rr(-.1,.4),y=D.y+D.h*rr(.15,.75);
        sparks(x,y,8,C,{ang:dirOf(a)>0?0:Math.PI,max:500,life:.25});flare(x,y,rr(70,110),C,.14);if(wd&&Math.random()<.55)word(wd,D.cx+rr(-D.w*.9,D.w*.9),D.y+D.h*rr(.05,.9),rr(24,38),C);if(o&&o.snd)o.snd()},
      onHit:()=>{const D=rect(1-a,.42);if(D){flare(D.cx,D.cy,230,C,.3);sparks(D.cx,D.cy,36,C,{max:800});craterAt(1-a,45,C)}}})}
  // nube de piezas que vuela en curva y envuelve al rival (pétalos, sangre, sombras, papel, hielo, agujas…)
  const SW={petal:['#ff9ec4','#ffd6e6'],blood:['#d10a2a','#ff4d6d'],shadow:['#0a0610','#2a1a40'],paper:['#f3efe0','#ffffff'],ice:['#bfefff','#ffffff'],needle:['#e8e8e8','#ffffff'],flower:['#7dff9b','#ffb3d9']};
  function swarmT(a,big,C,v){const hitAt=.45,cl=SW[v]||[C,'#ffffff'];
    return tl(1,hitAt,{vic:1-a,up:(f,dt)=>{const O=ORG(a),T=TGT(a);if(!O||!T||f.t>.5)return;for(let i=rate(330*q,dt);i--;){const mid=[(O[0]+T[0])/2+rr(-60,60),(O[1]+T[1])/2-rr(60,150)];
        add({k:'sw',x:O[0],y:O[1],p0:[O[0]+rr(-20,20),O[1]+rr(-30,30)],p1:mid,p2:[T[0]+rr(-30,30),T[1]+rr(-50,50)],tx:1,u:0,sp:rr(2.4,3.6),l:rr(.8,1.2),s:rr(4,9)*(v==='paper'?1.3:1),rot:rr(0,TAU),spin:rr(-10,10),c:Math.random()<.6?cl[0]:cl[1],sty:v||'dot'})}},
      onHit:()=>{const T=TGT(a);if(T){flare(T[0],T[1],v==='shadow'||v==='blood'?120:200,cl[0],.3);sparks(T[0],T[1],20,cl[0],{max:500})}}})}
  function swarmPiece(p){const z=p.s;c.save();c.translate(p.x,p.y);c.rotate(p.rot||0);c.fillStyle=p.c;
    if(p.sty==='petal'){c.beginPath();c.ellipse(0,0,z,z*.55,0,0,TAU);c.fill()}else if(p.sty==='paper')c.fillRect(-z,-z*.7,z*2,z*1.4);
    else if(p.sty==='ice'||p.sty==='needle'){c.beginPath();c.moveTo(z*1.9,0);c.lineTo(-z,-z*.35);c.lineTo(-z,z*.35);c.closePath();c.fill()}else{c.beginPath();c.arc(0,0,z*.7,0,TAU);c.fill()}c.restore()}
  // ondas de choque: Puñetazo Serio, Shinra Tensei / Haki, Gura Gura
  function crackStar(x,y,R){const L=[];for(let i=0;i<9;i++){let a=i/9*TAU+rr(-.2,.2),px=x,py=y;const pts=[[px,py]];for(let k=0;k<4;k++){a+=rr(-.35,.35);const d=R*rr(.2,.32);px+=Math.cos(a)*d;py+=Math.sin(a)*d;pts.push([px,py]);
      if(Math.random()<.35){const b2=a+rr(.6,1.1)*(Math.random()<.5?1:-1);L.push([[px,py],[px+Math.cos(b2)*d*.7,py+Math.sin(b2)*d*.7]])}}L.push(pts)}
    for(const rf of[.35,.7]){const rg=[];for(let i=0;i<=9;i++){const a=i/9*TAU;rg.push([x+Math.cos(a)*R*rf*rr(.85,1.1),y+Math.sin(a)*R*rf*rr(.85,1.1)])}L.push(rg)}return L}
  function shockT(a,big,C,v){
    if(v==='serious')return tl(.9,.12,{vic:1-a,dw:f=>{const D=rect(1-a,.45);if(!D)return;const T=f.t/.9,h=Math.max(2,44*(1-T)),al=Math.max(0,1-T*1.4);c.globalAlpha=al;c.fillStyle='#ffffff';c.fillRect(0,D.cy-h/2,cw,h);glowAt(D.cx,D.cy,520*(1-T*.5),'#fff3c4',al*.8)},
      onHit:()=>{const D=rect(1-a,.45);if(!D)return;flash('#ffffff',.9,.45);boomAt(D.cx,D.cy,'#ffd23f',2.2,D.y+D.h*1.03,1-a);for(const p of P)if(p.k!=='px'&&p.vx!=null)p.vx+=(p.x>D.cx?1:-1)*900}}); // el puñetazo serio barre hasta el humo
    if(v==='gura'){let cs=null;return tl(.95,.4,{vic:1-a,dw:f=>{const O=ORG(a);if(!O)return;const x=O[0]+dirOf(a)*34;if(!cs)cs=crackStar(x,O[1],big?115:85);const al=f.t<.7?1:Math.max(0,1-(f.t-.7)/.25);
        c.globalAlpha=al;c.strokeStyle='#e8f6ff';c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';for(const l of cs){c.beginPath();l.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke()}glowAt(x,O[1],190,'#cfe9ff',.5*al)},
      onHit:()=>{const D=rect(1-a,.45);if(D)boomAt(D.cx,D.cy,'#cfe9ff',1.4,D.y+D.h*1.03,1-a)}})}
    return tl(.75,.28,{vic:1-a,dw:f=>{const A=rect(a,.45),D=rect(1-a,.45);if(!A||!D)return;const reach=Math.abs(D.cx-A.cx)*1.15,r=Math.max(1,reach*ease(f.t/.28*.9)*(f.t>.28?1+(f.t-.28)*.6:1)),al=Math.max(0,1-f.t/.75);
        const g=c.createRadialGradient(A.cx,A.cy,r*.75,A.cx,A.cy,r);g.addColorStop(0,rgba(C,0));g.addColorStop(.85,rgba(C,.35*al));g.addColorStop(1,rgba('#ffffff',.6*al));c.globalAlpha=1;c.fillStyle=g;c.beginPath();c.arc(A.cx,A.cy,r,0,TAU);c.fill()},
      onHit:()=>{const D=rect(1-a,.45);if(D){sparks(D.cx,D.cy,30,C,{ang:dirOf(a)>0?0:Math.PI,max:800});flare(D.cx,D.cy,200,C,.3);dust(D.cx,D.y+D.h,10,dirOf(a))}}})}
  // agujero negro (Chibaku Tensei, Kamui, Vacío Infinito, gravedad…): lo traga todo y revienta
  function vortexT(a,big,C,v){const hitAt=.7,cb=v==='chibaku',ctr=()=>{const D=rect(1-a,.45);return D?[D.cx,D.cy-(cb?D.h*.6:0)]:null},rad=f=>(cb?42:28)*ease(f.t/.4);
    return tl(1.1,hitAt,{vic:1-a,
      dws:f=>{const p=ctr();if(!p)return;const r=rad(f)*(f.t>hitAt?Math.max(0,1-(f.t-hitAt)/.25):1);c.globalAlpha=.95;c.fillStyle='#030008';c.beginPath();c.arc(p[0],p[1],r,0,TAU);c.fill()},
      dw:f=>{const p=ctr();if(!p)return;const r=rad(f),al=f.t>hitAt?Math.max(0,1-(f.t-hitAt)/.3):1;c.globalAlpha=.85*al;c.strokeStyle=C;c.lineWidth=3;c.beginPath();c.arc(p[0],p[1],r+2,0,TAU);c.stroke();glowAt(p[0],p[1],r*4,C,.5*al);
        c.lineWidth=2;for(let i=0;i<3;i++){const a0=-f.t*9+i*TAU/3;c.globalAlpha=.45*al;c.beginPath();for(let k=0;k<=24;k++){const tt=k/24,an=a0+tt*3.2,rd=r*1.2+tt*r*3.2,x=p[0]+Math.cos(an)*rd,y=p[1]+Math.sin(an)*rd*.55;k?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}},
      up:(f,dt)=>{const p=ctr();if(!p||f.t>hitAt)return;for(let i=rate(60*q,dt);i--;)add({k:'o',ox:p[0],oy:p[1],a:rr(0,TAU),rad:rr(120,260),om:rr(4,7),vr:-rr(200,380),l:rr(.4,.7),s:rr(5,10),c:Math.random()<.5?'#ffffff':C});
        if(cb)for(let i=rate(14*q,dt);i--;)add({k:'rk',x:rr(0,cw),y:ch*rr(.85,.95),vx:0,vy:0,dr:2,l:rr(.6,.9),s:rr(5,12),rot:rr(0,TAU),vr:rr(-3,3),age:0,hov:9,fl:ch,sh:rockShape(),c:C,to:p})},
      onHit:()=>{const p=ctr(),D=rect(1-a,.45);if(p)boomAt(p[0],p[1],C,1.3,D&&D.y+D.h*1.03,1-a)}})}
  // Destello Negro como técnica: chispas negras con borde rojo
  function bflashT(a,big,C){return tl(.4,.14,{vic:1-a,onHit:()=>{const D=rect(1-a,.42);if(!D)return;for(let i=0;i<10;i++){const an=rr(0,TAU),L=rr(60,180);bolt(D.cx,D.cy,D.cx+Math.cos(an)*L,D.cy+Math.sin(an)*L,'#ff1f3d',.32,.45,i<6)}flare(D.cx,D.cy,200,'#ff1f3d',.3);craterAt(1-a,50,'#ff1f3d')}})}
  // de nombre de técnica (en inglés) a animación. Lo que no encaja aquí sale como rayo de energía.
  const ARCH=[[/hollow purple/i,'purple'],
    [/spirit bomb|genkidama/i,'sky','','#a8e0ff'],[/death ball/i,'sky','','#ff7a2e'],[/planetary|maximum: meteor|meteor pull|meteoric|star rage/i,'sky','','#ff8a3d'],
    [/chibaku/i,'vortex','chibaku'],[/limbo|black hole|singularity|gravity|unlimited void|kamui|sphere of destruction|black moon|ominous nebula|horizon of the captivating|hakai|erase|toll of the gate|uzumaki|tornado|heaven/i,'vortex'],
    [/rasenshuriken/i,'sphere','shuriken','#9fe6ff'],[/rasengan/i,'sphere','','#7fd8ff'],[/tailed beast bomb|truth-seeking/i,'sphere','dark','#b08cff'],[/supernova|neutrino|big bang|cruel sun|photon|psychic explosion|sun and moon|nen orbs|detachment/i,'sphere'],
    [/black flash/i,'bflash','','#ff1f3d'],
    [/serious punch/i,'shock','serious','#ffd23f'],[/warudo/i,'shock','','#ffd23f'],[/shinra|haki|kamusari|blast away|don't move|authority|chrono|time recovery/i,'shock'],[/gura|kaishin/i,'shock','gura','#cfe9ff'],
    [/kamehameha|final flash|galick|cannon|beam|makankosappo|hellzone|gamma ray|varis|portal|fragments of light|creation|divine judgment|breath|taih|granite|finger/i,'beam'],
    [/getsuga/i,'slash','getsuga','#ff1f3d'],[/shrine|dismantle|cleave/i,'slash','cross','#ff1f3d'],[/cross|sanzen|asura/i,'slash','cross'],
    [/thunderclap|honoikazuchi/i,'lightning','flash','#ffd23f'],[/chidori|raikiri|godspeed|thunder|lightning|kirin|mythical beast|indra|zeus breeze|mj.lnir|geirr/i,'lightning'],
    [/slash|sword|blade|katana|ninth form|tiger|nozarashi|kend|cut|fang|dragon slayer|split soul|spinning|kusanagi|totsuka|executioner|destroyer|divider|yoru|spear|playful cloud|bokken|eight branches|sky eater|extermination|knife|zabimaru|samehada|ratio|axe|staff/i,'slash'],
    [/amaterasu/i,'fire','black'],[/fuga/i,'fire','arrow','#ff6a00'],[/fire|flame|hiken|entei|ifrit|diable|jambe|snap|alchemy|hinokami|blaze|purgatory|leo rugiens|karura|c0|c4|explosion|volcan|iron mountain|incinerat|rising sun|oil|killer queen|bites the dust|blast/i,'fire'],
    [/sand/i,'water','sand'],[/water|shark|sea dragon|dead calm|flux|tsunami|seaquake|surface|dragon|storm|wind/i,'water'],
    [/ora|muda|dora|consecutive|rapid|barrage|machine gun|gatling|rampage|hundred|chainsaw|compass|annihilation|projection|cyclotron|s.senju/i,'barrage'],
    [/senbonzakura|petal/i,'swarm','petal'],[/blood|piercing|whip|kagune|centipede|kakuja/i,'swarm','blood'],[/shadow|arise|devour|chimera|dog|bird/i,'swarm','shadow'],[/paper/i,'swarm','paper'],
    [/ice|frost|snow/i,'swarm','ice'],[/needle|spike|bones|resonance|hairpin/i,'swarm','needle'],[/bud|flower|beelzebub|insect|swarm/i,'swarm','flower'],
    [/punch|fist|king kong|bajrang|kick|impact|adamas|stomp|smash|liger|lariat|jajanken|ogre|heavenly foot|elephant|night guy|gun|roller|charge|hand|rock/i,'sphere','fist']];
  const arche=n=>{for(const r of ARCH)if(r[0].test(n))return {ar:r[1],v:r[2]||'',col:r[3]||null};return {ar:'beam',v:'',col:null,def:1}}; // def: sin animación propia (el 3D la adapta al estilo de quien la usa)

  /* ---- actualizar y dibujar ---- */
  function upd(dt){
    for(let i=P.length-1;i>=0;i--){const p=P[i];
      if(p.dl>0){p.dl-=dt;continue}
      p.l-=dt;if(p.l<=0){P[i]=P[P.length-1];P.pop();continue}
      if(p.spin)p.rot+=p.spin*dt;
      if(p.k==='o'){p.a+=p.om*dt;p.rad=Math.max(2,p.rad+p.vr*dt);p.x=p.ox+Math.cos(p.a)*p.rad;p.y=p.oy+Math.sin(p.a)*p.rad*.5;continue}
      if(p.tx!=null){p.u+=p.sp*dt;const u=Math.min(1,p.u);
        if(p.p1){const v=1-u;p.x=v*v*p.p0[0]+2*v*u*p.p1[0]+u*u*p.p2[0];p.y=v*v*p.p0[1]+2*v*u*p.p1[1]+u*u*p.p2[1]}else{p.x=p.ox+(p.tx-p.ox)*u;p.y=p.oy+(p.ty-p.oy)*u+Math.sin(u*TAU+p.ph)*p.amp*(1-u*.6)}
        if(p.u>=1){if(p.k==='sw'){const e=p.p2;p.k='o';p.ox=e[0];p.oy=e[1];p.a=Math.atan2(p.y-e[1],p.x-e[0]);p.rad=rr(14,46);p.om=rr(5,9)*(Math.random()<.5?1:-1);p.vr=rr(-10,20)}else{p.vx=rr(-80,80);p.vy=rr(-120,40)}p.tx=null;p.p1=null}continue}
      const k=Math.exp(-(p.dr==null?1.8:p.dr)*dt);p.vx*=k;p.vy*=k;
      if(p.k==='rk'){p.age+=dt;if(p.to){p.vx+=(p.to[0]-p.x)*6*dt;p.vy+=(p.to[1]-p.y)*6*dt}else if(p.age<p.hov)p.vy+=Math.sin(p.age*5+p.rot)*18*dt;else p.vy+=1500*dt;
        p.rot+=p.vr*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(!p.to&&p.age>p.hov&&p.y>p.fl){p.y=p.fl;p.vy*=-.3;p.vx*=.5}continue}
      p.vy+=(p.g||0)*dt;if(p.k==='px'){p.vx+=p.wx*dt;p.vy+=Math.sin(p.l*7+p.ph)*40*dt}
      p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.k==='d'){p.rot+=p.vr*dt;if(p.y>p.fl){p.y=p.fl;p.vy*=-.35;p.vx*=.6}}}
    for(let i=F.length-1;i>=0;i--){const f=F[i];f.t+=dt;if(f.up)f.up(f,dt);if(f.t>=f.d){F.splice(i,1);if(f.res&&!f.done){f.done=true;PEND.delete(f);f.res()}}}
    for(let i=CK.length-1;i>=0;i--){CK[i].t+=dt;if(CK[i].t>=CK[i].d)CK.splice(i,1)}
    for(const A of AU)A.boost*=Math.exp(-dt*1.2);
  }
  function draw(){
    c.setTransform(dpr,0,0,dpr,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.clearRect(0,0,cw,ch);
    for(const f of F)if(f.dws){c.globalAlpha=1;f.dws(f)}
    for(const p of P){if(p.dl>0)continue;const t=p.l/p.m;
      if(p.sty){c.globalAlpha=Math.min(1,t*2.5);swarmPiece(p)}
      else if(p.k==='m'){c.globalAlpha=Math.min(1,t*1.5,(1-t)*6+.15)*(p.a||.4);const z=p.s*(1+(1-t)*1.6);c.drawImage(smk(p.c),p.x-z/2,p.y-z/2,z,z)}
      else if(p.k==='px'||p.k==='sd'){c.globalAlpha=Math.min(1,t*1.8);c.fillStyle=p.c;const z=p.s*(.45+.55*t);c.fillRect(p.x,p.y,z,z)}
      else if(p.k==='d'||p.k==='rk'){c.globalAlpha=Math.min(1,t*3);const co=Math.cos(p.rot)*dpr,si=Math.sin(p.rot)*dpr;c.setTransform(co,si,-si,co,p.x*dpr,p.y*dpr);
        if(p.sh){c.fillStyle='#2b2633';c.beginPath();p.sh.forEach((v,i)=>{const a=i/p.sh.length*TAU,x=Math.cos(a)*p.s*v,y=Math.sin(a)*p.s*v*.8;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath();c.fill();
          c.strokeStyle=rgba(okc(p.c)||'#ffffff',.6);c.lineWidth=1.5;c.beginPath();c.moveTo(-p.s*.7,-p.s*.45);c.lineTo(p.s*.6,-p.s*.55);c.stroke()}
        else{c.fillStyle=p.c;c.fillRect(-p.s/2,-p.s*.35,p.s,p.s*.7)}c.setTransform(dpr,0,0,dpr,0,0)}}
    c.globalCompositeOperation='lighter';
    for(const f of F)if(f.dw){c.globalAlpha=1;f.dw(f)}
    for(const p of P){if(p.dl>0||p.sty)continue;const t=p.l/p.m;
      if(p.k==='s'){c.globalAlpha=Math.min(1,t*2);c.strokeStyle=p.c;c.lineWidth=p.s*(.4+.6*t);c.lineCap='round';c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.028,p.y-p.vy*.028);c.stroke()}
      else if(p.k==='g'||p.k==='o'||p.k==='w'){const z=p.grow?p.s*(1+(1-t)*p.grow):p.shr?p.s*(.3+.7*t):p.s;c.globalAlpha=Math.min(1,t*2.2)*(p.al||1);c.drawImage(spr(p.c),p.x-z/2,p.y-z/2,z,z)}}
    c.globalAlpha=1;c.globalCompositeOperation='source-over'}
  function stop(){on=false;c=null;b=null;P.length=0;F.length=0;CK.length=0;clash=null;PEND.forEach(f=>{f.done=true;f.res()});PEND.clear()}
  function loop(){
    if(!on)return;
    if(!cv.isConnected||!cv.offsetParent){stop();return} // el escenario ya no está o está oculto
    requestAnimationFrame(loop);
    const t=now(),dt=Math.min(.05,(t-last)/1000);last=t;
    if(dt>.03){if(++lagN>40){q=Math.max(.35,q*.75);lagN=0}}else{lagN=Math.max(0,lagN-1);if(dt<.02&&++okN>240&&!RM){q=Math.min(1,q*1.1);okN=0}} // calidad automática
    if(++frame%30===1)fit();sync();
    const sp=st.classList.contains('tstop')?0:t<stopT?.04:t<slowT?slowS:1,d=dt*sp; // el tiempo detenido lo congela todo en el aire
    TT+=d;scanPower();upd(d);draw();if(b)drawBack(d);
  }
  const live=()=>{if(!on)return false;sync();return true};

  /* ---- lo que llama el combate ---- */
  return {
    start(stage){stop();if(!RAF||!stage||!stage.querySelector)return;cv=stage.querySelector('.ab-cv');bk=stage.querySelector('.ab-bk');
      try{c=cv&&cv.getContext?cv.getContext('2d'):null;b=bk&&bk.getContext?bk.getContext('2d'):null}catch(e){c=null}if(!c){cv=null;return}if(!b)bk=null;
      st=stage;stage.classList.add('vfx');q=RM?.4:1;sc=null;s=null;dom=0;AU.forEach(A=>{A.boost=0;A.prev='';A.card='';A.trail=0;A.tr.length=0});KN[0]=KN[1]=null;
      if(bk){bk.width=bk.height=1}fit();sync();last=now();on=true;requestAnimationFrame(loop)},
    enter(p){if(KN[p]){KN[p].cancel();KN[p]=null}if(!on)return;setTimeout(()=>{if(!live())return;const A=rect(p,.5);if(!A)return;const fy=A.y+A.h*1.02;craterAt(p,A.w*.75,EL(p).c);dust(A.cx-A.w*.2,fy,8,-1);dust(A.cx+A.w*.2,fy,8,1);chips(A.cx,fy-6,8,fy)},380)},
    dash(p){if(on)AU[p].trail=now()+260},
    arche,
    charge(a){if(!live())return;AU[a].boost=Math.max(AU[a].boost,1);const A=rect(a,.5);if(A){const fy=A.y+A.h*1.02;dust(A.cx-A.w*.25,fy,5,-1);dust(A.cx+A.w*.25,fy,5,1)}},
    hit(d,big,col){if(!live())return;const D=rect(d,.42);if(!D)return;const e=EL(1-d),C=okc(col)||e.c,dir=sideOf(d)?1:-1,x=D.cx-dir*D.w*.16,y=D.cy;
      if(now()<QUIET[d]){flare(x,y,big?120:80,C,.18);return} // la técnica ya dibujó su impacto
      sparks(x,y,big?40:16,C,{ang:dir>0?0:Math.PI,max:big?950:620,up:120,size:big?4.6:3});flare(x,y,big?210:110,C,big?.32:.2);ring(x,y,big?170:90,C,big?.45:.32,big?5:3);
      if(big){chips(x,y,8,D.y+D.h*1.04);for(let i=0;i<5*q;i++)add({k:'m',x,y,vx:rr(-60,60),vy:rr(-80,-10),l:rr(.6,1.1),s:rr(50,90),c:'#3a3344',a:.45});craterAt(d,45,C);stopT=now()+70}}, // hit-stop: un instante congelado
    boom(p,col,k){if(!live()||now()<QUIET[p])return;const D=rect(p,.45);if(D)boomAt(D.cx,D.cy,okc(col)||EL(1-p).c,k||1,D.y+D.h*1.03,p)},
    beam(a,big,col){if(!live())return;const e=EL(a);beamT(a,big,okc(col)||e.c,e.c2)},
    tech(a,name,big,col,o){if(!live()||!rect(a,.42)||!rect(1-a,.42))return null;const e=EL(a),k=arche(String(name||'')),C=okc(col)||k.col||e.c;
      switch(k.ar){case 'purple':return purpleT(a);case 'sky':return skyT(a,big,C);case 'vortex':return vortexT(a,big,C,k.v);case 'sphere':return sphereT(a,big,C,k.v);case 'bflash':return bflashT(a,big,C);
        case 'shock':return shockT(a,big,C,k.v);case 'slash':return slashT(a,big,C,k.v);case 'lightning':return lightningT(a,big,C,k.v);case 'fire':return fireT(a,big,C,k.v);
        case 'water':return waterT(a,big,C,k.v);case 'barrage':return barrageT(a,big,C,o,String(name||''));case 'swarm':return swarmT(a,big,C,k.v);default:return beamT(a,big,C,e.c2)}},
    // retroceso: lv 1 = golpe fuerte (vuelve a su sitio) · lv 2 = sale despedido y se queda tirado hasta desintegrarse
    knock(d,lv){if(!live()||!lv)return;const f=document.getElementById('abf'+d),R=rect(d,.5);if(!f||!f.animate||!R)return;const dir=sideOf(d)?1:-1,room=sideOf(d)?cw-(R.x+R.w):R.x,big=lv>1,dist=Math.max(18,Math.min(room-4,big?150:90)),T=big?1100:760;
      if(KN[d])KN[d].cancel();const o={transformOrigin:'50% 100%'};
      const kf=big?[{transform:'none'},{transform:`translate(${dir*dist*.7}px,-48px) rotate(${dir*20}deg) scale(.95)`,offset:.3,easing:'ease-in'},{transform:`translate(${dir*dist}px,6px) rotate(${dir*12}deg) scale(.92)`,offset:.5,easing:'ease-out'},{transform:`translate(${dir*dist}px,6px) rotate(${dir*12}deg) scale(.92)`}]
        :[{transform:'none'},{transform:`translate(${dir*dist}px,-10px) rotate(${dir*6}deg)`,offset:.28,easing:'ease-out'},{transform:`translate(${dir*dist}px,0) rotate(${dir*3}deg)`,offset:.5,easing:'ease-in-out'},{transform:'none'}];
      KN[d]=f.animate(kf.map(k=>Object.assign(k,o)),{duration:T,fill:big?'forwards':'none'});
      setTimeout(()=>{if(!live())return;const r=rect(d,.5);if(!r)return;const gy=r.y+r.h;craterAt(d,big?78:46,EL(1-d).c);dust(r.cx,gy,big?12:7,dir);chips(r.cx,gy-6,big?10:5,gy);if(big)stopT=now()+90},T*(big?.5:.28))},
    // choque: cada rayo de su color (vivo y distinto del otro), más grueso cuanto más domina; devuelve los dos colores para la barra del choque
    clash(){if(!live())return null;const K=clashCols(EL(0).c,EL(1).c,pcol(0),pcol(1));clash={x:.5,tx:.5,c:K,hi:K.map(k=>liteHex(k,.45)),sg:[0,0]};
      const pos=()=>{const A=rect(0,.42),B=rect(1,.42);return A&&B&&clash?{A,B,x:A.cx+(B.cx-A.cx)*clash.x,y:A.cy+(B.cy-A.cy)*clash.x}:null};
      fx({d:8,up:(f,dt)=>{if(!clash){f.t=f.d;return}clash.x+=(clash.tx-clash.x)*Math.min(1,dt*9);clash.sg[0]=Math.max(0,clash.sg[0]-dt*2.6);clash.sg[1]=Math.max(0,clash.sg[1]-dt*2.6);const p=pos();if(!p)return;
          sparks(p.x,p.y,rate(70,dt),clash.c[Math.random()<clash.x?0:1],{max:520,g:200,life:.3})},
        dw:f=>{const p=pos();if(!p)return;c.lineCap='round';
          for(const sd of[0,1]){const A=sd?p.B:p.A,cc=clash.c[sd],sh=sd?1-clash.x:clash.x,w=30*(.5+1.05*sh)*(1+.5*clash.sg[sd])*(1+.08*Math.sin(f.t*60+sd*2));
            for(const[lw,col,al]of[[w*2.2,cc,.16],[w*1.2,cc,.55],[w*.7,cc,.95],[w*.3,clash.hi[sd],1]]){c.globalAlpha=al;c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.moveTo(A.cx,A.cy);c.lineTo(p.x,p.y);c.stroke()}}
          const z=120*(1+.15*Math.sin(f.t*50));glowAt(p.x-26,p.y,z*(.55+clash.x),clash.c[0],.9);glowAt(p.x+26,p.y,z*(1.55-clash.x),clash.c[1],.9);glowAt(p.x,p.y,z*.5,clash.c[clash.x>=.5?0:1],1)}});
      return K},
    clashX(x){if(!clash)return;x=Math.max(.06,Math.min(.94,x));if(x===clash.tx)return;const w=x>clash.tx?0:1;clash.tx=x;clash.sg[w]=1;
      const A=rect(0,.42),B=rect(1,.42);if(A&&B){const px=A.cx+(B.cx-A.cx)*x,py=A.cy+(B.cy-A.cy)*x;ring(px,py,120,clash.c[w],.4,4);sparks(px,py,22,clash.c[w],{ang:w?Math.PI:0,spread:.8,max:700,life:.35})}},
    clashEnd(l){if(!clash)return;clash=null;this.boom(l,null,1.25)},
    slow(k,ms){if(!on)return;slowS=k;slowT=now()+ms},
    bf(d){if(!live())return;const D=rect(d,.42);if(!D)return;for(let i=0;i<10;i++){const an=rr(0,TAU),L=rr(60,180);bolt(D.cx,D.cy,D.cx+Math.cos(an)*L,D.cy+Math.sin(an)*L,'#ff1f3d',.32,.45,i<6)}flare(D.cx,D.cy,190,'#ff1f3d',.3)},
    slash(d,col){if(!on)return;for(let i=0;i<5;i++)setTimeout(()=>{if(!live())return;const D=rect(d,.45);if(!D)return;const an=rr(-1.2,1.2),L=D.w*rr(1,1.7);
      slashLine(D.cx-Math.cos(an)*L/2,D.cy-Math.sin(an)*L/2,D.cx+Math.cos(an)*L/2,D.cy+Math.sin(an)*L/2,okc(col)||'#ff1f3d',.26)},i*55)},
    hakai(d){if(!live())return;fx({d:.75,up:(f,dt)=>{const D=rect(d,.45);if(!D)return;for(let i=rate(130*q,dt);i--;){const an=rr(0,TAU),R=rr(80,190),x=D.cx+Math.cos(an)*R,y=D.cy+Math.sin(an)*R;add({k:'s',x,y,vx:(D.cx-x)*3,vy:(D.cy-y)*3,l:.3,s:rr(1.5,3),c:Math.random()<.4?'#ffffff':'#a43cff',dr:0})}}});
      setTimeout(()=>this.boom(d,'#a43cff',1.3),750)},
    nuke(d){if(!live())return;const D=rect(d,.5);if(!D)return;flash('#ffffff',.85,.55);boomAt(D.cx,D.cy,'#ff9ec4',2,D.y+D.h*1.03,d);ring(D.cx,D.y+D.h*1.02,cw*.8,'#ffffff',1,8,.22);
      for(let i=0;i<30*q;i++)add({k:'m',x:D.cx+rr(-40,40),y:D.cy+rr(-40,40),vx:rr(-40,40),vy:-rr(80,260),l:rr(1.2,2.2),s:rr(90,180),c:'#3a2a33',a:.6})},
    // al caer: el luchador se deshace en polvo que se lleva el viento, empezando por el lado que mira al rival. false si la foto no se deja leer.
    dissolve(p){if(!live())return false;const el=document.getElementById('abc'+p),R=rect(p,.5);if(!el||!R)return false;
      const w=Math.max(8,Math.round(R.w)),h=Math.max(8,Math.round(R.h)),o=mkc(w,h),g=o.getContext('2d');let px;
      try{g.fillStyle=getComputedStyle(el).backgroundColor||'#444';g.fillRect(0,0,w,h);const im=el.querySelector('img');
        if(im&&im.complete&&im.naturalWidth){const k=Math.max(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*k,dh=im.naturalHeight*k;g.drawImage(im,(w-dw)/2,(h-dh)*.12,dw,dh)}
        else{g.font=`${Math.round(w*.55)}px serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(el.textContent||'',w/2,h/2)}
        px=g.getImageData(0,0,w,h).data}catch(e){return false}
      const step=Math.max(3,Math.round(Math.sqrt(w*h/(1500*q)))),sp=sideOf(p),dir=sp?1:-1;
      for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){const i=(y*w+x)*4,fr=sp?x/w:1-x/w;
        add({k:'px',x:R.x+x,y:R.y+y,vx:dir*rr(20,80),vy:-rr(20,90),wx:dir*rr(140,320),g:-40,dr:.4,ph:rr(0,6),l:rr(1.1,1.9),s:step,dl:fr*.85+(y/h)*.25+rr(0,.15),c:`rgb(${px[i]},${px[i+1]},${px[i+2]})`})}
      return true}
  };
})();
// envuelve el 3D: un fallo en un efecto no puede cortar el combate
// Dibujo de cada luchador en el combate 3D: luchadores/<Nombre>.png o .webp (cuerpo entero, fondo transparente); si no hay, su retrato.
// ART_V: súbelo cuando sustituyas un dibujo de luchadores/ con el MISMO nombre (caché del navegador).
// Con el índice de imágenes (assets.json) solo se piden los dibujos que existen y ART_V ya no hace falta (la huella cambia sola).
const ART_V=2,artOf=n=>{const c=C(n)||{n,e:'?'},ks=picNames(c).flatMap(k=>['webp','png'].map(x=>k+'.'+x)); // webp antes: pesa mucho menos
  return{full:ASSETS?ks.map(f=>assetUrl('luchadores',f)).filter(Boolean):ks.map(f=>'luchadores/'+encodeURIComponent(f)+'?v='+ART_V),pic:c.img,emoji:c.e}};
/* PRECARGA: las fotos y los dibujos se piden ANTES de salir en pantalla (el siguiente lote, lo que se compra, los equipos del combate),
   así no hay ese segundo en blanco mientras llegan. preImg guarda la imagen (el navegador no la suelta) y la decodifica en reposo.
   cors: como el combate 3D pide los dibujos con crossOrigin, se piden igual para que sea la MISMA descarga (y la misma caché). */
const XO=typeof location!=='undefined'&&/^https?:$/.test(location.protocol)?' crossorigin="anonymous"':''; // abierta como archivo (file://) no se puede pedir con CORS
const PRE=new Map(),idle=f=>typeof requestIdleCallback==='function'?requestIdleCallback(f,{timeout:1500}):setTimeout(f,60);
const lowNet=()=>{const c=typeof navigator!=='undefined'&&navigator.connection;return !!(c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||'')))};
const preImg=(u,low,cors)=>{if(!u||PRE.has(u)||typeof Image!=='function')return Promise.resolve();
  const im=new Image();if(cors)im.crossOrigin='anonymous';im.decoding='async';if(low)try{im.fetchPriority='low'}catch(e){}
  const p=new Promise(ok=>{im.onload=()=>{if(im.decode)im.decode().then(ok,ok);else ok()};im.onerror=()=>{PRE.delete(u);ok()}});
  im.src=u;PRE.set(u,im);if(PRE.size>500)PRE.delete(PRE.keys().next().value);return p};
// dibujo de cuerpo entero que existe (luchadores/): con el índice se sabe al momento; sin él, lo que encontró preArt probando (0 = no hay)
const ART_OK=new Map();
const artUrl=c=>{if(!c||c.kind!=='anime')return null;if(ART_OK.has(c.n))return ART_OK.get(c.n)||null;if(!ASSETS)return null;
  const u=artOf(c.n).full[0]||0;ART_OK.set(c.n,u);return u||null};
// foto + dibujo de un personaje; deep: además el 3D lo deja recortado y listo (para los que van a pelear)
const preArt=(c,low,deep)=>{if(!c)return;if(c.img)preImg(c.img,low);if(c.kind!=='anime')return;
  const go=u=>{if(!u)return;preImg(u,low,!!XO);if(deep)idle(()=>{try{if(window.F3D&&F3D.pre)F3D.pre(c.n,artOf(c.n))}catch(e){}})};
  assetsReady.then(()=>{if(ASSETS||ART_OK.has(c.n))return go(artUrl(c)); // con el índice: la URL exacta (la misma que pedirá el combate)
    ART_OK.set(c.n,0);(async()=>{for(const u of artOf(c.n).full)if(await tryLoad(u)){ART_OK.set(c.n,u);return go(u)}})()},()=>{})};
// local y contra la CPU se sabe el orden de los lotes: los 3 siguientes, ya descargados
const preDeck=()=>{const d=G&&G.deck;if(!d)return;for(let i=1;i<=3;i++){const c=d[G.idx+i];if(c){if(!c.img)wantImg([c]);preArt(c,i>1)}}};
// online el siguiente lote es secreto: se van bajando en reposo las fotos de TODO el grupo (6 a la vez, sin prisa). Con ahorro de datos, no.
let PRE_ALL='';
const prePoolAll=k=>{if(PRE_ALL===k||lowNet())return;PRE_ALL=k;const L=(POOLS[k]||[]).slice();let i=0;
  const step=()=>{if(PRE_ALL!==k||i>=L.length)return;const b=L.slice(i,i+=6).filter(c=>c.img);Promise.all(b.map(c=>preImg(c.img,true))).then(()=>idle(step))};
  localDone.then(()=>idle(step),()=>idle(step))};
// los equipos del combate: dibujos y fotos de todos (el 3D los recorta mientras se elige el orden)
const preTeams=()=>{if(P)P.forEach(p=>p.c.forEach(c=>preArt(c,false,true)))};
const safe3=o=>new Proxy(o,{get:(t,k)=>typeof t[k]!=='function'?t[k]:(...a)=>{try{return t[k](...a)}catch(e){console.warn('F3D',k,e);return k==='screen'?{x:0,y:0}:k==='dissolve'}}});
/* ---------- COMBATE TÁCTICO (anime): los eventos llegan poco a poco ----------
   Local (CPU, dos jugadores, admin): el motor corre aquí (BidEngine.battle / bStep). Online: el servidor resuelve cada intercambio y manda
   los eventos ('bt'); aquí se animan y se manda la jugada ('act'). Un guion completo (servidor antiguo) se reproduce tal cual. */
let CMD=null,BT=null; // CMD: teclas de la barra de órdenes abierta · BT: el combate táctico online en curso
document.addEventListener('keydown',e=>{if(!CMD||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;if(CMD(e)&&e.preventDefault)e.preventDefault()});
// cola de eventos: next() espera hasta que haya uno (fin = no van a llegar más: guion completo) · quiet = cuántos se colocan sin animar (reconexión)
const mkSrc=(ev,fin)=>{const s={q:(ev||[]).slice(),w:null,quiet:0,
  push(a){s.q.push(...(a||[]));const w=s.w;s.w=null;if(w)w()},
  async next(){while(!s.q.length){if(fin)return null;await new Promise(r=>{s.w=r})}return s.q.shift()}};return s};
function netBt(m){ // online: eventos del combate táctico ('start' = empieza, o al reconectar se rehace desde el principio con sync)
  const ev=Array.isArray(m.ev)?m.ev:[];if(unk(evNames(ev)))return;
  if(ev[0]&&ev[0].t==='start'){
    closeLineup();const tk=++bt,me=net&&net.me,src=mkSrc(ev);
    if(m.sync){const l=ev[ev.length-1];src.quiet=ev.length-(l&&(l.t==='need'||l.t==='end')?1:0)}
    const b=BT={tk,src,pts:m.pts||null,goX:0,goMs:0,goT:0,actX:0,acted:[false,false],ping:null};
    run(tk,null,b).then(()=>{if(tk===bt&&b.pts&&window.bvPts)bvPts(b.pts,me)}).catch(er=>{if(er!==0)throw er});
    return}
  if(!BT||BT.tk!==bt)return;
  if(m.pts)BT.pts=m.pts;
  BT.src.push(ev)}
function netBtGo(m){if(!BT||BT.tk!==bt)return;BT.goX=m.x;BT.goMs=Math.max(0,+m.ms||0);BT.goT++;if(BT.ping)BT.ping()} // empieza (o vuelve a empezar, si alguien se ha reconectado) la cuenta atrás para elegir
function netBtAct(m){if(!BT||BT.tk!==bt)return;if(BT.actX!==m.x){BT.actX=m.x;BT.acted=[false,false]}BT.acted[m.p===1?1:0]=true;if(BT.ping)BT.ping()} // alguien ya ha elegido
async function run(tk,script,on){ // script = guion completo · on = combate online (BT) · ninguno = combate táctico local
  const LB=!script&&!on?BidEngine.battle(G):null,SRC=on?on.src:mkSrc(script?script.ev:LB.ev,!!script);
  const z=async ms=>{await sleep(ms/ABS);if(tk!==bt)throw 0};
  $('gbg').classList.add('fight'); // se acabó la subasta: los martillos se apartan
  const T0=SRC.q[0]&&SRC.q[0].teams; // orden real de cada equipo (el motor lo manda; si no, el de la compra)
  const team=[0,1].map(p=>T0?T0[p]:(P[p]&&P[p].c||[]).map(c=>c.n)),ko=[[],[]],act=[-1,-1],cur=[null,null];let hpN=[1,1],HM=[1000,1000],lastDown='',lastL=null,dno=0;
  // 3D (f3d/main.js) si el navegador puede; si no, las tarjetas y el lienzo 2D de siempre.
  // Arranca bajo la cortinilla: así nunca asoma el escenario 2D ni el último fotograma del combate anterior.
  let D3=false;
  const E=await arenaIn(async ms=>{await sleep(ms);if(tk!==bt)throw 0},abArena(),()=>{
    if(!(window.F3D&&F3D.ok()))return;const ab=$('ab');ab.classList.add('d3');
    document.body.classList.add('fs3d'); // la pelea en 3D ocupa toda la ventana (ui.css); antes de F3D.start para que mida ya el tamaño final
    try{D3=!!F3D.start($('abst'),{charOf:n=>C(n),artOf,flip:flipV(),names:[...team[0],...team[1]],arche:VFX.arche,elOf:p=>{const k=cur[p]&&ELN[cur[p].n];return k?{c:ELC[k][0],c2:ELC[k][1]}:null}})}catch(e){console.warn('F3D',e)}
    if(!D3){ab.classList.remove('d3');document.body.classList.remove('fs3d')}},team);
  const AB=$('ab'),ST=$('abst'),FX=$('abfx'),WD=$('abw');
  ABS=1;AB.style.setProperty('--k',1);
  const F3=D3?safe3(F3D):null,V=D3?F3:VFX; // si una llamada del 3D falla, el combate sigue
  if(!D3)VFX.start(ST);
  const roster=p=>$('abt'+p).innerHTML=team[p].map((n,k)=>{const c=C(n);return c?`<i class="ab-th${k===act[p]?' on':''}${ko[p][k]?' ko':''}" data-n="${n}" style="--h:${c.h}">${spr(c)}</i>`:''}).join('');
  roster(0);roster(1);
  const say=async(h,ms)=>{$('abdl').innerHTML='<span>'+h+'</span>';if(ms)await z(ms)};
  const re=(el,c)=>{el.classList.remove(c);void el.offsetWidth;el.classList.add(c)};
  const com=h=>{const c=$('abcom');c.innerHTML=`<span>${ICO.mic}${h}</span>`;re(c,'on')};
  const tmp=(html,ms)=>{const w=document.createElement('div');w.innerHTML=html;const el=w.firstElementChild;FX.appendChild(el);setTimeout(()=>el.remove(),ms/Math.min(ABS,2));return el};
  const ctr=(p,f=.42)=>{if(D3)return F3.screen(p,f);const s=ST.getBoundingClientRect(),r=$('abc'+p).getBoundingClientRect();return{x:r.left+r.width/2-s.left,y:r.top+r.height*f-s.top}};
  const hpS=[0,0],hpTw=[0,0]; // PS que se ven ahora y animación en curso de cada lado
  const hpNum=(p,to,now)=>{const el=$('abhp'+p),id=++hpTw[p],from=hpS[p],set=v=>{hpS[p]=v;el.textContent=hpF(v)};
    if(now||from===to||typeof requestAnimationFrame!=='function'){set(to);return}
    const pm=to<from&&el.closest&&el.closest('.ab-pm');if(pm&&pm.classList)re(pm,'dmg');
    const t0=performance.now(),st=n=>{if(id!==hpTw[p]||tk!==bt)return;const k=Math.min(1,(n-t0)/420);set(Math.round(from+(to-from)*(1-Math.pow(1-k,3))));if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)};
  const setB=(p,hp,en,now)=>{const v=$('abh'+p);if(hp!=null){hp=Math.max(0,Math.min(1,hp));v.style.width=$('abg'+p).style.width=hp*100+'%';v.style.setProperty('--hh',Math.round(hp<.5?hp*2*50:50+(hp-.5)*2*80));v.className='v'+(hp>.25?'':' low');
    hpNum(p,Math.ceil(hp*HM[p]-1e-6),now);$('abhm'+p).textContent='/ '+hpF(HM[p])}if(en!=null)$('abk'+p).style.width=Math.max(0,Math.min(1,en))*100+'%'};
  const num=(p,txt,k='')=>{const c=ctr(p,.22);tmp(`<span class="ab-num ${k}" style="left:${c.x+(Math.random()*40-20)}px;top:${c.y}px">${txt}</span>`,1200)};
  const elC=a=>{const e=cur[a]&&ELC[ELN[cur[a].n]];return e?e[0]:null};
  const at=(p,f,cls,inner='',ms=1200,st='')=>{const c=ctr(p,f);return tmp(`<span class="${cls}" style="left:${c.x}px;top:${c.y}px;${st}">${inner}</span>`,ms)};
  const burst=(p,big,col)=>{V.hit(p,big,col);if(D3)return null;return at(p,.42,'ab-burst','',650,`--s:${big?180:100}px;--c:${col||`var(--p${2-p})`}`)};
  const pop=(txt,k='',col)=>tmp(`<b class="ab-pop ${k}" style="${col?'--pc:'+col:''}">${txt}</b>`,1000);
  const shake=()=>D3?F3.shake(.32):re(ST,'shk'),flash=c=>{ST.style.setProperty('--fc',c||'#fff');re(ST,'fl')};
  const imp=()=>re(ST,'imp'); // marco de impacto: dos fotogramas en negativo, como en el anime
  const zoom=p=>{if(D3){F3.punch(p);return}const c=ctr(p,.5);WD.style.setProperty('--zx',c.x+'px');re(ST,'zm')}; // golpe de cámara hacia quien recibe
  const speed=p=>{const c=ctr(p,.5),w=ST.getBoundingClientRect().width||1;ST.style.setProperty('--sx',c.x/w*100+'%');re(ST,'spd')};
  const shield=p=>D3?F3.shield(p):at(p,.5,'ab-shield','',800,`--c:var(--p${p+1})`);
  const grd=(d,br)=>D3?F3.guard(d,br):shield(d); // pone la guardia (br: y se la rompen)
  const mark=(p,c,on=true)=>$('abf'+p).classList.toggle(c,on),stg=(c,on=true)=>ST.classList.toggle(c,on);
  const fa=(p,c)=>{const f=$('abf'+p);f.classList.remove('in','atk','hit','dodge');void f.offsetWidth;f.classList.add(c)};
  const lunge=(p,sp,o)=>{if(D3){if(!sp)F3.attack(p,o||{});speed(1-p);return}fa(p,'atk');speed(1-p);V.dash(p)},hurt=(p,big)=>{if(D3)F3.hurt(p,big);else fa(p,'hit');re($('abfc'+p),'hit')},dodge=p=>D3?F3.dodge(p):fa(p,'dodge');
  let FINQ=false; // golpe final en camino: el siguiente crítico (o estallido) suena con el «finalizador»
  const sfx=(k,p,at)=>{if(ABS>2)return;if(FINQ&&(k==='crit'||k==='boom')){FINQ=false;k='fin'}SND.fx(k,p,at)},PN=p=>sideOf(p)?.4:-.4; // PN: el sonido sale por el lado (de la pantalla) de ese jugador
  const dmgT=(p,x)=>'-'+hpF(Math.max(1,Math.round(x*HM[p]))),healT=(p,x)=>'+'+hpF(Math.max(1,Math.round(x*HM[p]))); // daño y curas en PS de quien los recibe
  const badge=(p,k,cut)=>{$('abtr'+p).innerHTML=cut?`<span class="trx">${$('abtr'+p).innerHTML}</span>`:trB(k)};
  // dibujo de cuerpo entero (luchadores/) mirando hacia el centro; si no hay o no carga, su retrato. cls = clase del marco
  const artTag=(c,p,cls)=>{const u=artUrl(c),s=sideOf(p),fl=window.BV_FACE_L&&BV_FACE_L.has(c.n)?!s:!!s;
    return `<span class="${cls}${fl?' fl':''}${u?'':' miss'}" style="--h:${c.h}">${u?`<img class="art" src="${u}" alt="" decoding="async"${XO} onerror="this.parentNode.classList.add('miss')">`:''}${spr(c)}</span>`};
  // a mitad de combate entra el siguiente: banda de su color y el luchador asomando por encima
  const entry=(p,c)=>tmp(`<div class="ab-entry e${sideOf(p)}" style="--c:var(--p${p+1});--on:var(--on${p+1})"><i class="en-bd"></i>${artTag(c,p,'en-art')}<span class="en-t"><small>${t('player',p+1)} · ${abT('enIn')}</small><b>${dnh(c)}</b></span></div>`,1500);
  // presentación del duelo: pantalla partida en diagonal; en cada mitad el luchador sobre su color y su trama, con nombre, serie y poder
  const vsHalf=(c,p)=>`<div class="vs-h h${sideOf(p)}" style="--c:var(--p${p+1});--on:var(--on${p+1})">${artTag(c,p,'vs-art')}<span class="vs-id"><span class="vs-pw">${abT('pw')}<b>${c.pw}</b></span><small>${t('player',p+1)} · ${an(c.a)}</small><b>${dnh(c)}</b>${c.tr?`<em style="--sc:${UNQ.has(c.tr)&&SIGC[c.tr]||'#f3ecdc'}">${UNQ.has(c.tr)?'★':'✦'} ${trT(c.tr,0)}</em>`:''}</span></div>`;
  const vsCard=(A,B,n,fd)=>`<div class="ab-vs${fd?' fd':''}">${vsHalf(A,0)}${vsHalf(B,1)}<i class="vs-cut"></i>${fd?'<i class="vs-fd" aria-hidden="true">最終決戦</i>':''}<small class="vs-n">${fd?v2T('fd'):abT('duel')+' '+n}</small><b class="vs-x"><span>${t('vs')}</span></b><b class="vs-go">${abT('go')}</b></div>`;
  const koCard=txt=>tmp(`<div class="ab-ko"><i></i><b>${txt}</b></div>`,1300); // K.O.: banda de tinta que cruza la pantalla
  // BidVerse 2.0 · el K.O. que decide el combate: fotograma en negativo, cámara lenta, banda de tinta desde el lado del ganador y 決着 («se acabó»)
  const alive=p=>team[p].filter((_,k)=>!ko[p][k]).length;
  const kcCard=p=>{const w=1-p;imp();flash('#f3ecdc');shake();V.slow(.22,1500);if(ABS<=2)SND.finish();
    tmp(`<div class="v2-kc k${sideOf(w)}" style="--c:var(--p${w+1})"><i class="kc-fl"></i><i class="kc-ln"></i><i class="kc-bd"></i><span class="kc-row"><b class="kc-k">決着</b><span class="kc-t"><small>${v2T('kcS')}</small><b>K.O.</b></span></span></div>`,2400)};
  // victoria: banda del color del ganador, su luchador estrella rompiendo el marco, la palabra letra a letra y el sello rojo «勝» (empate: «引分»)
  const winCard=e=>{const w=e.w,tie=w<0,c=tie?null:(e.mvp&&e.mvp.p===w&&C(e.mvp.n))||(e.sv&&e.sv[0]&&C(e.sv[0].n))||cur[w];
    const wd=[...abT(tie?'draw':'victory').replace(/[¡!]/g,'')].map((ch,i)=>`<span style="--i:${i}">${ch===' '?'&nbsp;':ch}</span>`).join('');
    return `<div class="ab-win ${tie?'tie':'w'+sideOf(w)}" style="--c:${tie?'#3a3843':`var(--p${w+1})`}"><i class="aw-band"></i>${c?artTag(c,w,'aw-art'):''}<div class="aw-t"><small>${abT('fin')}</small><b>${wd}</b><em>${tie?t('tie'):t('winsH',w+1)}</em></div><i class="aw-seal">${tie?'引分':'勝'}</i></div>`};
  const mkk=(a,d)=>{const A=ctr(a,.3),D=ctr(d,.42);tmp(`<i class="ab-mkk" style="left:${Math.min(A.x,D.x)}px;width:${Math.abs(D.x-A.x)}px;top:${(A.y+D.y)/2}px;--o:${sideOf(a)?'right':'left'}"></i>`,1100)}; // Makankosappo: el rayo con su espiral
  const cutin=async(p,c,m,snd='charge')=>{V.charge(p);const el=tmp(`<div class="ab-cut${sideOf(p)?' r':''}" style="--c:var(--p${p+1});--on:var(--on${p+1})"><span class="ci" style="--h:${c.h}">${spr(c)}</span><span class="ct"><small>${dnh(c)}</small><b>${m}</b></span></div>`,1000);sfx(snd);await z(820);return el};
  // cut-in de firma de las habilidades únicas: retrato enorme, banda del color de la habilidad y su nombre
  const sig=async(a,k,name)=>{const c=cur[a];if(!c)return;sfx('sig');V.charge(a,SIGC[k]);
    tmp(`<div class="ab-sig${sideOf(a)?' r':''}" style="--c:${SIGC[k]||`var(--p${a+1})`};--pc:var(--p${a+1})"><i class="sg-bg"></i><span class="sg-pic" style="--h:${c.h}">${spr(c)}</span><span class="sg-t"><small>★ ${abT('unique')} · ${dnh(c)}</small><b>${name||trT(k,0)}</b></span></div>`,1500);
    await z(1300)};
  const beam=(a,big,col)=>{if(D3){F3.beam(a,big,col);sfx('beam');return}const A=ctr(a),D=ctr(1-a),l=Math.min(A.x,D.x),w=Math.abs(D.x-A.x),k=cur[a]&&ELN[cur[a].n],e=ELC[k];
    tmp(`<i class="ab-beam${k&&!col?' el-'+k:''}" style="left:${l}px;width:${w}px;top:${(A.y+D.y)/2}px;--c:${col||(e?e[0]:`var(--p${a+1})`)};${e&&!col?`--core:${e[1]};`:''}--o:${sideOf(a)?'right':'left'};--bh:${big?42:28}px"></i>`,700);sfx('beam');V.beam(a,big,col)};
  const drop=(p,kind,miss)=>{if(D3&&kind==='meteor'){F3.meteor(p,miss);return}if(D3&&kind==='stomp'){F3.stomp(p);return}const c=ctr(p,.5);return tmp(`<i class="ab-drop ${kind}" style="left:${c.x+(miss?(sideOf(p)?-1:1)*80:0)}px;top:${c.y}px"></i>`,1150)};
  const ghost=(a,d)=>{if(D3){F3.clone(a,d);sfx('whiff');return}const A=ctr(a,.5),D=ctr(d,.5),c=cur[a];tmp(`<span class="ab-ghost" style="left:${A.x}px;top:${A.y}px;--dx:${D.x-A.x}px;--h:${c.h};--c:var(--p${a+1})">${spr(c)}</span>`,650);sfx('whiff')};
  const slashes=(p,col,n=4)=>{if(D3){F3.slash(p,col==='#0b0b0b'?'#9aff7a':col);return}let h='';for(let i=0;i<n;i++)h+=`<i style="--a:${rnd(-70,70)}deg;--dl:${i*70}ms;--y:${rnd(-40,40)}px"></i>`;at(p,.45,'ab-slash',h,900,`--c:${col||'#fff'}`)};
  const shades=(a,n)=>{if(D3){F3.shades(a,n);return}for(let i=0;i<n;i++)at(a,.98,'ab-shade','',1500,`--dx:${(i-(n-1)/2)*44}px;--dl:${i*90}ms`)};
  const shadeHit=(a,d)=>{if(D3){F3.shadeHit(a,d);return}const A=ctr(a,.5),D=ctr(d,.5);tmp(`<span class="ab-shade go" style="left:${A.x}px;top:${A.y}px;--tx:${D.x-A.x}px"></span>`,600)};
  const chain=(a,d)=>{const A=ctr(a,.45),D=ctr(d,.45);tmp(`<i class="ab-chain" style="left:${Math.min(A.x,D.x)}px;width:${Math.abs(D.x-A.x)}px;top:${A.y}px;--o:${sideOf(a)?'right':'left'}"></i>`,1500)};
  const book=(from,to)=>{const A=ctr(from,.3),D=ctr(to,.3);tmp(`<span class="ab-book" style="left:${A.x}px;top:${A.y}px;--dx:${D.x-A.x}px">📖</span>`,1000)};
  const note=d=>{const n=dn(cur[d]);tmp(`<div class="ab-dnote"><small>DEATH NOTE</small><b style="--n:${n.length}">${n}</b><em>${trT('dnote',4)}</em></div>`,2300)};
  const ecg=()=>tmp('<div class="ab-ecg"><svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,50 70,50 82,22 96,84 108,50 170,50 182,26 195,80 206,50 400,50"/></svg><b>♥</b></div>',1900);
  const slot=()=>tmp(`<div class="ab-slot">${[0,1,2].map(i=>`<span style="--i:${i}"><i><b>💎</b><b>🍒</b><b>⭐</b><b>🔔</b><b>7</b></i></span>`).join('')}</div>`,1500);
  const crack=()=>tmp('<svg class="ab-crack" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M50 30L38 18L30 20L18 6M50 30L64 14L72 16L84 2M50 30L40 44L26 46L12 58M50 30L62 44L76 42L92 58M50 30L20 32L4 28M50 30L80 30L98 34"/></svg>',1300);
  // golpe final: viñeta y bandas de cine centradas en el que cae
  const finisher=async t=>{FINQ=true;const c=ctr(t,.5);tmp(`<div class="ab-fin" style="--fx:${c.x}px"></div>`,1600);ST.classList.add('fin');sfx('charge');V.slow(.28,640);if(D3)F3.finisher(t);await z(560)};
  let combo={a:-1,n:0},first=false,behind=[0,0];
  const comboHit=a=>{if(combo.a===a)combo.n++;else combo={a,n:1};if(combo.n>=3){const c=ctr(a,.02);tmp(`<b class="ab-combo" style="left:${c.x}px;top:${c.y}px;--c:var(--p${a+1})">${abF(comT('combo'),{0:combo.n})}</b>`,900)}};
  const scene=h=>{ST.classList.toggle('dz0',!!(h.dz&&h.dz[0]));ST.classList.toggle('dz1',!!(h.dz&&h.dz[1]));if(!(h.dz&&(h.dz[0]||h.dz[1])))stg('shr',false);
    if(!h.ts&&h.k!=='tr')stg('tstop',false);if(h.u!=='rumbling'&&h.tr!=='rumbling')stg('rmb',false);if(h.u!=='mugetsu'&&h.tr!=='mugetsu')stg('mug',false)};
  const pops=()=>(TR_T[lang]||TR_T.en).pops;
  // golpes definitivos de las habilidades únicas (no se esquivan)
  const ultHit=async(h,a,d,lethal,upd)=>{
    const dmgFx=(big=true)=>{hurt(d);burst(d,big,SIGC[h.u]);num(d,dmgT(d,h.dmg),'crit');shake();zoom(d);imp();upd();if(h.u!=='hakai')V.knock(d,lethal?2:1)};
    say(`<b>${dnh(cur[a])}</b>: «${(AB_T[lang]||AB_T.es).ult[h.u]||''}»`);
    if(lethal)await finisher(d);
    if(h.u==='hakai'){at(d,.45,'ab-orb','',1300);V.hakai(d);sfx('time');sfx('charge');await z(750);dmgFx();if(lethal)mark(d,'gone');flash('#a43cff');sfx('boom');await z(900)}
    else if(h.u==='rumbling'){drop(d,'stomp');await z(520);dmgFx();V.boom(d,'#ffb27a',1.2);sfx('quake');await z(520)}
    else if(h.u==='mugetsu'){tmp('<i class="ab-mug"></i>',1300);sfx('beam');await z(520);dmgFx();flash('#000');sfx('boom');await z(1000)}
    else if(h.u==='wood'){drop(d,'palm');await z(480);dmgFx();crack();V.boom(d,SIGC.wood,1.4);sfx('quake');setTimeout(()=>sfx('boom'),160);await z(800)} // el Buda de Mil Brazos aplasta al rival
    else if(h.u==='makanko'){mark(a,'mkc',false);lunge(a,1);mkk(a,d);const tw=V.tech(a,'Special Beam Cannon',true,SIGC.makanko,{snd:()=>sfx('hit')});sfx('beam'); // el rayo en espiral lo atraviesa todo
      if(tw)await race(tw,2200);else{beam(a,true,SIGC.makanko);await z(260)}dmgFx();flash(SIGC.makanko);sfx('boom');await z(900)}
    else{lunge(a,1);beam(a,true,SIGC[h.u]);await z(260);dmgFx();flash(SIGC[h.u]);sfx('boom');await z(950)} // Night Guy
  };
  /* ---- FORMAS DE PEGAR (v3): combo aéreo, agarre, golpe cruzado, bloqueo y ataque definitivo (engine.js las elige; aquí se animan) ---- */
  const race=async(p,ms)=>{await Promise.race([p&&p.then?p:sleep(0),sleep(ms)]);if(tk!==bt)throw 0};
  // contador de golpes del combo, a lo juego de lucha, en el lado de quien pega
  const hitsBox=a=>{const el=tmp(`<b class="ab-hits${sideOf(a)?' r':''}" style="--c:var(--p${a+1})"><i>1</i><small>${abT('hits')}</small></b>`,3200),i=el.querySelector('i');return n=>{i.textContent=n;re(el,'bump')}};
  const form=async(h,a,d,An,Dn,lethal,upd,dm,prev)=>{
    const tot=dm(d),big=h.crit||lethal,ec=elC(a);
    if(h.cb){ // lo lanza por los aires, lo persigue y lo estampa contra el suelo; la vida baja golpe a golpe
      const n=h.cb,wt=Array.from({length:n},(_,i)=>i===n-1?2.4:i?1:1.2),ws=wt.reduce((x,y)=>x+y,0);let cum=0,bump=null;
      if(h.it){V.charge(d);say(abF(abT('it'),{a:An,d:Dn}));pop(abT('itPop'),'',`var(--p${a+1})`);sfx('whiff');await z(420)} // táctico: le corta la técnica mientras la carga
      else{say(abF(abT('combo'),{a:An,d:Dn,n}));pop(abT('comboPop'),'',`var(--p${a+1})`)}
      if(lethal)await finisher(d);
      const onHit=(i,last)=>{i=Math.max(1,Math.min(n,i));const part=tot*wt[i-1]/ws;cum+=part;if(!bump)bump=hitsBox(a);bump(i);num(d,dmgT(d,part),last&&big?'crit':'');sfx(last?'crit':'hit',PN(d));setB(d,Math.max(0,prev[d]-cum),null);if(!D3){hurt(d,last);burst(d,last,ec)}};
      if(D3)await race(F3.combo(a,n,big,onHit),3400);
      else{for(let i=1;i<=n;i++){lunge(a,0,{big:i===n});await z(i===1?170:110);onHit(i,i===n);if(i<n)await z(150)}crack()}
      shake();zoom(d);imp();if(lethal){flash(ec);V.boom(d,ec,1.4)}V.knock(d,lethal?2:1);comboHit(a);upd();await z(lethal?950:650);return}
    if(h.gr){ // lo agarra (o lo levanta con la mente) y lo estrella contra el suelo
      const psy=D3&&F3.kind(a)==='psy';say(abF(psy?abT('grabPsy'):abT('grab',rnd(0,1)),{a:An,d:Dn}));pop(abT('grabPop'),'',`var(--p${a+1})`);if(lethal)await finisher(d);
      if(D3)await race(F3.grab(a,big),1700);else{lunge(a,0,{big:true});await z(170);crack()}
      hurt(d,true);burst(d,true,ec);num(d,dmgT(d,tot),'crit');sfx('crit');sfx('quake');shake();zoom(d);imp();if(lethal){flash(ec);V.boom(d,ec,1.4)}V.knock(d,lethal?2:1);comboHit(a);upd();await z(lethal?950:700);return}
    if(h.tx===1){ // golpe cruzado: los dos se lanzan a la vez (el segundo golpe es el evento siguiente, tx 2)
      say(abF(abT('cross'),{a:An,d:Dn}));pop(abT('crossPop'),'','#ffffff');if(lethal)await finisher(d);
      if(D3)await race(F3.cross(a),650);else{fa(0,'atk');fa(1,'atk');await z(170)}
      hurt(d,big);burst(d,big,ec);num(d,dmgT(d,tot),big?'crit':'');sfx('crit');shake();imp();if(lethal){flash(ec);V.boom(d,ec,1.4);V.knock(d,2)}upd();await z(lethal?950:200);return}
    if(h.tx===2){if(lethal)await finisher(d);
      hurt(d,big);burst(d,big,ec);num(d,dmgT(d,tot),big?'crit':'');sfx(lethal?'crit':'hit');shake();if(lethal){flash(ec);imp();V.boom(d,ec,1.4)}V.knock(d,lethal?2:1);V.knock(a,1);upd();await z(lethal?950:700);return}
    if(h.bk){ // bloqueo (si aun así lo tumba, la guardia se rompe)
      say(lethal?abF(abT('guardBreak'),{a:An,d:Dn}):h.dh?abF(abT('domH'),{a:An,d:Dn}):h.pr?abF(abT('parry'),{a:An,d:Dn}):abF(abT('block',rnd(0,1)),{a:An,d:Dn}));if(lethal)await finisher(d);
      lunge(a,0,{});await z(170);grd(d,lethal);
      num(d,dmgT(d,tot),lethal?'crit':'');sfx(lethal?'crit':h.pr?'parry':'guard',PN(d));combo={a:-1,n:0};
      if(lethal){hurt(d,true);burst(d,true,ec);pop(abT('breakPop'),'','#ffd23f');shake();flash(ec);imp();V.boom(d,ec,1.4);V.knock(d,2)}
      else if(h.pr){num(d,abT('parryPop'),'txt');pop(abT('parryPop'),'','#5fd0ff');flash('#5fd0ff')} // táctico: la guardia para el golpe… y ahora contraataca
      else num(d,abT('blockPop'),'txt');
      upd();await z(lethal?950:560)}
  };
  // ATAQUE DEFINITIVO: viñetas de manga (sus ojos, su dibujo entero y el nombre de la técnica), columna de energía y su técnica insignia a tope
  const defiCut=async(a,m)=>{const c=cur[a];if(!c)return;sfx('ult');
    const el=tmp(`<div class="ab-ult${sideOf(a)?' r':''}" style="--c:${elC(a)||`var(--p${a+1})`};--pc:var(--p${a+1})"><i class="ul-bg"></i><span class="ul-eye" style="--h:${c.h}">${spr(c)}</span><span class="ul-body" style="--h:${c.h}">${spr(c)}</span><span class="ul-t"><small>★ ${abT('defiTag')} · ${dnh(c)}</small><b>${m}</b></span></div>`,2300);
    const bd=el.querySelector('.ul-body'),pr=D3?F3.art(c.n):null; // en 3D, su dibujo de cuerpo entero (el mismo que pelea)
    if(pr&&pr.then)pr.then(cv=>{if(!cv||!bd.isConnected)return;const o=document.createElement('canvas');o.width=cv.width;o.height=cv.height;o.getContext('2d').drawImage(cv,0,0);bd.classList.add('full');bd.replaceChildren(o)}).catch(()=>{});
    await z(1950)};
  const ultimate=async(h,a,d,lethal,upd,dm)=>{
    const m=mvOf(cur[a],0),ec=elC(a);say(abF(abT('defi'),{a:dnh(cur[a]),m}));if(h.en)setB(a,null,h.en[a]);
    stg('ult');await defiCut(a,m);
    if(D3)await race(F3.ultimate(a),1300);else{V.charge(a);await z(450)}
    if(lethal)await finisher(d);
    lunge(a,1);const mN=mvEn(cur[a],0),rs=VFX.arche(mN).ar==='barrage',tw=V.tech(a,mN,true,null,{snd:()=>{if(!rs)sfx('hit')}}); // ráfaga (ORA ORA…): un solo sonido de ráfaga
    if(tw){sfx(rs?'rush':'beam',rs?PN(d):0);await race(tw,2600)}else{beam(a,true);await z(240)}
    if(h.gd)grd(d,true); // táctico: se había puesto en guardia… y el definitivo se la lleva por delante
    V.boom(d,ec,lethal?2:1.6);hurt(d,true);burst(d,true,ec);shake();zoom(d);flash(ec);imp();num(d,dmgT(d,dm(d)),'crit ult');pop(abT(h.gd?'breakPop':'defiPop'),'',h.gd?'#ffd23f':ec||`var(--p${a+1})`);
    V.knock(d,lethal?2:1);sfx('boom');setTimeout(()=>sfx('boom'),170);comboHit(a);upd();await z(lethal?1150:950);stg('ult',false)};
  const trait=async(h,a,d,An,Dn,upd)=>{ // animación de cada rasgo (a = dueño del rasgo, salvo 'stun' y 'self' = quien lo sufre)
    const k=h.tr,nm=trT(k,0),by=h.by==null?d:h.by,col=SIGC[k]||`var(--p${a+1})`;
    const sName=h.s?(TR_T.en[h.s]?trT(h.s,0):C(h.s)?dnh(C(h.s)):h.s):'';
    const L=i=>abF(trT(k,i),{a:An,d:Dn,b:dnh(cur[by]),m:h.m!=null?mvOf(cur[by],h.m):'',s:sName});
    const dmgOn=(p,big)=>{if(h.dmg>0){hurt(p);burst(p,big,col);num(p,dmgT(p,h.dmg),big?'crit':'')}};
    const line=L(2);if(line&&!['erase','haki','chain','rock','forms','dim','wish'].includes(k)&&!(k==='ego'&&!h.on))say(line);
    switch(k){
      // ---- compartidos ----
      case 'inf':lunge(by);await z(170);shield(a);num(a,'∞','txt');sfx('whiff');pop(nm,'',col);await z(650);break;
      case 'time':stg('tstop');pop(nm,'',col);sfx('time');await z(950);break;
      case 'req':shield(a);flash('#ffd23f');pop(nm,'','#ffd23f');sfx('awake');num(a,'0','txt');await z(1100);break;
      case 'serious':await sig(a,k);break;
      case 'gate':await sig(a,k);flash('#fff');hurt(d);if(h.dmg)num(d,dmgT(d,h.dmg));if(h.s){badge(d,'',true);num(d,'✕ '+trT(h.s,0),'txt')}sfx('boom');upd();await z(1000);break;
      case 'domain':await cutin(a,cur[a],nm,'sig');stg('dz'+a);sfx('domain');sfx('awake');await z(400);break; // la pancarta del dominio es la de presentación
      case 'regen':num(a,healT(a,h.heal||0),'heal');sfx('awake');upd();await z(650);break;
      case 'adapt':shield(a);num(a,pops().adapt+(h.lv>1?' ×'+h.lv:''),'txt');sfx('guard');await z(600);break;
      case 'gen':flash('#c4001a');stg('gen');pop(nm,'','#ff3b3b');sfx('charge');await z(1000);stg('gen',false);break;
      case 'stun':num(a,$('abf'+a).classList.contains('frz')?pops().frozen:pops().stun,'txt');sfx('whiff');await z(650);mark(a,'frz',false);break;
      case 'rage':mark(a,'rg');pop(nm,'','#ff3b3b');sfx('awake');shake();await z(900);break;
      case 'sun':await sig(a,k);flash('#ffd23f');sfx('awake');break;
      case 'touch':await sig(a,k);stg('god');sfx('awake');await z(1100);stg('god',false);break;
      // ---- únicas ----
      case 'ego':mark(a,'ego');$('abf'+a).style.setProperty('--lv',(h.lv||0)+1); // Ultra Ego: se transforma (★) y cada golpe que recibe le hace crecer el aura
        if(h.on){await sig(a,k);flash(SIGC.ego);shake();sfx('awake');upd()}
        else{say(abF(abT('egoUp'),{a:An,n:h.lv}));num(a,'EGO ×'+h.lv,'txt');V.charge(a,SIGC.ego);sfx('charge');upd();await z(500)}break;
      case 'hakai':await sig(a,k);break;
      case 'erase':if(h.no){say(L(3));pop('…','',col);sfx('whiff');await z(1000);break}
        say(line);await sig(a,k);flash('#fff');mark(d,'gone');num(d,abT('erased'),'txt');sfx('boom');upd();await z(1200);break;
      case 'rewind':tmp('<i class="ab-rew"></i>',1400);stg('rwd');sfx('time');num(a,'↺','txt');await z(1200);stg('rwd',false);break;
      case 'copy':pop(nm,'',col);sfx('charge');await z(700);break;
      case 'clones':await sig(a,k);mark(a,'cln');sfx('whiff',-.3);sfx('whiff',.3,.12);break; // ¡pof, pof!: salen los clones
      case 'amaterasu':mark(d,'burn');pop(nm,'',col);flash('#2a0838');sfx('boom');await z(850);break;
      case 'burn':hurt(d);num(d,dmgT(d,h.dmg));sfx('whiff',PN(d));upd();await z(450);break;
      case 'meteor':await sig(a,k);break;
      case 'rock':if(h.miss){say(L(3));drop(d,'meteor',true);await z(520);dodge(d);num(d,abT('dodgePop'),'txt');sfx('boom');sfx('rock',PN(d));shake();await z(500);break}
        say(line);drop(d,'meteor');await z(540);dmgOn(d,true);V.boom(d,'#ff7a2e',1.2);shake();imp();sfx('boom');sfx('rock',PN(d));upd();await z(520);break; // la roca se rompe al caer
      case 'tsukuyomi':await sig(a,k);stg('tsk');flash('#c4001a');sfx('charge');if(h.dmg){hurt(d);num(d,dmgT(d,h.dmg))}upd();await z(1300);stg('tsk',false);break;
      case 'kamui':lunge(by);await z(170);at(a,.45,'ab-vtx','',1100);sfx('time');pop(nm,'',col);upd();await z(950);break;
      case 'gates':mark(a,'gt');upd();await sig(a,k);break;
      case 'gear5':await sig(a,k);mark(a,'g5');if(h.heal)num(a,healT(a,h.heal),'heal');sfx('awake');upd();await z(500);break;
      case 'quake':crack();shake();setTimeout(shake,260);sfx('quake');num(d,pops().stun,'txt');await z(900);break;
      case 'haki':say(line);at(a,.5,'ab-ring','',1100);stg('hki');shake();sfx('haki');sfx('boom');await z(750);
        if(h.ko){say(L(3));hurt(d);num(d,dmgT(d,h.dmg),'crit');imp();upd()}else num(d,pops().stun,'txt');await z(850);stg('hki',false);break;
      case 'mugetsu':stg('mug');await sig(a,k);break;
      case 'kyoka':await sig(a,k);sfx('slash');break; // desenvaina Kyōka Suigetsu
      case 'mirage':lunge(by);await z(170);mark(a,'mir');num(a,abT('illusion'),'txt');sfx('whiff');await z(650);mark(a,'mir',false);break;
      case 'shrine':await sig(a,k);stg('shr');stg('dz'+a);sfx('domain');sfx('slash');await z(300);break;
      case 'slash':slashes(d,col);V.slash(d,'#ff1f3d');hurt(d);num(d,dmgT(d,h.dmg));sfx('slash');upd();await z(500);break;
      case 'jackpot':slot();sfx('slot');await z(1350);mark(a,'jp');num(a,healT(a,h.heal||0),'heal');flash('#ffd23f');sfx('awake');upd();await z(500);break;
      case 'jpheal':lunge(by);await z(170);hurt(a);num(a,pops().regen,'heal');sfx('hit');await z(450);break;
      case 'rumbling':await sig(a,k);stg('rmb');break;
      case 'ackerman':pop(nm,'',col);sfx('charge');await z(800);break;
      case 'adult':await sig(a,k);mark(a,'adult');sfx('awake');break;
      case 'spent':mark(a,'adult',false);mark(a,'spent');sfx('whiff');await z(800);break;
      case 'rose':at(d,.5,'ab-rose','',1700);V.nuke(d);flash('#fff');imp();shake();sfx('nuke');await z(700);dmgOn(d,true);shake();upd();await z(1000);break;
      case 'steal':book(d,a);sfx('charge');await z(700);badge(a,h.s);badge(d,'',true);pop(trT(h.s,0),'',col);sfx('awake');await z(800);break;
      case 'anti':slashes(d,'#0b0b0b',3);mark(a,'anti');badge(d,'',true);sfx('slash');pop(nm,'',col);await z(950);break;
      case 'chain':if(h.ko){say(line);chain(a,d);sfx('chain');await z(750);hurt(d);imp();shake();num(d,dmgT(d,h.dmg),'crit');upd();await z(950)}
        else{say(L(3));await sig(a,k,'Emperor Time');mark(a,'emp');sfx('chain')}break;
      case 'hinokami':await sig(a,k);mark(a,'hk');sfx('awake');break;
      case 'zawarudo':await sig(a,k);stg('tstop');sfx('time');await z(450);break;
      case 'roller':pop('ROAD ROLLER','',col);sfx('whiff');await z(450);break; // cae del cielo
      case 'heaven':await sig(a,k);stg('mih');sfx('time');sfx('whiff');break;
      case 'mih':stg('mih');at(a,.5,'ab-ring','',900);pop(nm,'',SIGC.heaven);sfx('time');await z(650);break; // táctico: el tiempo se acelera y Pucci golpea otra vez
      case 'counter':shield(a);sfx('charge');pop(nm,'',col);await z(750);break;
      case 'arise':await sig(a,k);shades(a,h.n||2);sfx('charge');await z(700);break;
      case 'shadow':shadeHit(a,d);await z(260);dmgOn(d,false);sfx('hit');upd();await z(380);break;
      case 'geass':await sig(a,k);mark(d,'gs');sfx('charge');break;
      case 'self':mark(a,'gs',false);hurt(a);burst(a,false,'#ff2a55');num(a,dmgT(a,h.dmg));sfx('hit');upd();await z(700);break;
      case 'eclipse':stg('ecl');await sig(a,k);flash('#ff1f1f');if(h.heal>0)num(a,healT(a,h.heal),'heal');sfx('awake');
        if(h.dmg>0){await z(350);V.charge(a,'#ff1f1f');slashes(d,'#ff1f1f',5);hurt(d,true);num(d,dmgT(d,h.dmg),'crit');shake();sfx('slash')}upd();await z(700);break; // los apóstoles caen sobre el rival
      // ---- únicas nuevas ----
      case 'sheal':V.charge(a,'#7ad7ff');num(a,healT(a,h.heal||0),'heal');flash('#7ad7ff');sfx('awake');upd();await z(750);break;
      case 'noheal':num(a,'✕','txt');sfx('whiff');await z(750);break;
      case 'supreme':await sig(a,k);flash('#eaf3ff');stg('god');badge(d,'',true);if(h.s)num(d,'✕ '+trT(h.s,0),'txt');sfx('time');await z(800);stg('god',false);break;
      case 'creator':await sig(a,k);flash('#fff1b8');sfx('awake');await z(250);break;
      case 'light':beam(a,false,'#fff1b8');await z(200);dmgOn(d,false);V.boom(d,'#fff1b8',.9);sfx('hit');upd();await z(380);break;
      case 'forms':say(L(h.lv>1?3:2));await sig(a,k,trT(k,h.lv>1?5:4));mark(a,'fzg',h.lv<2);mark(a,'fzb',h.lv>1);flash(h.lv>1?'#1b0f2a':'#ffd23f');
        if(h.heal>0)num(a,healT(a,h.heal),'heal');sfx('awake');upd();await z(450);break;
      case 'sixpaths':lunge(by,1);await z(170);at(a,.45,'ab-gdo',Array.from({length:9},(_,i)=>`<i style="--a:${i*40}deg"></i>`).join(''),1300);sfx('guard');pop(nm,'',col);if(h.heal>0)num(a,healT(a,h.heal),'heal');upd();await z(1000);break;
      case 'phase':lunge(by);await z(170);mark(a,'mir');at(a,.42,'ab-vtx','',900);num(a,'Kamui','txt');sfx('whiff');await z(600);mark(a,'mir',false);break;
      case 'calamity':stg('dark');await sig(a,k,trT('cal'+(h.c||0),0));stg('dark',false);break;
      case 'cal0':drop(d,'stomp');await z(480);dmgOn(d,true);V.boom(d,col,1.2);shake();imp();sfx('boom');upd();await z(520);break;
      case 'cal1':at(d,.45,'ab-orb','',1100);sfx('charge');await z(500);dmgOn(d,false);if(h.heal>0)num(a,healT(a,h.heal),'heal');upd();await z(500);break;
      case 'cal2':flash('#ff9ec4');stg('gen');num(d,pops().stun,'txt');sfx('charge');await z(1000);stg('gen',false);break;
      case 'cal3':at(d,.45,'ab-vtx','',1000);sfx('time');await z(400);dmgOn(d,false);upd();await z(500);break;
      case 'cal4':mark(d,'sick');flash('#3dff6a');sfx('heart');await z(800);break;
      case 'sick':hurt(d);num(d,dmgT(d,h.dmg));sfx('whiff',PN(d));upd();await z(450);break;
      case 'gravity':await sig(a,k);stg('hki');shake();crack();hurt(d,true);if(h.dmg)num(d,dmgT(d,h.dmg),'crit');num(d,'−'+(h.g||70),'txt');sfx('quake');sfx('rock',PN(d));sfx('crit',PN(d));upd();await z(900);stg('hki',false);break; // Lucifero: la gravedad lo aplasta contra el suelo, que se agrieta
      case 'command':at(d,.45,'ab-ring','',1100);flash('#d4142e');pop(nm,'',col);num(d,pops().stun,'txt');sfx('haki');sfx('chain');await z(950);break; // el mandamiento lo ata
      case 'wood':await sig(a,k);break;
      // ---- únicas del top 30 (Broly, Kaguya, Cell, Piccolo, Nanika) ----
      case 'legend':await sig(a,k);mark(a,'lgd');sfx('awake');break; // su aura crece sola con cada turno (h.lg)
      case 'wrath':mark(a,'lgd');mark(a,'lgw');await sig(a,'legend',trT('wrath',0));flash(SIGC.legend);shake();setTimeout(shake,240);crack();V.charge(a,SIGC.legend); // la Ira y el Rugido Gigante
        at(a,.5,'ab-ring lg','',1100);sfx('haki');sfx('boom');if(h.heal>0)num(a,healT(a,h.heal),'heal');num(d,pops().stun,'txt');upd();await z(900);break;
      case 'dim':{const w=h.w||0,[cl,cc]=DIM_C[w]||DIM_C[0]; // Amenominaka: el escenario se convierte en otra dimensión y se queda así
        if((h.n||1)===1){say(line);await sig(a,k)}else{say(L(3));pop(nm,'',col);sfx('charge');await z(500)}
        at(a,.45,'ab-vtx','',900);sfx('time');flash(cc);DIM_C.forEach(x=>stg(x[0],false));stg(cl);await z(450);
        say(abF(trT('dim'+w,2),{a:An,d:Dn}));pop(trT('dim'+w,0),'',cc);
        if(w===1){mark(d,'frz');num(d,pops().frozen,'txt');sfx('whiff')}
        else if(w===2){mark(d,'snk');num(d,'−40','txt');sfx('quake');shake()}
        else{hurt(d,!w);burst(d,!w,cc);if(h.dmg)num(d,dmgT(d,h.dmg),w?'':'crit');if(!w){V.boom(d,cc,1);shake()}sfx(w?'whiff':'boom',PN(d))}
        upd();await z(850);break}
      case 'perfect':{lunge(by);await z(170);hurt(a,true);burst(a,true,elC(by)); // el golpe que lo iba a tumbar… y Cell se hincha
        mark(a,'swell');V.charge(a,'#ff3b3b');sfx('charge');await z(1050);
        mark(a,'swell',false);flash('#fff');imp();V.nuke(a);shake();sfx('nuke');await z(450);
        if(h.dmg>0){hurt(by,true);num(by,dmgT(by,h.dmg),'crit')}upd();await z(650);
        say(L(3));mark(a,'spc');await sig(a,k,trT('superp',0));if(h.heal>0)num(a,healT(a,h.heal),'heal');sfx('awake');upd();break}
      case 'superp':mark(a,'spc');V.charge(a,SIGC.perfect);pop(nm,'',SIGC.perfect);sfx('awake');await z(700);break;
      case 'makanko':await sig(a,k);mark(a,'mkc');V.charge(a,SIGC.makanko);sfx('charge');break;
      case 'wish':{say(line);await sig(a,k); // tres peticiones; cada tarjeta dice si la cumple o se niega
        const rq=h.rq||[];tmp(`<div class="ab-wish" style="--c:${col}">${rq.map((ok,i)=>`<div class="wq" style="--i:${i}"><small>${abF(abT('wishN'),{n:i+1})}</small><b>${abT('wishQ',rnd(0,11))}</b><em class="${ok?'ok':'no'}">${ok?'✓ '+abT('wishOk'):'✕ '+abT('wishNo')}</em></div>`).join('')}</div>`,rq.length*700+1700);
        for(let i=0;i<rq.length;i++){await z(i?700:800);sfx(rq[i]?'hit':'whiff');if(rq[i])hurt(d)} // a la vez que sale cada «cumplida / se niega» (CSS: .8 s + .7 s por tarjeta)
        await z(450);
        if(h.ko){say(L(3));stg('dark');sfx('heart');await z(800);mark(d,'gone');flash(col);imp();shake();num(d,dmgT(d,h.dmg),'crit');sfx('boom');upd();await z(1100);stg('dark',false)}
        else{if(h.dmg)num(d,dmgT(d,h.dmg));upd();await z(400)}
        break}
      case 'femto':stg('ecl');V.charge(a,'#ff1f1f');pop(nm,'','#ff1f1f');sfx('awake');await z(700);break;
      case 'dnote':note(d);sfx('write');await z(2100);mark(d,'dn');break;
      case 'heart':stg('dark');ecg();sfx('heart');await z(1750);mark(d,'dn',false);hurt(d);num(d,'♥','crit');flash('#ff2a3a');upd();await z(800);stg('dark',false);break;
      default:await z(300);
    }
    upd();
  };
  /* ---- BARRA DE ÓRDENES (combate táctico): en cada intercambio los dos eligen a la vez y en secreto ----
     Golpe / Guardia / Técnica (piedra, papel o tijera), Definitivo y la habilidad ★ cuando están listos. Solo se ven TUS botones: del rival,
     una etiqueta pequeña que dice si ya ha elegido (nunca qué). En local el jugador 2 siempre lo lleva la CPU (también en el modo admin).
     Teclado: 1-5, o A S D Q W (también J K L U I). AUTO = la CPU elige por ti. Si se acaba el tiempo, elige la CPU (online, el servidor). */
  const HUM=on?[net.me===0,net.me===1]:LB?[true,false]:[false,false],SOLO=HUM[0]!==HUM[1],ME=HUM[1]&&!HUM[0]?1:0,XMS=BidEngine.XA.MS,AUTO=[false,false];
  const KEY=[{KeyA:'S',KeyS:'G',KeyD:'T',KeyQ:'U',KeyW:'A'},{KeyJ:'S',KeyK:'G',KeyL:'T',KeyU:'U',KeyI:'A'}],KEYL=[['A','S','D','Q','W'],['J','K','L','U','I']];
  const DIG={Digit1:'S',Digit2:'G',Digit3:'T',Digit4:'U',Digit5:'A',Numpad1:'S',Numpad2:'G',Numpad3:'T',Numpad4:'U',Numpad5:'A'};
  const akN=k=>k==='legend'?'wrath':k,akC=k=>SIGC[k==='wrath'?'legend':k]||'#ffd23f'; // el ★ de Broly es su Ira
  const LEG=['S','T','G','S'].map(k=>`<i class="k${k}">${ICO[k]}</i>`).join('<b>›</b>'); // Golpe › Técnica › Guardia › Golpe
  const CB=$('abcmd');let cs=null,tapT=0; // cs = la elección en curso: { x, can, pick, auto, left, go, iv, res } · tapT = cuándo se pulsó la última jugada (si las cartas salen justo detrás, no suenan otra vez)
  const cmRival=p=>{const c=cs.can[p]||{},pk=cs.pick[p];
    return `<div class="cm-rv a${sideOf(p)}${c.s?' st':pk!=null?' ok':''}" style="--c:var(--p${p+1})"><i class="cm-dot">${c.s?ICO.N:pk!=null?ICO.ok:''}</i><span><small>${abT('cmRv')}</small><b>${cur[p]?dnh(cur[p]):''}</b></span><em>${c.s?abT('cmN'):pk!=null?abT('cmRivalOk'):LB?abT('cmCpu'):abT('cmRival')}</em></div>`};
  const cmSide=p=>{const s=cs,c=s.can[p]||{},pk=s.pick[p];
    if(!HUM[p])return cmRival(p);
    const hd=`<div class="cm-h">${SOLO?`<em class="cm-you">${abT('cmYou')}</em>`:`<small>${t('player',p+1)}</small>`}<b>${cur[p]?dnh(cur[p]):''}</b><button class="cm-auto${AUTO[p]?' on':''}" data-auto="${p}" title="${abT('cmAutoH')}">${ICO.auto}${abT('cmAuto')}</button></div>`;
    const box=(cls,body)=>`<div class="cm-s a${sideOf(p)} me${cls}" style="--c:var(--p${p+1});--on:var(--on${p+1})">${hd}${body}</div>`;
    if(c.s)return box(' st',`<p class="cm-st"><i class="kN">${ICO.N}</i>${abT('cmStun')}</p>`);
    if(pk!=null)return box(' ok',`<p class="cm-st ok"><i>${ICO.ok}</i>${abT('cmOk')}${s.auto[p]?' · '+abT('cmAuto'):''}${on&&s.pick[1-p]==null?`<small>${abT('cmWait')}</small>`:''}</p>`);
    const kl=SOLO?['1','2','3','4','5']:KEYL[p],ak=akN(c.a||c.k);
    const b=(k,i,ok,lbl,hint,st='')=>`<button class="cm-b k${k}" data-p="${p}" data-k="${k}"${ok?'':' disabled'} title="${hint}"${st}><i>${ICO[k]}</i><b>${lbl}</b><small>${hint}</small><kbd>${kl[i]}</kbd></button>`;
    return box('',`<div class="cm-bs">${b('S',0,1,abT('cmS'),abT('cmSh'))}${b('G',1,1,abT('cmG'),abT('cmGh'))}${b('T',2,c.t,abT('cmT'),abT('cmTh'))}${b('U',3,c.u,abT('cmU'),c.u?mvOf(cur[p],0):abT('cmUh'))}${ak?b('A',4,c.a,trT(ak,0),c.a?abT('cmAok'):c.x?abT('cmAx'):abT('cmAno'),` style="--sc:${akC(ak)}"`):''}</div>`)};
  const cmPaint=()=>{if(!cs)return;
    const mid=`<div class="cm-m"><small class="cm-hd">${abT(SOLO?'cmPick':'cmPick2')}</small><b class="cm-t" id="abcmt"></b><i class="cm-tb"><u id="abcmb"></u></i><small class="cm-lg" title="${abT('cmLg')}">${LEG}</small>${SOLO?cmRival(1-ME):''}</div>`;
    CB.innerHTML=SOLO?`<div class="cm-row solo m${sideOf(ME)}">${cmSide(ME)}${mid}</div>`:`<div class="cm-row">${cmSide(0)}${mid}${cmSide(1)}</div>`;cmTime()};
  const cmTime=()=>{if(!cs)return;const n=$('abcmt'),b=$('abcmb');if(n)n.textContent=cs.go?Math.ceil(cs.left/1000):'';if(b)b.style.width=(cs.go?cs.left/XMS*100:100)+'%';CB.classList.toggle('low',cs.go&&cs.left<=3000)};
  const cmClose=()=>{if(cs)clearInterval(cs.iv);cs=null;CMD=null;CB.innerHTML='';CB.classList.remove('low');AB.classList.remove('chs')};
  const cmDone=()=>{const s=cs;if(!s||!s.res||s.pick[0]==null||s.pick[1]==null)return;const r=s.res;s.res=null;cmClose();r(s.pick.slice())}; // local: ya han elegido los dos
  const cmPick=(p,k)=>{const s=cs;if(!s||!HUM[p]||s.pick[p]!=null)return false;const c=s.can[p]||{};
    if(c.s||!(k==='S'||k==='G'||k==='T'&&c.t||k==='U'&&c.u||k==='A'&&c.a))return false;
    s.pick[p]=k;SND.tap();tapT=Date.now();if(on)net.send({t:'act',x:s.x,k});cmPaint();cmDone();return true};
  const cmAuto=p=>{AUTO[p]=!AUTO[p];const s=cs;if(s&&AUTO[p]&&s.pick[p]==null&&!(s.can[p]||{}).s){s.auto[p]=1;s.pick[p]=LB?BidEngine.bAuto(LB,p,2):'auto';if(on)net.send({t:'act',x:s.x,k:'auto'})}cmPaint();cmDone()};
  const cmSync=()=>{const s=cs;if(!s||!on)return;if(on.goX===s.x&&s.goT!==on.goT){s.goT=on.goT;s.go=true;s.left=on.goMs}if(on.actX===s.x)on.acted.forEach((v,p)=>{if(v&&s.pick[p]==null)s.pick[p]='?'});cmPaint()}; // online: lo que dice el servidor
  if(on)on.ping=cmSync;
  const cmOpen=e=>{cmClose();
    const s=cs={x:e.x,can:e.can||[{},{}],pick:[null,null],auto:[0,0],left:XMS,go:!on,goT:0,iv:0,res:null};
    for(const p of [0,1]){const c=s.can[p]||{};
      if(c.s)s.pick[p]='N';                                                    // aturdido: este intercambio no hace nada
      else if(!HUM[p]){if(LB)s.pick[p]=BidEngine.bAuto(LB,p,CPU?CPU.lvl:2)}  // la CPU (online, el rival elige en su pantalla)
      else if(AUTO[p]){s.auto[p]=1;s.pick[p]=LB?BidEngine.bAuto(LB,p,2):'auto'}}
    if(on&&s.pick[net.me]!=null)net.send({t:'act',x:s.x,k:s.pick[net.me]});
    CMD=ev=>{const c=ev.code;if(SOLO){const k=DIG[c]||KEY[0][c]||KEY[1][c];return k?cmPick(ME,k):false}for(const p of [0,1])if(KEY[p][c])return cmPick(p,KEY[p][c]);return false};
    CB.onclick=ev=>{const tg=ev.target;if(!tg||!tg.closest)return;const au=tg.closest('[data-auto]');if(au){cmAuto(+au.dataset.auto);return}const bn=tg.closest('[data-k]');if(bn&&!bn.disabled)cmPick(+bn.dataset.p,bn.dataset.k)};
    AB.classList.add('chs');re(CB,'in');cmSync();cmPaint();if(!D3&&CB.scrollIntoView)CB.scrollIntoView({block:'nearest',behavior:'smooth'});
    s.iv=setInterval(()=>{if(tk!==bt||cs!==s){clearInterval(s.iv);if(cs===s){cs=null;CMD=null}return}
      if(!s.go)return;s.left=Math.max(0,s.left-250);cmTime();
      if(LB&&s.left<=0){for(const p of [0,1])if(s.pick[p]==null){s.pick[p]=BidEngine.bAuto(LB,p,2);s.auto[p]=1}cmDone()}},250); // se acabó el tiempo: elige la CPU por quien falte
    return s};
  const pickLocal=e=>new Promise(res=>{const s=cmOpen(e);s.res=res;if(s.pick[0]!=null&&s.pick[1]!=null)setTimeout(cmDone,s.can.some(c=>c&&c.s)?900:350)}); // nadie tiene que pulsar nada
  // la jugada de cada uno, boca arriba; sello rojo «¡Leído!» sobre quien gana el piedra, papel o tijera
  const reveal=async e=>{
    const c=e.c||[],r=e.r==null?-1:e.r,ak=e.ak||['',''];
    const card=p=>{const k=c[p]||'S',a=ak[p];return `<div class="rv-c a${sideOf(p)} k${a?'A':k}${r===p?' win':''}${a?' sg':''}" style="--c:var(--p${p+1});--on:var(--on${p+1})${a?';--sc:'+akC(a):''}"><i>${a?ICO.A:ICO[k]||ICO.S}</i><b>${a?trT(a,0):abT('cm'+k)}</b>${r===p?`<em>${abT('hardRead')}</em>`:''}</div>`};
    tmp(`<div class="ab-rv">${card(flipV()?1:0)}<b class="rv-x">${t('vs')}</b>${card(flipV()?0:1)}</div>`,1500);if(Date.now()-tapT>700)SND.tap(); // el mismo toque suave que el botón (y nada si acabas de pulsar)
    if(r>=0){say(abF(abT('readL'),{a:dnh(cur[r]),d:dnh(cur[1-r])}));sfx('read',0,.28)}
    await z(r>=0?1100:850)};
  const playHits=async hs=>{ // los golpes de un duelo o de un intercambio, cada uno con su animación
    for(const h of hs){
        const a=h.a,d=1-a,An=dnh(cur[a]),Dn=dnh(cur[d]),prev=[...hpN],v=h.v||0;
        if(h.lg)for(const p of [0,1])if(h.lg[p]){const f=$('abf'+p);f.style.setProperty('--lg',h.lg[p]);f.classList.add('lgd')} // Broly: el aura crece con su poder
        const upd=()=>{hpN=[h.hp[0],h.hp[1]];setB(0,h.hp[0],h.en&&h.en[0]);setB(1,h.hp[1],h.en&&h.en[1])};
        const dm=p=>h.dmg!=null?h.dmg:Math.max(0,prev[p]-h.hp[p]);
        const tg=h.k==='clash'?1-(h.w==null?a:h.w):d,lethal=['hit','crit','ctr','sp','spc','clash'].includes(h.k)&&h.hp[tg]<=0&&prev[tg]>0;
        if(h.dmg>0&&!first&&h.k!=='tr'&&h.k!=='clash'){first=true;com(comT('first'))}
        if(h.k==='chg'){ // los dos (o uno) se ponen en guardia y cargan ki
          const ps=h.both?[0,1]:[a];say(h.both?abT('chg2'):abF(abT('chg'),{a:An}));
          for(const p of ps){V.charge(p,'#5fd0ff');num(p,abT('chgPop'),'txt')}sfx('charge');upd();await z(950);
        }else if((h.k==='hit'||h.k==='crit')&&(h.cb||h.gr||h.tx||h.bk))await form(h,a,d,An,Dn,lethal,upd,dm,prev); // combo aéreo, agarre, golpe cruzado, bloqueo
        else if((h.k==='sp'||h.k==='spc')&&h.ul)await ultimate(h,a,d,lethal,upd,dm); // ataque definitivo
        else if(h.k==='hit'||h.k==='crit'||h.k==='ctr'){
          say(h.k==='ctr'?abF(abT(h.ui?'uctr':'ctr'),{a:An,d:Dn}):h.dg?abF(abT('domG'),{a:An,d:Dn}):h.cl?abF(abT('clone'),{a:An,d:Dn}):h.rr?abF(abT('roller'),{a:An,d:Dn}):abF(abT(h.k==='crit'?'crit':'hit',v),{a:An,d:Dn}));
          if(lethal)await finisher(d);
          if(h.rr){drop(d,'roller');await z(560)}else if(h.cl){ghost(a,d);await z(220)}else{lunge(a,0,{big:h.crit||lethal,ts:h.ts});await z(h.ts?110:170)}
          const big=h.crit||lethal||h.bf||h.rr;
          hurt(d,big);burst(d,big,h.bf?'#ff1f3d':h.as?'#7dff8a':null);num(d,dmgT(d,dm(d)),big?'crit':'');sfx(big?'crit':'hit',PN(d));
          if(h.bf){at(d,.45,'ab-bfl','<b>黒閃</b>',950);V.bf(d);pop(abT('bfPop'),'','#ff1f3d');imp()}
          else if(h.as){slashes(d,'#7dff8a',3);pop(abT('asPop'),'','#7dff8a')}
          else if(h.ui)pop(abT('uiPop'),'','#dfe7ff');
          else if(h.pr)pop(abT('ctrPop'),'','#5fd0ff'); // táctico: el contraataque después de parar el golpe
          else if(h.dg)pop(abT('surePop'),'','#ff2a3a'); // táctico: dentro del dominio la guardia no sirve
          if(big){shake();zoom(d);if(!lethal&&!h.bf&&!h.as&&!h.ui&&!h.rr&&!h.pr)pop(abT('critPop'));V.knock(d,lethal?2:1)}if(lethal){flash();imp();V.boom(d,elC(a),1.4)}
          comboHit(a);upd();await z(lethal?950:h.ts?380:big?720:520);
        }else if(h.k==='sp'||h.k==='spc'){
          if(h.u)await ultHit(h,a,d,lethal,upd);
          else{
            const m=h.cp!=null?mvOf(cur[d],h.cp):h.fc!=null?mvOf(cur[d],h.fc):mvOf(cur[a],v);
            say(h.cp!=null?abF(abT('copied'),{a:An,m}):h.fc!=null?abF(abT('fc'),{a:An,d:Dn,m}):h.gb?abF(abT('gb'),{a:An,d:Dn,m}):abF(abT(h.k),{a:An,m}));if(h.en)setB(a,null,h.en[a]);
            if(h.fc==null)await cutin(a,cur[a],m);if(lethal)await finisher(d);
            const big=h.k==='spc'||lethal,bc=h.cp!=null?elC(d):h.fc!=null?SIGC.counter:null;
            lunge(a,1);const mN=h.cp!=null?mvEn(cur[d],h.cp):h.fc!=null?mvEn(cur[d],h.fc):mvEn(cur[a],v),rs=VFX.arche(mN).ar==='barrage'; // ráfaga (ORA ORA, Gatling…): su sonido de ráfaga
            const tw=V.tech(a,mN,big,bc,{snd:()=>{if(!rs)sfx('hit')}}); // cada técnica famosa con su animación
            if(tw){sfx(rs?'rush':'beam',rs?PN(d):0);await Promise.race([tw,sleep(2600)]);if(tk!==bt)throw 0}else{beam(a,big,bc);await z(240)}
            hurt(d,true);burst(d,true,elC(a));shake();zoom(d);flash(elC(a));num(d,dmgT(d,dm(d)),'crit');if(h.gb){grd(d,true);pop(abT('breakPop'),'','#ffd23f')}else if(h.k==='spc'&&!lethal)pop(abT('critPop'));if(h.k==='spc'||lethal)imp();if(lethal)V.boom(d,elC(a),1.6);V.knock(d,lethal?2:1); // gb: la técnica le rompe la guardia
            sfx('boom');comboHit(a);upd();await z(lethal?1050:760);
          }
        }else if(h.k==='miss'){
          combo={a:-1,n:0};
          say(h.sp?abF(abT('missSp'),{a:An,d:Dn,m:mvOf(cur[a],v)}):abF(abT('miss',v),{a:An,d:Dn}));
          lunge(a,0,{miss:1});await z(150);dodge(d);num(d,abT('dodgePop'),'txt');sfx('whiff');upd();await z(470);
        }else if(h.k==='clash'){
          const w=h.w==null?a:h.w,l=1-w,m1=mvOf(cur[a],v),m2=mvOf(cur[d],h.vw||0),tm=a?[m2,m1]:[m1,m2],ulc=h.ul&&(h.ul[0]||h.ul[1]);combo={a:-1,n:0};if(ulc)stg('ult'); // ulc: choca un definitivo
          say(abF(abT('clash'),{m1,m2}));if(h.en){setB(0,null,h.en[0]);setB(1,null,h.en[1])}
          const LP=flipV()?1:0,c0=ctr(LP),c1=ctr(1-LP),cl=tmp(`<div class="ab-clash" style="left:${Math.min(c0.x,c1.x)}px;width:${Math.abs(c1.x-c0.x)}px;top:${(c0.y+c1.y)/2}px;--x:.5;--cl:var(--p${LP+1});--cr:var(--p${2-LP})"><i class="l"></i><i class="r"></i><b></b></div>`,4000);
          const K=V.clash(),kc=Array.isArray(K)?K:['var(--p1)','var(--p2)'];
          // barra del choque (tira y afloja): la técnica de cada uno con su color, cuánto domina cada lado y quién empuja en cada momento
          const tug=tmp(`<div class="ab-tug" style="--c0:${kc[LP]};--c1:${kc[1-LP]};--x:.5"><div class="tg-top"><span class="tg-n l"><small>${dnh(cur[LP])}</small><b>${tm[LP]}</b></span><span class="tg-n r"><small>${dnh(cur[1-LP])}</small><b>${tm[1-LP]}</b></span></div><span class="tg-pc l">50%</span><div class="tg-bar"><i class="l"></i><i class="r"></i><b></b></div><span class="tg-pc r">50%</span></div>`,6500);
          const pcs=[tug.querySelector('.tg-pc.l'),tug.querySelector('.tg-pc.r')];let tx=.5;
          const tugX=x=>{const pw=x>tx?0:1;tx=x;const xv=LP?1-x:x;tug.style.setProperty('--x',xv);const p0=Math.round(xv*100);if(pcs[0])pcs[0].textContent=p0+'%';if(pcs[1])pcs[1].textContent=(100-p0)+'%';tug.classList.remove('p0','p1');void tug.offsetWidth;tug.classList.add('p'+sideOf(pw))}; // x = lo que domina el jugador 1; en pantalla, el de la izquierda
          pop(abT('clashPop'),'',kc[a]);sfx('beam');shake();await z(600);
          for(const x of (h.fr||[.45,.55,l?1:0])){cl.style.setProperty('--x',LP?1-x:x);tugX(x);V.clashX(x);if(x===0||x===1)break;sfx('hum');await z(330)}
          tug.classList.add('w'+sideOf(w));
          if(lethal)await finisher(l);
          await z(260);cl.remove();tug.classList.add('end');V.clashEnd(l);V.knock(l,lethal?2:1);hurt(l,true);burst(l,true,elC(w));shake();zoom(l);imp();if(!D3)flash(elC(w));if(h.dmg>0){num(l,dmgT(l,dm(l)),'crit');sfx('clash',PN(l));if(lethal)sfx('boom')}else sfx('boom');upd(); // el ganador le quita vida: hability_hit (y si lo tumba, también el finalizador)
          await say(abF(abT('clashWin'),{w:dnh(cur[w])}),lethal?1100:900);if(ulc)stg('ult',false);
        }else if(h.k==='awake'){
          say(abF(abT('awake'),{a:An}));mark(a,'aw');flash(`var(--p${a+1})`);pop(abT('awakePop'),'',`var(--p${a+1})`);sfx('awake'); // VFX detecta la clase 'aw' y hace estallar el aura
          if(h.hp[a]>prev[a])num(a,healT(a,h.hp[a]-prev[a]),'heal');upd();await z(1250);
        }else if(h.k==='tr')await trait(h,a,d,An,Dn,upd);
        else{upd();await z(300)}
        scene(h);if(lethal)stg('fin',false);FINQ=false;
        behind=[0,1].map(p=>Math.max(behind[p],h.hp[1-p]-h.hp[p]));
    }
  };
  // reconexión: lo que ya ha pasado se coloca sin animarlo (vida, ki, quién ha caído…)
  const lastH=hs=>{const h=hs&&hs[hs.length-1];if(h&&h.hp){hpN=[h.hp[0],h.hp[1]];setB(0,h.hp[0],h.en&&h.en[0],true);setB(1,h.hp[1],h.en&&h.en[1],true)}};
  const sendSet=e=>{const c=C(e.n),p=e.p,f=$('abf'+p),card=$('abc'+p);act[p]=e.k;cur[p]=c;hpN[p]=e.f==null?1:e.f;HM[p]=e.hm||BidEngine.hpMax(e.st||BidEngine.stats(c));
    $('abn'+p).innerHTML=dnh(c);$('abtr'+p).innerHTML=trBadge(c);card.dataset.n=c.n;card.style.setProperty('--h',c.h);card.innerHTML=spr(c);
    const fc=$('abfc'+p);fc.className='ab-face';fc.dataset.n=c.n;fc.style.setProperty('--h',c.h);fc.innerHTML=spr(c);
    f.className='ab-f a'+sideOf(p);f.style.setProperty('--lv','');re(f,'in');V.enter(p);setB(p,hpN[p],e.e==null?1:e.e,true);$('abs'+p).innerHTML=stT(c,e.st);roster(p);return c};
  const clearCard=p=>{$('abc'+p).innerHTML='';delete $('abc'+p).dataset.n};
  const standLog=e=>$('ablog').insertAdjacentHTML('beforeend',`<div><i>${$('abdn').textContent}.</i>${abF(abT('log'),{0:dnh(C(e.n)),1:dnh(lastL),2:hpF(e.hp!=null?e.hp:Math.ceil(e.pct/100*HM[e.p]))})}</div>`);
  const dkoTxt=e=>abF(abT('dkoLog'),{0:dnh(C(e.a)),1:dnh(C(e.b))}),dkoLog=e=>$('ablog').insertAdjacentHTML('beforeend',`<div><i>${dno}.</i>${dkoTxt(e)}</div>`);
  const quiet=e=>{
    if(e.t==='send')sendSet(e);
    else if(e.t==='duel'){$('abdn').textContent=++dno;STAGE_FX.forEach(c=>stg(c,false));[0,1].forEach(p=>mark(p,'win',false));lastH(e.hits)}
    else if(e.t==='hits')lastH(e.hits);
    else if(e.t==='down'){ko[e.p][e.k]=true;lastL=C(e.n);lastDown=dn(lastL);if(V.dissolve(e.p))$('abf'+e.p).classList.add('dust');$('abf'+e.p).classList.add('ko');$('abfc'+e.p).classList.add('ko');roster(e.p);clearCard(e.p)}
    else if(e.t==='stands'){if(e.e!=null)setB(e.p,null,e.e);standLog(e)}
    else if(e.t==='dko')dkoLog(e)};
  for(;;){
    const e=await SRC.next();if(tk!==bt)throw 0;if(!e)break;
    if(SRC.quiet>0){SRC.quiet--;quiet(e);continue}
    if(e.t==='start'){sfx('start');await say(t('fightStart'),900);if(e.tac)com(abT('cmLg'))} // empieza el 3 contra 3 (una vez por combate): su sonido
    else if(e.t==='send'){
      const c=sendSet(e),p=e.p;
      if(team[p].length>1&&e.k===team[p].length-1)com(abF(comT('last'),{a:dnh(c),p:t('player',p+1)}));
      sfx('land',PN(p),.28);if(dno>0)entry(p,c); // cae a la arena · a mitad de combate: banda con el que entra
      await say(t('sends',p+1,dnh(c)),1150);
    }else if(e.t==='duel'){
      const A=C(e.a),B=C(e.b);$('abdn').textContent=++dno;
      STAGE_FX.forEach(c=>stg(c,false));[0,1].forEach(p=>{mark(p,'win',false);if(cur[p])$('abtr'+p).innerHTML=trBadge(cur[p])});
      const fd=alive(0)===1&&alive(1)===1&&(team[0].length>1||team[1].length>1); // duelo final: los dos van con su último luchador
      tmp(vsCard(A,B,dno,fd),fd?2300:1750);if(!fd)sfx('vs');else if(ABS<=2)SND.finalDuel();
      if(fd){stg('v2fd');const hc=document.querySelector('#ab .ab-c small');if(hc)hc.textContent=v2T('fdHud');com(abF(v2T('fdCom'),{a:dnh(A),b:dnh(B)}))}
      else{const gp=A.pw-B.pw;if(Math.abs(gp)>=250){const s=gp>0?[A,B]:[B,A];com(abF(comT('gap')[dno%2],{a:dnh(s[0]),b:dnh(s[1])}))}else if(Math.abs(gp)<=40)com(comT('even'))}
      combo={a:-1,n:0};behind=[0,0];
      await say(`<b>${dnh(A)}</b> ${t('vs')} <b>${dnh(B)}</b>`,fd?2150:1650);
      await playHits(e.hits||[]);
    }else if(e.t==='hits'){cmClose();await reveal(e);await playHits(e.hits||[])} // un intercambio: las dos jugadas, boca arriba, y lo que pasa
    else if(e.t==='need'){ // toca elegir
      if(LB){const acts=await pickLocal(e);SRC.push(BidEngine.bStep(LB,acts))}
      else if(on&&!SRC.q.length){net.send({t:'seen',x:e.x});cmOpen(e)} // online: si ya hay más eventos, el servidor ha seguido sin esperar a este cliente
    }else if(e.t==='down'){
      ko[e.p][e.k]=true;lastL=C(e.n);lastDown=dn(lastL);
      const nx=SRC.q[0],kc=alive(e.p)===0&&alive(1-e.p)>0&&!(nx&&(nx.t==='down'||nx.t==='dko')); // el que decide el combate (no en un doble K.O.)
      if(kc)kcCard(e.p);else{koCard('K.O.');sfx('ko');shake()}STAGE_FX.filter(c=>c!=='ecl').forEach(c=>stg(c,false));stg('v2fd',false);
      await say(t('down',dnh(lastL)),250);if(V.dissolve(e.p))$('abf'+e.p).classList.add('dust');$('abf'+e.p).classList.add('ko');$('abfc'+e.p).classList.add('ko');roster(e.p);await z(kc?2000:1300);
      clearCard(e.p);
    }else if(e.t==='dko'){
      koCard(abT('dko'));sfx('ko');shake();dkoLog(e);
      await say(dkoTxt(e),1500);
    }else if(e.t==='stands'){
      [0,1].forEach(p=>$('abf'+p).classList.remove('aw','rg','fzg','fzb','sick','lgd','lgw','frz','snk','mkc','swell'));if(e.e!=null)setB(e.p,null,e.e);mark(e.p,'win');
      const W=C(e.n);let cm='';
      if(e.pct>=100)cm='flawless';else if(lastL&&lastL.pw-W.pw>=120)cm='upset';else if(behind[e.p]>=.35)cm='comeback';else if(e.pct<=10)cm='close';
      if(cm)com(abF(comT(cm),{a:dnh(W)}));
      standLog(e);
      await say(t('stands',dnh(W),hpF(e.hp!=null?e.hp:Math.ceil(e.pct/100*HM[e.p]))+'/'+hpF(e.hm||HM[e.p])),1300);
    }else if(e.t==='end'){
      cmClose();
      await say(e.w<0?t('tie'):t('wins',e.w+1),200);
      // victoria: pantalla del ganador (winCard) antes de los resultados
      tmp(winCard(e),2700);sfx(e.w<0?'draw':'win');await z(2100);
      const sv=(e.sv||[]).map(s=>{const c=C(s.n);return `<span class="ab-svc"><i class="ab-th" data-n="${s.n}" style="--h:${c.h}">${spr(c)}</i><b>${dnh(c)}</b><small>${hpF(Math.max(1,Math.ceil(s.f*(s.hm||BidEngine.hpMax(BidEngine.stats(c))))))} ${u('ps')}</small></span>`}).join('');
      const mv=e.mvp&&C(e.mvp.n)?`<div class="ab-mvp" style="--c:var(--p${e.mvp.p+1})"><em>${abT('mvp')}</em><i class="ab-th" data-n="${e.mvp.n}" style="--h:${C(e.mvp.n).h}">${spr(C(e.mvp.n))}</i><span><b>${dnh(C(e.mvp.n))}</b><small>${t('player',e.mvp.p+1)} · ${e.mvp.ko===1?abT('kos1'):abF(abT('kos'),{0:e.mvp.ko})}</small></span></div>`:'';
      const UT=k=>window.UI?UI.t(k):k;
      E.insertAdjacentHTML('beforeend',`<div class="res ab-res${e.w<0?' tie':''}"${e.w>=0?` style="--c:var(--p${e.w+1})"`:''}><div class="ar-h"><i class="ar-seal">${e.w<0?'引分':'勝'}</i><h2>${e.w<0?t('tie'):t('winsH',e.w+1)}</h2></div><p class="ab-note"></p><div class="ab-sv">${sv||`<small>${t('nobody')}</small>`}</div>${mv}<div class="ar-acts"><button onclick="again()">${t('again')}</button><button type="button" class="ar-menu" onclick="leaveGame()">${UT('toMenu')}</button></div></div>`);
      const RS=E.querySelector('.ab-res'),LG=$('ablog');
      if(D3&&LG&&LG.children.length){const d=document.createElement('details');d.className='ar-log';d.innerHTML=`<summary>${UT('log')}</summary>`;d.appendChild(LG);RS.insertBefore(d,RS.querySelector('.ar-acts'))} // en 3D (pantalla completa) el registro va plegado dentro de los resultados
      RS.scrollIntoView({behavior:'smooth',block:'nearest'});
      break;
    }
  }
}

/* ---------- NOCHE DE COMBATES (UFC): el motor devuelve los combates ya resueltos con la coreografía golpe a golpe ---------- */
async function night(tk,script){ // sin saltar ni acelerar: la velada se ve entera, como el combate anime
  const z=async ms=>{await sleep(ms);if(tk!==bt)throw 0};
  const F=script||BidEngine.resolveUfc(G),bs=F.bouts;
  wantImg(bs.flatMap(b=>[C(b.a),C(b.b)]),true);
  const E=await arenaIn(z,`<div class="arena fn"><h2 class="fnh">${u('fnTitle')}</h2><div class="fsc" id="fsc"></div><div id="fst"></div><div class="dlg" id="dlg"></div><div class="flg" id="flg"></div></div>`);
  const sc=[0,0],say=async(h,ms=1000)=>{$('dlg').innerHTML=h;await z(ms)};
  const board=()=>$('fsc').innerHTML=`<span>${u('player',1)} <b>${sc[0]}</b></span><i>–</i><span><b>${sc[1]}</b> ${u('player',2)}</span>`;
  const card=(c,p)=>`<div class="fc" data-n="${c.n}" style="--c:var(--p${p+1})"><div class="sp" style="--h:${c.h}">${spr(c)}</div><b>${dnh(c)}</b><div class="fhp"><i id="fh${p}"></i></div><small>${u('player',p+1)}</small></div>`;
  const hp=(p,f)=>{const e=$('fh'+p);e.style.width=Math.max(f,0)*100+'%';e.className=f>.5?'':f>.2?'mid':'low'};
  const hx=(p,c)=>{const s=document.querySelectorAll('#fst .fc .sp')[p];s.classList.remove('atk','hit');void s.offsetWidth;s.classList.add(c)};
  board();
  for(const b of bs){
    const A=C(b.a),B=C(b.b),wp=b.w,lp=1-wp,W=wp?B:A,L=wp?A:B;
    $('fst').innerHTML=`<div class="fbt">${u('fnBout',b.k+1,bs.length)} · ${u('div_'+b.cls)}</div><div class="fvs">${card(A,0)}<span class="vs">${u('vs')}</span>${card(B,1)}</div>`;
    await say(u('fnIntro',`<b>${dnh(A)}</b>`,`<b>${dnh(B)}</b>`),b.k?750:1100);
    SND.fx('bell');await say(u('fnBell'),450); // la velada ya no es muda: campana, puñetazos (por el lado de quien pega), golpe final y público
    for(const rd of b.rounds){
      await say(u('fnRound',rd.r,rd.time),300);
      for(const ex of rd.ex){
        for(let q=0;q<ex.length;q++){const bx=ex[q];if(q>0)await z(140);hx(bx.a,'atk');await z(120);hx(1-bx.a,'hit');SND.fx('hit',sideOf(1-bx.a)?.35:-.35);hp(0,bx.hp[0]);hp(1,bx.hp[1])}
        await z(200);
      }
    }
    hp(0,b.hpEnd[0]);hp(1,b.hpEnd[1]);
    const txt=u(b.key,dn(W),dn(L),b.sc);
    sc[wp]++;board();
    const cs=document.querySelectorAll('#fst .fc');cs[wp].classList.add('win');cs[lp].classList.add('lose');
    if(b.fin&&!b.key.startsWith('sub'))SND.fx('fin');SND.fx('crowd',0,b.fin?.35:0);
    await say(`<b>${txt}</b>`,1500);
    $('flg').insertAdjacentHTML('beforeend',`<div><i>${b.k+1}.</i> ${txt}</div>`);
  }
  const r=F.result,msg=r.w<0?u('fnDrawCard',r.sc[0],r.sc[1]):u('fnWinsCard',r.w+1,r.sc[r.w],r.sc[1-r.w])+(r.tb?' · '+u('fnTieBreak'):'');
  $('dlg').innerHTML=r.w<0?u('tie'):u('wins',r.w+1);SND.fx(r.w<0?'draw':'win');
  E.insertAdjacentHTML('beforeend',`<div class="res"><h2>${r.w<0?u('tie'):u('winsH',r.w+1)}</h2><p>${msg}</p><button onclick="again()">${u('again')}</button></div>`);
}

/* ---------- PARTIDO DE FÚTBOL: el motor devuelve el partido ya jugado (guion minuto a minuto); aquí se anima sobre un campo ----------
   Campo visto desde arriba, 22 fichas en 4-3-3 (Jugador 1 ataca hacia la derecha), balón que viaja por la jugada, marcador con reloj,
   goles con celebración, paradas, palos, VAR, tarjetas, descanso, tanda de penaltis y estadísticas finales. Velocidad fija (no se puede acelerar ni saltar). */
const FM_T={
 es:{half1:'1ª parte',half2:'2ª parte',ht:'Descanso',ft:'Final',pens:'Penaltis',kick:'¡Empieza el partido!',kick2:'¡Arranca la segunda parte!',
  lineups:'Saltan al campo los dos onces',goal:'¡GOOOL!',assist:'Asist.',save:['¡Paradón de <b>{g}</b>!','<b>{g}</b> atrapa el disparo de {s}','Mano salvadora de <b>{g}</b>'],
  wide:['El disparo de <b>{s}</b> se va fuera','<b>{s}</b> la manda a las nubes','¡Rozando el palo! Remate de <b>{s}</b>'],post:'¡AL PALO! <b>{s}</b> lo tuvo',
  block:'<b>{b}</b> tapa el disparo de {s}',pen:'¡PENALTI a favor del {p}!',penGoal:'<b>{s}</b> no falla desde los once metros',
  penSave:'¡<b>{g}</b> para el penalti!',penWide:'<b>{s}</b> manda el penalti fuera',shoot:['Remata <b>{s}</b>…','¡<b>{s}</b> se planta solo!','Disparo de <b>{s}</b>…'],
  build:['Juega {a}…','{a} conduce…','{a} abre a banda…'],var:'Revisión del VAR…',varNo:'GOL ANULADO por fuera de juego',yc:'Tarjeta amarilla para <b>{n}</b>',
  shootout:'Tanda de penaltis',stats:['Posesión','Tiros','A puerta','Goles esperados (xG)','Amarillas'],motm:'Jugador del partido',saveP:'¡PARADA!',postP:'¡AL PALO!',
  ovr:'MED',lines:['POR','DEF','MED','DEL'],pen1:'penalti',penPop:'¡PENALTI!',
  run:'¡Pase al hueco para <b>{a}</b>!',drib:'<b>{a}</b> encara a {d}…',dribOk:'¡<b>{a}</b> se va de {d}!',cross:'<b>{a}</b> centra al área…',header:'¡Cabezazo de <b>{s}</b>!',
  box:'<b>{a}</b> combina con {s}…',long:'¡<b>{s}</b> lo intenta desde lejos!',oneOnOne:'¡<b>{a}</b> se queda solo ante {g}!',claim:'<b>{g}</b> sale y atrapa el centro',clear:'<b>{d}</b> despeja de cabeza',
  lost:['<b>{d}</b> le roba el balón a {a}','¡Entradón de <b>{d}</b>!','<b>{d}</b> corta el pase'],replay:'REPETICIÓN',replayGoal:'Así fue el gol de <b>{s}</b>',varRp:'VAR · revisando la jugada'},
 en:{half1:'1st half',half2:'2nd half',ht:'Half-time',ft:'Full time',pens:'Penalties',kick:'Kick-off!',kick2:'Second half under way!',
  lineups:'Both XIs walk out',goal:'GOOOAL!',assist:'Ast.',save:['Great save by <b>{g}</b>!','<b>{g}</b> holds {s}’s shot','<b>{g}</b> to the rescue'],
  wide:['<b>{s}</b> drags it wide','<b>{s}</b> blazes it over','Just past the post from <b>{s}</b>!'],post:'OFF THE POST! So close for <b>{s}</b>',
  block:'<b>{b}</b> blocks {s}’s shot',pen:'PENALTY to {p}!',penGoal:'<b>{s}</b> buries the penalty',
  penSave:'<b>{g}</b> saves the penalty!',penWide:'<b>{s}</b> misses the penalty',shoot:['<b>{s}</b> shoots…','<b>{s}</b> is through on goal!','<b>{s}</b> lets fly…'],
  build:['{a} on the ball…','{a} drives forward…','{a} spreads it wide…'],var:'VAR check…',varNo:'GOAL DISALLOWED for offside',yc:'Yellow card for <b>{n}</b>',
  shootout:'Penalty shootout',stats:['Possession','Shots','On target','Expected goals (xG)','Yellow cards'],motm:'Player of the match',saveP:'SAVE!',postP:'POST!',
  ovr:'OVR',lines:['GK','DEF','MID','FWD'],pen1:'penalty',penPop:'PENALTY!',
  run:'Through ball for <b>{a}</b>!',drib:'<b>{a}</b> takes on {d}…',dribOk:'<b>{a}</b> skips past {d}!',cross:'<b>{a}</b> whips in a cross…',header:'Header from <b>{s}</b>!',
  box:'<b>{a}</b> plays a one-two with {s}…',long:'<b>{s}</b> tries one from distance!',oneOnOne:'<b>{a}</b> is one-on-one with {g}!',claim:'<b>{g}</b> comes out and claims the cross',clear:'<b>{d}</b> heads it clear',
  lost:['<b>{d}</b> wins the ball off {a}','Crunching tackle by <b>{d}</b>!','<b>{d}</b> cuts out the pass'],replay:'REPLAY',replayGoal:'Another look at <b>{s}</b>’s goal',varRp:'VAR · checking the play'}};
const fmT=(k,i)=>{let s=(FM_T[lang]||FM_T.es)[k];if(Array.isArray(s))s=s[(i||0)%s.length];return String(s??k)};
const FST_L={es:{f:['RIT','TIR','PAS','REG','DEF','FÍS'],g:['EST','PAR','SAQ','REF','VEL','COL']},en:{f:['PAC','SHO','PAS','DRI','DEF','PHY'],g:['DIV','HAN','KIC','REF','SPD','POS']}};
const fstL=c=>(FST_L[lang]||FST_L.en)[c.cls==='GK'?'g':'f'];
// las 6 de la carta (FC 27) en dos columnas, como en el juego
const fstHtml=c=>c&&c.fs&&c.fs.length===6?'<ul class="fst">'+[0,3,1,4,2,5].map(i=>'<li><b>'+c.fs[i]+'</b>'+fstL(c)[i]+'</li>').join('')+'</ul>':'';
const fstTxt=c=>c&&c.fs&&c.fs.length===6?c.fs.map((v,i)=>fstL(c)[i]+' '+v).join(' · '):'';
const ROLE_EN={POR:'GK',DFC:'CB',LI:'LB',LD:'RB',MCD:'CDM',MC:'CM',MCO:'CAM',EI:'LW',ED:'RW',DC:'ST'};
const roleT=r=>lang==='en'?(ROLE_EN[r]||r):r;
const PART=new Set(['van','de','di','da','dos','du','der','den','Van','De','Di','Da','Mac','Le','La','del']);
const shortN=n=>{if(!n)return'';const c=C(n),w=(c?dn(c):n).split(' ');if(w.length<2)return w[0];if(/^(Júnior|Junior|Jr\.?)$/.test(w[w.length-1]))return w[w.length-2];let k=w.length-1;while(k>0&&PART.has(w[k-1]))k--;return w.slice(k).join(' ')};
// dorsales clásicos según el hueco de la formación (4-3-3 = 1 3 4 5 2 8 6 10 11 9 7); si se repiten, del 12 en adelante
const NUM_PREF={GK:[1],LB:[3],LWB:[3],RB:[2],RWB:[2],CB:[4,5,6,15],CDM:[6,8,4,16],CM:[8,10,6,14,16],LM:[11,17],RM:[7,17],CAM:[10,20,18],LW:[11,17],RW:[7,19],ST:[9,19,20,21]};
const fmNums=sl=>{const used=new Set();return sl.map(s=>{let n=(NUM_PREF[s.pos]||[]).find(x=>!used.has(x));if(n==null){n=12;while(used.has(n))n++}used.add(n);return n})};
// índices de cada línea (los mismos que usa el motor): defensas, medios, delanteros, centrales y el medio centro que recibe la salida
const fmIdx=sl=>{const by=k=>sl.map((o,i)=>o.cls===k?i:-1).filter(i=>i>=0),DF=by('DEF'),MD=by('MID'),FW=by('FWD');
  return {DF,MD,FW,CB:DF.filter(i=>sl[i].pos==='CB').concat(DF.length?[]:[1]),C0:MD.slice().sort((a,b)=>Math.abs(sl[a].v)+sl[a].u-Math.abs(sl[b].v)-sl[b].u)[0],ST:FW.slice().sort((a,b)=>Math.abs(sl[a].v)-Math.abs(sl[b].v))[0]}};
const FMS=1; // velocidad fija: el partido no se puede acelerar ni saltar (igual que el combate anime)
async function match(tk,script){
  const S0=script||BidEngine.resolveFutbol(G),ev=S0.ev,L=ev.find(e=>e.t==='lineups')||{L:[[],[]],T:[{},{}]};
  const z=async ms=>{await sleep(ms/FMS);if(tk!==bt)throw 0};
  const team=p=>L.L[p].map(n=>C(n)||null);
  const XI=[team(0),team(1)];
  const FK=[0,1].map(p=>BidEngine.form((L.F||[])[p]).k),FSL=FK.map(k=>BidEngine.form(k).slots),NUM=FSL.map(fmNums),IX=FSL.map(fmIdx); // la formación de cada uno
  const tok=(p,i)=>{const c=XI[p][i];return `<div class="fm-pl a${p}${i===0?' gk':''}" id="fp${p}_${i}" style="--c:var(--p${p+1})"><i class="fm-dot"${c?` data-n="${c.n}"`:''}>${c&&imgOf(c.n)?`<img src="${imgOf(c.n)}" alt="">`:`<b>${NUM[p][i]}</b>`}</i><span>${c?shortN(c.n):'—'}</span></div>`};
  const lineTxt=p=>{const T=L.T[p]||{};return FK[p]+' · '+(FM_T[lang]||FM_T.es).lines.map((l,i)=>`${l} ${[T.G,T.D,T.M,T.A][i]??'—'}`).join(' · ')};
  const html=`<div class="fm" id="fm">
<div class="fm-sb"><div class="fm-t a0" style="--c:var(--p1)"><i class="fm-sw"></i><div><b>${t('player',1)}</b><small>${lineTxt(0)}</small></div></div>
<div class="fm-c"><div class="fm-sc"><b id="fms0">0</b><i>–</i><b id="fms1">0</b></div><div class="fm-clk"><span id="fmclk">0'</span><small id="fmhalf">${fmT('half1')}</small></div></div>
<div class="fm-t a1" style="--c:var(--p2)"><div><b>${t('player',2)}</b><small>${lineTxt(1)}</small></div><i class="fm-sw"></i></div></div>
<div class="fm-pens" id="fmpens"></div>
<div class="fm-pitch" id="fmp"><svg class="fm-lines" viewBox="0 0 105 68" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".35">
<rect x=".6" y=".6" width="103.8" height="66.8"/><line x1="52.5" y1=".6" x2="52.5" y2="67.4"/><circle cx="52.5" cy="34" r="9.15"/>
<rect x=".6" y="13.84" width="16.5" height="40.32"/><rect x=".6" y="24.84" width="5.5" height="18.32"/><rect x="87.9" y="13.84" width="16.5" height="40.32"/><rect x="98.9" y="24.84" width="5.5" height="18.32"/>
<path d="M17.1 26.7a9.15 9.15 0 0 1 0 14.6M87.9 26.7a9.15 9.15 0 0 0 0 14.6"/></g><g fill="rgba(255,255,255,.85)"><circle cx="52.5" cy="34" r=".5"/><circle cx="11" cy="34" r=".45"/><circle cx="94" cy="34" r=".45"/></g></svg>
<i class="fm-net l" id="fmn0"></i><i class="fm-net r" id="fmn1"></i>
${[0,1].map(p=>XI[p].map((c,i)=>tok(p,i)).join('')).join('')}
<i class="fm-ball" id="fmb"></i><div class="fm-fx" id="fmfx"></div></div>
<div class="fm-bot"><div class="ab-dlg" id="fmdl"></div></div>
<div class="fm-log"><div class="a0" id="fml0"></div><div class="a1" id="fml1"></div></div></div>`;
  const E=await arenaIn(async ms=>{await sleep(ms);if(tk!==bt)throw 0},html);
  const FM=$('fm'),FX=$('fmfx'),B=$('fmb');
  let F3=null; // estadio 3D (f3d/foot.js) si hay WebGL2; si no, el campo 2D de siempre
  try{const LN={GK:-1,DEF:0,MID:1,FWD:2},info=p=>XI[p].map((c,i)=>{const s=FSL[p][i];return {n:c?c.n:'',sh:c?shortN(c.n):'—',num:NUM[p][i],pac:c&&c.fs?c.fs[c.cls==='GK'?4:0]:60,img:c?imgOf(c.n)||'':'',u:s.u,v:s.v,pos:s.pos,ln:LN[s.cls]}});
    if(window.FOOT3D&&FOOT3D.ok()&&FOOT3D.start($('fmp'),{teams:[info(0),info(1)],sfx:k=>SND.fx(k)})){F3=FOOT3D;$('fmp').classList.add('d3')}}catch(er){console.warn('FOOT3D',er);F3=null}
  try{localStorage.removeItem('bvfms')}catch(e){} // limpia la velocidad que se guardaba antes
  const say=h=>{$('fmdl').innerHTML='<span>'+h+'</span>'};
  const sfx=k=>{if(FMS<=2)SND.fx(k)};
  const nm=(p,i)=>{const c=XI[p][i];return c?dn(c):'—'};
  const P_=p=>t('player',p+1);
  const el=(p,i)=>$('fp'+p+'_'+i);
  const base=(p,i)=>{const s=FSL[p][i],x=Math.min(49,3+70*s.u),y=50+s.v*52;return p?[100-x,100-y]:[x,y]}; // del hueco de la formación (u, v) al campo 2D
  const LNo=(p,i)=>FSL[p][i].cls,rndOf=a=>a[Math.floor(Math.random()*a.length)];
  const put=(e,x,y,ms)=>{e.style.transitionDuration=(ms==null?700:ms)/FMS+'ms';e.style.left=x+'%';e.style.top=y+'%'};
  const jit=()=>Math.random()*4-2;
  const layout=(att,ms)=>{ // att: equipo que ataca (-1 = neutro, -2 = saque de centro)
    const T=[[],[]];
    for(let p=0;p<2;p++)for(let i=0;i<11;i++){let [x,y]=base(p,i);const dir=p?-1:1;
      const k=LNo(p,i),st=i===IX[p].ST;
      if(att===p)x+=dir*{GK:4,DEF:13,MID:FSL[p][i].pos==='CDM'?15:17,FWD:st?30:26}[k];
      else if(att>=0)x-=dir*{GK:0,DEF:3.5,MID:6.5,FWD:st?12:10}[k];
      else if(att===-1)x+=dir*{GK:2,DEF:6,MID:p?4:9,FWD:p?(st?11:9):(st?15:13)}[k];
      else if(k==='FWD')x-=dir*(st&&p===0?1:5);
      if(att>=-1&&i)y+=jit();
      T[p][i]=[Math.max(2,Math.min(98,x)),Math.max(5,Math.min(95,y))]}
    for(let it=0;it<4;it++)for(let a=0;a<22;a++)for(let b=a+1;b<22;b++){ // separa las fichas que se pisan (en metros: 105 x 68)
      const A=T[a/11|0][a%11],Bp=T[b/11|0][b%11],dx=(Bp[0]-A[0])*1.05,dy=(Bp[1]-A[1])*.68,d=Math.hypot(dx,dy);
      if(d<5&&(a%11)&&(b%11)){const k=(5-d)/2/(d||1),ux=d?dx:0,uy=d?dy:1;A[0]-=ux*k/1.05;A[1]-=uy*k/.68;Bp[0]+=ux*k/1.05;Bp[1]+=uy*k/.68}}
    for(let p=0;p<2;p++)for(let i=0;i<11;i++){const [x,y]=T[p][i];put(el(p,i),Math.max(2,Math.min(98,x)),Math.max(4,Math.min(96,y)),ms)}};
  const at=(p,i)=>{const e=el(p,i);return [parseFloat(e.style.left),parseFloat(e.style.top)]};
  const hold=(p,i)=>{FM.querySelectorAll('.fm-pl.hb').forEach(e=>e.classList.remove('hb'));if(p!=null)el(p,i).classList.add('hb')};
  const ball=async(x,y,ms=320,arc)=>{B.classList.toggle('air',!!arc);put(B,x,y,ms);await z(ms)};
  const passTo=async(p,i,ms=330)=>{const [x,y]=at(p,i);sfx('kick');await ball(x+(p?-1.2:1.2),y,ms);hold(p,i)};
  const tmp=(h,ms,host=FX)=>{const w=document.createElement('div');w.innerHTML=h;const e=w.firstElementChild;host.appendChild(e);setTimeout(()=>e.remove(),ms/Math.min(FMS,2));return e};
  const pop=(txt,x,y,k='')=>tmp(`<b class="fm-pop ${k}" style="left:${x}%;top:${y}%">${txt}</b>`,1300);
  const net_=g=>{const n=$('fmn'+g);n.classList.remove('hit');void n.offsetWidth;n.classList.add('hit')};
  let clock=0,half=1;
  const setClk=m=>{$('fmclk').textContent=m+"'"};
  const advance=async to=>{const n=parseInt(to)||0;let side=Math.random()<.5?0:1;
    while(clock<n){clock++;setClk(clock);await z(95);
      if(clock%4===0){side=Math.random()<.7?side:1-side;const i=rndOf(IX[side].MD);const [x,y]=at(side,i);hold(side,i);put(B,x+(side?-1.2:1.2),y,520)}}
    if(String(to).includes('+'))setClk(to)};
  const sc=[0,0],logs=[$('fml0'),$('fml1')];
  const log=(p,h)=>logs[p].insertAdjacentHTML('beforeend',`<div>${h}</div>`);
  const score=(s,pop_)=>{for(let p=0;p<2;p++){const b=$('fms'+p);if(+b.textContent!==s[p]){b.textContent=s[p];if(pop_){b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}}}};
  const goalX=(p,inNet)=>p?(inNet?-.5:1.2):(inNet?100.5:98.8);
  const GY=[45.6,50,54.4];
  const confetti=p=>{for(let k=0;k<44;k++){const x=40+Math.random()*20,dx=(Math.random()-.5)*90,dy=-30-Math.random()*60;
    tmp(`<i class="fm-cf" style="left:${x}%;top:55%;--dx:${dx}vw;--dy:${dy}vh;--r:${Math.random()*720-360}deg;--d:${.9+Math.random()*.9}s;background:${k%3?`var(--p${p+1})`:'#fff'}"></i>`,2200)}};
  const goalBanner=async(p,s,as,m,pen)=>{const c=XI[p][s];
    tmp(`<div class="fm-gb" style="--c:var(--p${p+1});--on:var(--on${p+1})"><b>${fmT('goal')}</b><div><i class="fm-gp">${c&&imgOf(c.n)?`<img src="${imgOf(c.n)}" alt="">`:`<em>${NUM[p][s]}</em>`}</i><span><strong>${nm(p,s)}</strong><small>${m}'${pen?' · '+fmT('pen1'):''}${as>=0?' · '+fmT('assist')+' '+nm(p,as):''}</small></span></div></div>`,2600);
    confetti(p);sfx('goal');await z(2300)};
  const pensRow=()=>{const host=$('fmpens');host.classList.add('on');host.innerHTML=[0,1].map(p=>`<div class="a${p}" style="--c:var(--p${p+1})"><small>${P_(p)}</small><span id="fpr${p}"></span></div>`).join('')};
  const penMark=(p,ok)=>$('fpr'+p).insertAdjacentHTML('beforeend',`<i class="${ok?'ok':'ko'}">${ok?'●':'✕'}</i>`);
  if(F3){ // ---- partido en 3D: el estadio hace cada jugada del guion y aquí van el marcador, el reloj y los comentarios ----
    const w3=async f=>{try{await f()}catch(er){if(er===0)throw er;console.warn('FOOT3D',er)}if(tk!==bt)throw 0};
    const tick=async to=>{const n=parseInt(to)||0;while(clock<n){clock++;setClk(clock);await z(90)}if(String(to).includes('+'))setClk(to)};
    const adv=async(to,p)=>{const n=parseInt(to)||0;let pr=null;try{pr=F3.idle(Math.max(.3,(n-clock)*.09),p)}catch(er){console.warn('FOOT3D',er)}await tick(to);await w3(()=>pr)};
    const gp=p=>{try{return F3.goalScr(p)}catch(er){return {x:p?12:88,y:30}}};
    const replay3=async(txt,tag)=>{if(!F3.replay)return;say(txt);await w3(()=>F3.replay({label:tag||fmT('replay')}))}; // la jugada otra vez, desde otro ángulo y a cámara lenta
    for(const e of ev){
      if(e.t==='lineups'){let sd=null;try{sd=F3.stadium&&F3.stadium()}catch(er){}if(sd)tmp(`<div class="fm-ov"><b>🏟️ ${sd.name}</b><span>${sd.tag}</span></div>`,2600);say(fmT('lineups')+(sd?` · <b>${sd.name}</b>`:''));await w3(()=>F3.walkout())}
      else if(e.t==='ko'){half=e.h;$('fmhalf').textContent=fmT(half===1?'half1':'half2');clock=half===1?0:45;setClk(clock);const kp=half===1?0:1;
        await w3(()=>F3.kickoff(kp));tmp(`<div class="fm-ov"><b>${fmT(half===1?'kick':'kick2')}</b></div>`,1400);say(fmT(half===1?'kick':'kick2'));sfx('whistle');await z(600);await w3(()=>F3.idle(.9,kp))}
      else if(e.t==='att'){
        await adv(e.m,e.p);
        const p=e.p,o=1-p,s=e.sh,sN=s>=0?nm(p,s):'',a=e.c>=0?nm(p,e.c):'',d=e.dv>=0?nm(o,e.dv):'';
        if(e.pen){
          await w3(()=>F3.penFoul(e));sfx('whistle');{const g0=gp(p);pop(fmT('penPop'),g0.x,g0.y,'big')}say(fmT('pen').replace('{p}',P_(p)));await z(1100);
          await w3(()=>F3.penSetup(e));say(fmT('shoot',0).replace('{s}',sN));await z(400);
          await w3(()=>F3.outcome(e));
          if(e.out==='goal'){score(e.sc,1);say(fmT('penGoal').replace('{s}',sN));log(p,`⚽ ${e.m}' ${sN} (p)`);F3.celebrate(p,s);await goalBanner(p,s,-1,e.m,1);await replay3(fmT('replayGoal').replace('{s}',sN));await w3(()=>F3.kickoff(o));await w3(()=>F3.idle(.8,o))}
          else{if(e.out==='save'){const g1=gp(p);pop(fmT('saveP'),g1.x,g1.y);say(fmT('penSave').replace('{g}',nm(o,0)))}else say(fmT('penWide').replace('{s}',sN));await z(600);await w3(()=>F3.after(e))}
          continue;
        }
        let first=1;await w3(()=>F3.build(p,e.ch||[],i=>{if(first||Math.random()<.4)say(fmT('build',Math.floor(Math.random()*3)).replace('{a}',nm(p,i)));first=0}));
        const intro={run:fmT('run').replace('{a}',a),drib:fmT('drib').replace('{a}',a).replace('{d}',d),cross:fmT('cross').replace('{a}',a),box:fmT('box').replace('{a}',a).replace('{s}',sN),long:fmT('long').replace('{s}',sN)}[e.k];
        if(intro)say(intro);
        await w3(()=>F3.chance(e));
        if(e.out==='lost'){say(e.k==='cross'?(e.dv===0?fmT('claim').replace('{g}',nm(o,0)):fmT('clear').replace('{d}',d)):fmT('lost',e.k==='run'||e.k==='box'?2:Math.floor(Math.random()*2)).replace('{d}',d).replace('{a}',a));await z(500);continue}
        say(e.k==='drib'?fmT('dribOk').replace('{a}',a).replace('{d}',d):e.k==='cross'?fmT('header').replace('{s}',sN):e.k==='run'?fmT('oneOnOne').replace('{a}',sN).replace('{g}',nm(o,0)):fmT('shoot',e.d).replace('{s}',sN));
        await w3(()=>F3.outcome(e));
        if(e.out==='goal'||e.out==='var'){
          const sc2=e.out==='var'?e.sc.map((v,i)=>i===p?v+1:v):e.sc;score(sc2,1);say(`${fmT('goal')} <b>${sN}</b> · ${sc2[0]} – ${sc2[1]}`);F3.celebrate(p,s);await goalBanner(p,s,e.as,e.m);
          if(e.out==='var'){tmp(`<div class="fm-ov var"><b>${fmT('var')}</b></div>`,1600);say(fmT('var'));await z(1300);await replay3(fmT('varRp'),'VAR');score(e.sc);tmp(`<div class="fm-ov no"><b>${fmT('varNo')}</b></div>`,1700);say(fmT('varNo'));await z(1500);await w3(()=>F3.after(e))}
          else{log(p,`⚽ ${e.m}' ${sN}${e.as>=0?` <small>(${nm(p,e.as)})</small>`:''}`);await replay3(fmT('replayGoal').replace('{s}',sN));await w3(()=>F3.kickoff(o));await w3(()=>F3.idle(.8,o))}
        }else{
          const g2=gp(p);
          if(e.out==='save'){pop(fmT('saveP'),g2.x,g2.y);say(fmT('save',e.d).replace('{g}',nm(o,0)).replace('{s}',sN))}
          else if(e.out==='post'){pop(fmT('postP'),g2.x,g2.y,'post');say(fmT('post').replace('{s}',sN))}
          else if(e.out==='block')say(fmT('block').replace('{b}',nm(o,e.bl>=0?e.bl:IX[o].CB[0])).replace('{s}',sN));
          else say(fmT('wide',e.d).replace('{s}',sN));
          await z(350);await w3(()=>F3.after(e));
        }
      }
      else if(e.t==='yc'){await adv(e.m,-1);sfx('whistle');say(fmT('yc').replace('{n}',nm(e.p,e.i)));log(e.p,`<span class="yc"></span> ${e.m}' ${nm(e.p,e.i)}`);await w3(()=>F3.card(e.p,e.i))}
      else if(e.t==='ht'||e.t==='ft'){await adv(e.t==='ht'?45:90,-1);sfx('whistle');tmp(`<div class="fm-ov"><b>${fmT(e.t)}</b><span>${e.sc[0]} – ${e.sc[1]}</span></div>`,1900);say(`${fmT(e.t)} · ${e.sc[0]} – ${e.sc[1]}`);$('fmhalf').textContent=fmT(e.t);await w3(()=>F3.whistle());await z(500)}
      else if(e.t==='pens'){pensRow();$('fmhalf').textContent=fmT('pens');tmp(`<div class="fm-ov"><b>${fmT('shootout')}</b></div>`,1700);say(fmT('shootout'));await w3(()=>F3.soSetup());await z(900);
        for(const k of e.seq){say(`${nm(k.p,k.s)}…`);await w3(()=>F3.soKick(k));sfx(k.goal?'goal':k.out==='save'?'save':'kick');penMark(k.p,k.goal);say(`${nm(k.p,k.s)}: ${k.goal?'⚽':'✕'} · ${k.ps[0]} – ${k.ps[1]}`);await z(600)}}
      else if(e.t==='end'){try{F3.finale(e.w)}catch(er){}endScreen(e)}
    }
    return;
  }
  // salida al campo
  for(let p=0;p<2;p++)for(let i=0;i<11;i++)put(el(p,i),50,104,0);
  put(B,50,50,0);B.style.opacity=0;
  for(const e of ev){
    if(e.t==='lineups'){say(fmT('lineups'));await z(120);
      for(let i=0;i<11;i++){for(let p=0;p<2;p++){const [x,y]=base(p,i);put(el(p,i),x,y,900)}await z(70)}
      await z(1200);
    }else if(e.t==='ko'){
      half=e.h;$('fmhalf').textContent=fmT(half===1?'half1':'half2');clock=half===1?0:45;setClk(clock);
      layout(-2,600);B.style.opacity=1;await ball(50,50,300);
      tmp(`<div class="fm-ov"><b>${fmT(half===1?'kick':'kick2')}</b></div>`,1400);say(fmT(half===1?'kick':'kick2'));sfx('whistle');
      await z(1200);await passTo(half===1?0:1,IX[half===1?0:1].C0,420);
    }else if(e.t==='att'){
      await advance(e.m);
      const p=e.p,o=1-p,s=e.sh,gk=[...at(o,0)];
      if(e.pen){
        hold(null);pop(fmT('penPop'),p?18:82,30,'big');sfx('whistle');
        say(fmT('pen').replace('{p}',P_(p)));await z(900);
        const sx=p?10.5:89.5;layout(-1,500);for(let i=1;i<11;i++){const [x]=at(p,i);if(p?x<18:x>82)put(el(p,i),p?22:78,at(p,i)[1],500)}
        for(let i=1;i<11;i++){const [x]=at(o,i);if(p?x<18:x>82)put(el(o,i),p?22:78,at(o,i)[1],500)}
        put(el(p,s),p?sx+3:sx-3,50,600);put(el(o,0),goalX(p,false),50,600);await ball(sx,50,600);hold(p,s);await z(700);
        const ty=GY[e.d],gy=e.out==='save'?ty:GY[(e.d+1+Math.floor(Math.random()*2))%3];
        put(el(o,0),goalX(p,false),gy,380);el(o,0).classList.add('dive');sfx('kick');
        if(e.out==='goal'){await ball(goalX(p,true),ty,380,1);net_(p?0:1);score(e.sc,1);say(fmT('penGoal').replace('{s}',nm(p,s)));log(p,`⚽ ${e.m}' ${nm(p,s)} (p)`);await goalBanner(p,s,-1,e.m,1)}
        else if(e.out==='save'){await ball(goalX(p,false)+(p?2:-2),ty,380);pop(fmT('saveP'),p?8:92,ty-8);sfx('save');say(fmT('penSave').replace('{g}',nm(o,0)));await ball(goalX(p,false)+(p?7:-7),ty+(ty<50?-14:14),400)}
        else{await ball(goalX(p,true),ty<50?36:64,420,1);say(fmT('penWide').replace('{s}',nm(p,s)))}
        await z(900);el(o,0).classList.remove('dive');
        if(e.out==='goal'){layout(-2,600);await ball(50,50,400);await passTo(o,IX[o].C0,400)}else{layout(-1,700);await passTo(o,0,500)}
        continue;
      }
      layout(p,650);
      const ch=e.ch||[];
      for(let k=0;k<ch.length;k++){await passTo(p,ch[k],k?320:420);if(k===ch.length-1||Math.random()<.4)say(fmT('build',Math.floor(Math.random()*3)).replace('{a}',nm(p,ch[k])));await z(150)}
      if(e.out==='lost'){const dv=e.dv>=0?e.dv:IX[o].C0;if(e.c>=0)await passTo(p,e.c,320);await passTo(o,dv,300);el(o,dv).classList.add('blk');
        say(fmT('lost',Math.floor(Math.random()*3)).replace('{d}',nm(o,dv)).replace('{a}',e.c>=0?nm(p,e.c):nm(p,ch[ch.length-1]||IX[p].C0)));await z(700);el(o,dv).classList.remove('blk');layout(-1,700);continue}
      // el rematador se mete en el área
      const [sx0,sy0]=at(p,s),sx=p?Math.min(sx0,26):Math.max(sx0,74),sy=Math.max(28,Math.min(72,sy0));put(el(p,s),sx,sy,420);
      if(e.out==='block'&&e.bl>=0)put(el(o,e.bl),sx+(p?-5:5),sy+(sy>50?-3:3),420);
      await z(380);await passTo(p,s,300);
      say(fmT('shoot',e.d).replace('{s}',nm(p,s)));await z(380);
      const ty=GY[e.d];sfx('kick');hold(null);
      if(e.out==='goal'||e.out==='var'){
        put(el(o,0),goalX(p,false),GY[(e.d+1)%3],360);el(o,0).classList.add('dive');
        await ball(goalX(p,true),ty,360,1);net_(p?0:1);
        const sc2=e.out==='var'?e.sc.map((v,i)=>i===p?v+1:v):e.sc;score(sc2,1);
        await goalBanner(p,s,e.as,e.m);
        if(e.out==='var'){tmp(`<div class="fm-ov var"><b>${fmT('var')}</b></div>`,1600);say(fmT('var'));await z(1500);score(e.sc);
          tmp(`<div class="fm-ov no"><b>${fmT('varNo')}</b></div>`,1700);say(fmT('varNo'));await z(1500)}
        else log(p,`⚽ ${e.m}' ${nm(p,s)}${e.as>=0?` <small>(${nm(p,e.as)})</small>`:''}`);
        el(o,0).classList.remove('dive');
        if(e.out==='goal'){layout(-2,700);await ball(50,50,450);await passTo(o,IX[o].C0,400)}else{layout(-1,700);await passTo(o,0,500)}
      }else if(e.out==='save'){
        put(el(o,0),goalX(p,false),ty,320);el(o,0).classList.add('dive');
        await ball(goalX(p,false)+(p?1.5:-1.5),ty,340);sfx('save');pop(fmT('saveP'),p?9:91,ty-9);say(fmT('save',e.d).replace('{g}',nm(o,0)).replace('{s}',nm(p,s)));
        await z(650);el(o,0).classList.remove('dive');layout(-1,700);await passTo(o,0,300);await z(400);await passTo(o,rndOf(IX[o].CB),500);
      }else if(e.out==='post'){
        const py=e.d<1?44.6:55.4;await ball(goalX(p,false)+(p?-.6:.6),py,360);sfx('post');pop(fmT('postP'),p?9:91,py-9,'post');say(fmT('post').replace('{s}',nm(p,s)));
        await ball(goalX(p,false)+(p?9:-9),py+(py<50?-12:12),420);await z(500);layout(-1,700);await passTo(o,rndOf(IX[o].DF),500);
      }else if(e.out==='block'){
        const b=e.bl>=0?e.bl:IX[o].CB[0],[bx,by]=at(o,b);await ball(bx,by,240);sfx('save');el(o,b).classList.add('blk');say(fmT('block').replace('{b}',nm(o,b)).replace('{s}',nm(p,s)));
        await z(500);el(o,b).classList.remove('blk');await ball(bx+(p?12:-12),by+(Math.random()*20-10),420);layout(-1,700);await passTo(o,b,400);
      }else{ // fuera
        await ball(goalX(p,true)+(p?-2:2),e.d===0?38:e.d===2?62:30,420,1);say(fmT('wide',e.d).replace('{s}',nm(p,s)));
        await z(600);layout(-1,700);await passTo(o,0,500);
      }
      await z(250);
    }else if(e.t==='yc'){
      await advance(e.m);const [x,y]=at(e.p,e.i);
      tmp(`<i class="fm-card" style="left:${x}%;top:${y}%"></i>`,1400);sfx('whistle');say(fmT('yc').replace('{n}',nm(e.p,e.i)));log(e.p,`<span class="yc"></span> ${e.m}' ${nm(e.p,e.i)}`);await z(1000);
    }else if(e.t==='ht'||e.t==='ft'){
      await advance(e.t==='ht'?45:90);hold(null);sfx('whistle');
      tmp(`<div class="fm-ov"><b>${fmT(e.t)}</b><span>${e.sc[0]} – ${e.sc[1]}</span></div>`,1900);say(`${fmT(e.t)} · ${e.sc[0]} – ${e.sc[1]}`);
      $('fmhalf').textContent=fmT(e.t);layout(-2,800);await ball(50,50,600);await z(1700);
    }else if(e.t==='pens'){
      pensRow();$('fmhalf').textContent=fmT('pens');tmp(`<div class="fm-ov"><b>${fmT('shootout')}</b></div>`,1700);say(fmT('shootout'));await z(1500);
      // todos al círculo central; se tira en la portería derecha
      for(let p=0;p<2;p++)for(let i=0;i<11;i++)put(el(p,i),p?55:45,22+i*5.5,800);
      await z(800);
      for(const k of e.seq){
        const p=k.p,o=1-p;put(el(o,0),98.6,50,500);put(el(p,0),p?55:45,22,500);
        put(el(p,k.s),86,50,550);await ball(89.5,50,450);hold(p,k.s);await z(650);
        const ty=GY[k.d],gy=k.out==='save'?ty:GY[k.gd===k.d?(k.gd+1)%3:k.gd];
        put(el(o,0),98.6,gy,360);el(o,0).classList.add('dive');sfx('kick');hold(null);
        if(k.out==='goal'){await ball(100.5,ty,360,1);net_(1);sfx('goal')}
        else if(k.out==='save'){await ball(97,ty,340);sfx('save');pop(fmT('saveP'),92,ty-9)}
        else{await ball(100.5,ty<50?36:64,380,1)}
        penMark(p,k.goal);say(`${nm(p,k.s)}: ${k.goal?'⚽':'✕'} · ${k.ps[0]} – ${k.ps[1]}`);
        await z(900);el(o,0).classList.remove('dive');put(el(p,k.s),p?55:45,22+k.s*5.5,500);await ball(89.5,50,300);
      }
    }else if(e.t==='end'){
      hold(null);endScreen(e);
    }
  }
  function endScreen(e){{sfx('whistle');
      const w=e.w,st=e.st||{},rows=[['poss','%'],['sh',''],['sot',''],['xg',''],['yc','']];
      say(w<0?t('tie'):t('wins',w+1));
      const bar=(k,suf,i)=>{const v=st[k]||[0,0],a=+v[0],b=+v[1],tot=a+b||1;return `<div class="fm-st"><span>${a}${suf}</span><div><small>${fmT('stats',i)}</small><i><u style="width:${a/tot*100}%"></u></i></div><span>${b}${suf}</span></div>`};
      const m=e.motm,mc=m&&C(m.n);
      E.insertAdjacentHTML('beforeend',`<div class="res fm-res"${w>=0?` style="--c:var(--p${w+1})"`:''}><h2>${w<0?t('tie'):t('winsH',w+1)}</h2><p class="ab-note"></p>
<div class="fm-fin"><b>${e.sc[0]}</b><i>–</i><b>${e.sc[1]}</b>${e.pens?`<small>${fmT('pens')} ${e.pens[0]} – ${e.pens[1]}</small>`:''}</div>
<div class="fm-sts">${rows.map(([k,s],i)=>bar(k,s,i)).join('')}</div>
${mc?`<div class="ab-mvp" style="--c:var(--p${m.p+1})"><em>${fmT('motm')}</em><i class="ab-th" data-n="${mc.n}" style="--h:${mc.h}">${spr(mc)}</i><span><b>${dnh(mc)}</b><small>${P_(m.p)} · ${m.r.toFixed(1)}</small></span></div>`:''}
<button onclick="again()">${t('again')}</button></div>`);
      E.querySelector('.fm-res').scrollIntoView({behavior:'smooth',block:'nearest'});
  }}
}

/* ---------- ESCALA DE PODER (pestañas Anime / UFC) ---------- */
function scaleTab(k){scTab=k;openScale()}
// Los tres de 1000 empatan en poder: en la escala va primero God, luego Zeno y luego La Verdad
const TOP3=['God','Zeno','Truth'],topRank=c=>{const i=TOP3.indexOf(c.n);return i<0?9:i};
function openScale(){
  wantImg(POOLS[scTab]);
  const row=(c,k,m)=>`<div class="sr"><span class="rk">${k}</span><div class="av" data-n="${c.n}" style="--h:${c.h}">${c.img?`<img src="${c.img}" alt="">`:c.e}</div><div><b>${dnh(c)}</b>${c.kind==='anime'?trBadge(c):''}<small>${m}</small>${c.kind==='futbol'&&c.fs?'<small class="fsl">'+fstTxt(c)+'</small>':''}<div class="bar2"><i style="width:${c.kind==='futbol'?Math.max(0,(c.ovr-40)/59*100):c.pw/10}%"></i></div>${c.kind==='anime'?stT(c):''}</div><span class="pv">${c.kind==='futbol'?c.ovr:c.pw}</span></div>`;
  $('scn').textContent=u(scTab==='ufc'?'scaleNoteUfc':scTab==='futbol'?'scaleNoteFut':'scaleNote');
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.k===scTab));
  $('scl').innerHTML=scTab==='futbol'
    ?FDIVS.map(d=>`<h4 class="dh">${u('div_'+d.k)}</h4>`+FUTP.filter(c=>c.cls===d.k).sort((a,b)=>b.ovr-a.ovr||b.leg-a.leg).map((c,k)=>row(c,k+1,`${c.e} ${roleT(c.role)} · ${c.club}${c.leg?` ${c.yr} · ★ ${u('legend')}`:''}`)).join('')).join('')
    :scTab==='ufc'
    ?UFC_DIVS.map(d=>`<h4 class="dh">${u('div_'+d.k)}</h4>`+UFC.filter(c=>c.cls===d.k).sort((a,b)=>b.pw-a.pw).map((c,k)=>row(c,k+1,`${c.e} ${c.nick?c.nick+' · ':''}${u('sty_'+c.sty)}`)).join('')).join('')
    :[...POOLS.anime].sort((a,b)=>b.pw-a.pw||topRank(a)-topRank(b)).map((c,k)=>row(c,k+1,`${an(c.a)} · ${fe(c)}`)).join('');
  $('scale').classList.add('open');
}
function closeScale(){$('scale').classList.remove('open')}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeScale()});

/* ---------- FOTOS: anime → Jikan (MyAnimeList) · UFC → Wikipedia; se guardan en caché ---------- */
const loads=src=>new Promise(ok=>{const im=new Image();im.onload=()=>ok(1);im.onerror=()=>ok(0);im.src=src});
const wk=(q,s)=>`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q+' '+(s||'mixed martial artist'))}&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json&origin=*`;
async function findWiki(c){const r=await fetch(wk(c.q,c.kind==='futbol'?'footballer':''));if(r.status===429)throw 'rl';if(!r.ok)return;const pg=Object.values((await r.json()).query?.pages||{})[0],src=pg?.thumbnail?.source;if(src&&await loads(src))return src}
let IMGC={};try{IMGC=JSON.parse(localStorage.getItem('bvimg')||'{}')}catch(e){}
if(typeof IMG_URLS!=='undefined')for(const k in IMG_URLS)IMGC[k]=IMG_URLS[k]; // data-imgs.js (tools/build-imgs.js)
const jk=q=>`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&order_by=favorites&sort=desc&limit=1`;
// Prioridad 1: fotos propias en pics/ (nombre del personaje + .jpg/.png/.webp/.jpeg). Se buscan TODAS a la vez al cargar la página, sin esperar a la cola de internet.
// PIC_V: súbelo cuando sustituyas una foto de pics/ con el MISMO nombre, si no el navegador sigue mostrando la vieja (caché).
const PIC_V=2,LOC_EXT=['jpg','png','webp','jpeg'],ALT={Frieza:['Freezer'],'Grand Priest':['Gran Sacerdote','Daishinkan'],Truth:['La Verdad'],Father:['Padre'],Whitebeard:['Barbablanca','Edward Newgate'],'Sung Jin-Woo':['Jinwoo','Sung Jinwoo']};
const tryLoad=src=>new Promise(ok=>{const im=new Image();im.onload=()=>ok(src);im.onerror=()=>ok(0);im.src=src});
const picNames=c=>[...new Set([c.n,LANGS.es&&LANGS.es.names&&LANGS.es.names[c.n],LANGS.en&&LANGS.en.names&&LANGS.en.names[c.n],...(ALT[c.n]||[])].filter(Boolean))];
/* ÍNDICE DE IMÁGENES del servidor (assets.json, server/server.js): qué fotos (pics/), dibujos (luchadores/) y fondos (bg/) existen y la
   huella de cada una. Con él no se prueba nada a ciegas ni se descarga nada por adelantado: cada imagen se pide cuando se ve, una vez,
   con ?v=<huella> (cambia sola si se sustituye el archivo). Sin él (web abierta como archivo o en un hosting estático) se prueban las
   extensiones como siempre. Los nombres se buscan sin distinguir mayúsculas (como en Windows). */
let ASSETS=null;
const assetsReady=(typeof fetch==='function'?fetch('assets.json',{cache:'no-cache'}).then(r=>r&&r.ok?r.json():null).catch(()=>null):Promise.resolve(null))
  .then(j=>{if(j&&typeof j==='object'&&j.pics){const o={};for(const d in j){const m={};for(const f in j[d])m[f.toLowerCase()]=[f,j[d][f]];o[d]=m}ASSETS=o}return ASSETS}).catch(()=>null);
const assetUrl=(d,f)=>{const m=ASSETS&&ASSETS[d],e=m&&m[String(f).toLowerCase()];return e?d+'/'+encodeURIComponent(e[0])+'?v='+e[1]:null};
async function localImg(c){const ufc=c.kind==='ufc'||c.kind==='futbol',pre=c.kind==='futbol'?'fut-':c.kind==='ufc'?'ufc-':'',ns=ufc?[c.n]:picNames(c),xs=ufc?['jpg']:LOC_EXT;
  if(await assetsReady){for(const n of ns)for(const x of xs){const s=assetUrl('pics',pre+n+'.'+x);if(s)return s}return 0} // con el índice: sin probar a ciegas
  const v=ns.flatMap(n=>xs.map(x=>'pics/'+pre+encodeURIComponent(n)+'.'+x+'?v='+PIC_V));return (await Promise.all(v.map(tryLoad))).find(Boolean)}
let localDone=Promise.resolve();
function scanLocal(){
  POOLS.anime.forEach(c=>{if(!c.img&&IMGC[c.n])c.img=IMGC[c.n]}); // caché de internet: al instante
  const L=[...POOLS.anime];let k=0;
  const worker=async()=>{while(k<L.length){const c=L[k++];try{const l=await localImg(c);if(l){c.loc=1;if(c.img!==l){c.img=l;imgShown(c)}}}catch(e){}}};
  return localDone=Promise.all(Array.from({length:16},worker));
}
async function findImg(c){
  if(c.kind==='futbol'){const l=await localImg(c);if(l){c.loc=1;return l}return findWiki(c)}
  if(c.kind==='ufc')return findWiki(c);
  for(const q of c.q.split('|')){
    let r=await fetch(jk(q));
    if(r.status===429){await sleep(3000);r=await fetch(jk(q))}
    if(r.ok){
      const u=((await r.json()).data||[])[0]?.images?.jpg?.image_url;
      if(u&&!/questionmark/.test(u)&&await new Promise(ok=>{const im=new Image();im.onload=()=>ok(1);im.onerror=()=>ok(0);im.src=u}))return u;
    }
    await sleep(1100);
  }
}
// Anime (Jikan): de una en una por su límite de peticiones.
// UFC y fútbol (Wikipedia): en lotes de 50 nombres por petición (300 jugadores = 6 peticiones; en paralelo Wikipedia responde 429).
// Los que no salen por el título exacto se buscan luego uno a uno.
let imgQA=[],imgQW=[],wkPend=[],busyA=false,busyW=false,busyB=false;
const saveC=()=>{try{localStorage.setItem('bvimg',JSON.stringify(IMGC))}catch(e){}};
const got=(c,u)=>{c.img=u;IMGC[c.n]=u;imgShown(c)};
async function grab(c){
  if(c.loc||(c.img&&c.kind!=='ufc'))return;
  if(IMGC[c.n]){c.img=IMGC[c.n];imgShown(c);return}
  const u=await findImg(c);if(u){got(c,u);saveC()}
}
async function pumpA(){busyA=true;await localDone;
  while(imgQA.length){const c=imgQA.shift();try{await grab(c)}catch(e){}await sleep(1100)}busyA=false}
async function pumpW(){busyW=true;
  while(imgQW.length){const c=imgQW.shift();try{await grab(c)}catch(e){if(e==='rl'){imgQW.unshift(c);await sleep(6000)}}await sleep(250)}busyW=false}
const wkT=ts=>`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(ts.join('|'))}&redirects=1&prop=pageimages|pageprops&ppprop=disambiguation&piprop=thumbnail&pithumbsize=320&pilimit=50&format=json&origin=*`;
async function pumpB(){busyB=true;
  while(wkPend.length){const ch=wkPend.splice(0,50).filter(c=>!c.img),miss=[];if(!ch.length)continue;
    try{let r=null;
      for(let k=0;k<3;k++){try{r=await fetch(wkT(ch.map(c=>c.q)))}catch(e){r=null}if(r&&r.status===429){await sleep(1500*(k+1));continue}break}
      if(r&&r.status===429){wkPend.unshift(...ch);await sleep(6000);continue}
      const q=r&&r.ok?((await r.json()).query||{}):{},nm={},rd={},byT={};
      (q.normalized||[]).forEach(x=>nm[x.from]=x.to);(q.redirects||[]).forEach(x=>rd[x.from]=x.to);
      Object.values(q.pages||{}).forEach(pg=>{if(pg.thumbnail&&!(pg.pageprops&&'disambiguation' in pg.pageprops))byT[pg.title]=pg.thumbnail.source});
      ch.forEach(c=>{let t=nm[c.q]||c.q;t=rd[t]||t;const u=byT[t];if(u){got(c,u);new Image().src=u}else miss.push(c)}); // new Image: la foto se descarga ya y queda en la caché del navegador
      saveC();
    }catch(e){miss.push(...ch.filter(c=>!c.img))}
    imgQW.push(...miss);if(!busyW)pumpW();
  }
  busyB=false}
function wantImg(list,front){
  (list||[]).forEach(c=>{if(!c||c.img)return;
    if(c.kind==='anime'){const k=imgQA.indexOf(c);if(k>=0){if(front&&k>0){imgQA.splice(k,1);imgQA.unshift(c)}return}
      if(c.done)return;c.done=true;front?imgQA.unshift(c):imgQA.push(c);return}
    if(IMGC[c.n]){c.done=true;c.img=IMGC[c.n];imgShown(c);return} // caché: al instante
    const k=imgQW.indexOf(c);if(k>=0){if(front&&k>0){imgQW.splice(k,1);imgQW.unshift(c)}return}
    const j=wkPend.indexOf(c);if(j>=0){if(front&&j>0){wkPend.splice(j,1);wkPend.unshift(c)}return}
    if(c.done)return;c.done=true;front?wkPend.unshift(c):wkPend.push(c)});
  if(imgQA.length&&!busyA)pumpA();
  if(wkPend.length&&!busyB)pumpB();
}
// FOTO DE PERFIL: siempre un personaje del juego (su foto o, mientras no hay, su emoji). Nunca fotos subidas por usuarios.
function avInner(n){const c=n&&byN.get(n);return c?(c.img?`<img src="${c.img}" alt="${c.n}" loading="lazy">`:c.e):''}
function padAv(p){const n=(net&&net.avs&&net.avs[p])||(CPU&&CPU.avs&&CPU.avs[p]);return n&&byN.has(n)?`<div class="pad pav" data-n="${n}">${avInner(n)}</div>`:''}
function imgShown(c){
  if(cur&&cur.n===c.n){const e=$('pic').querySelector('.e');if(e)e.outerHTML=lotImg(c)}
  if(P&&P.some(p=>p.c.some(x=>x.n===c.n)))render();
  document.querySelectorAll('[data-n]').forEach(e=>{if(e.dataset.n===c.n)(e.matches('.fc')?e.querySelector('.sp'):e).innerHTML=`<img src="${c.img}" alt="">`});
}
scanLocal();
// si una foto falla al cargar, vuelve al emoji en vez de mostrar el icono roto
document.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG')return;const c=byN.get(im.alt);
  if(c){c.img='';c.loc=0;im.outerHTML=`<div class="e">${c.e}</div>`}else im.style.visibility='hidden'},true);

/* ---------- FONDOS: escena animada por defecto; si existe bg/anime.gif|mp4|webm|webp|jpg|png (idem ufc y futbol) se usa en su lugar ---------- */
const BGX=['mp4','webm','gif','webp','jpg','png'];
const probeVid=s=>new Promise(ok=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>ok(s);v.onerror=()=>ok(0);v.src=s;setTimeout(()=>ok(0),2500)});
async function bgFile(n){if(await assetsReady){for(const x of BGX){const s=assetUrl('bg',n+'.'+x);if(s)return s}return 0}
  return (await Promise.all(BGX.map(x=>(x==='mp4'||x==='webm'?probeVid:tryLoad)('bg/'+n+'.'+x)))).find(Boolean)}
async function paintBg(el,n){
  const s=await bgFile(n);if(!s)return;
  el.querySelectorAll('.media').forEach(m=>m.remove());
  el.insertAdjacentHTML('afterbegin',/\.(mp4|webm)$/.test(s)?`<video class="media" src="${s}" autoplay muted loop playsinline></video>`:`<img class="media" alt="" src="${s}">`);
  el.classList.add('custom');
}
function initFx(el){
  if(el.dataset.fx)return;el.dataset.fx=1;
  const k=el.classList.contains('fx-anime')?'a':'o';let h='';
  if(k==='a')for(let i=0;i<18;i++)h+=`<s class="pt" style="left:${rnd(0,100)}%;width:${rnd(8,15)}px;height:${rnd(11,20)}px;animation-duration:${rnd(7,15)}s;animation-delay:-${rnd(0,15)}s"></s>`;
  else for(let i=0;i<3;i++)h+=`<s class="bm" style="left:${10+i*33}%;animation-delay:-${i*1.7}s;animation-duration:${4+i}s"></s>`;
  el.insertAdjacentHTML('beforeend',h);
}
function gameBg(c){
  document.body.classList.add('ingame');
  const g=$('gbg'),k=c==='ufc'?'ufc':c==='futbol'?'futbol':'anime';
  document.body.classList.toggle('night',k==='anime');g.dataset.fx='';g.style.display='block';
  if(c==='futbol'){g.className='fx fx-foot fx-stadium';g.innerHTML='<i></i><b></b>';initFx(g);return} // fútbol: estadio con focos, sin foto
  if(k==='anime'){g.className='fx-auction';g.innerHTML=gavelScene();return} // anime: sin foto de fondo; martillos de subasta en vectorial
  g.className='fx fx-'+k;g.innerHTML='<i></i><b></b>';initFx(g);paintBg(g,k);
}
/* ---------- FONDO DE SUBASTA (anime): martillos que golpean su base, paletas de puja que suben y dos martillos grandes que reaccionan a cada puja ---------- */
const GV_SYM=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="gv-h" viewBox="0 0 240 216"><path d="M84 111L212 113Q226 113 226 120Q226 127 212 127L84 129Z" fill="#f3e6c8" stroke="#0a0a0b" stroke-width="5" stroke-linejoin="round"/><circle cx="221" cy="120" r="11" style="fill:var(--band,#d62839)" stroke="#0a0a0b" stroke-width="5"/><rect x="82" y="104" width="14" height="32" rx="3" style="fill:var(--band,#d62839)" stroke="#0a0a0b" stroke-width="5"/><rect x="34" y="62" width="52" height="116" rx="7" fill="#f3e6c8" stroke="#0a0a0b" stroke-width="5"/><rect x="34" y="88" width="52" height="11" style="fill:var(--band,#d62839)" stroke="#0a0a0b" stroke-width="4"/><rect x="34" y="141" width="52" height="11" style="fill:var(--band,#d62839)" stroke="#0a0a0b" stroke-width="4"/><rect x="27" y="52" width="66" height="18" rx="4" fill="#f3e6c8" stroke="#0a0a0b" stroke-width="5"/><rect x="27" y="170" width="66" height="18" rx="4" fill="#f3e6c8" stroke="#0a0a0b" stroke-width="5"/></symbol>
<symbol id="gv-s" viewBox="0 0 240 216"><path d="M84 111L212 113Q226 113 226 120Q226 127 212 127L84 129Z"/><circle cx="221" cy="120" r="11"/><rect x="27" y="52" width="66" height="136" rx="6"/></symbol>
<symbol id="gv-p" viewBox="0 0 100 160"><rect x="42" y="84" width="16" height="70" rx="6" fill="#d62839" stroke="#0a0a0b" stroke-width="5"/><circle cx="50" cy="48" r="40" fill="#f3e6c8" stroke="#0a0a0b" stroke-width="5"/></symbol>
</defs></svg>`;
const gvOne=(cls,st)=>`<div class="${cls}" style="${st}"><svg viewBox="0 0 270 250" aria-hidden="true">
<rect x="26" y="202" width="108" height="24" rx="6" fill="#7a0f1d" stroke="#0a0a0b" stroke-width="5"/>
<g class="imp"><ellipse cx="80" cy="202" rx="56" ry="11" fill="none" stroke="var(--gc,#f3e6c8)" stroke-width="5"/><path d="M28 182L12 170M132 182L148 170M80 176V156" stroke="var(--gc,#f3e6c8)" stroke-width="5" stroke-linecap="round"/></g>
<g class="ham"><use href="#gv-s" x="29" y="19" width="240" height="216" fill="var(--gs,#3a0710)"/><use href="#gv-h" x="20" y="10" width="240" height="216"/></g></svg></div>`;
function gavelScene(){
  const A=[[5,9,125,3.4,-.4,-1,.24],[31,3,92,2.9,-1.8,1,.17],[61,7,104,3.8,-2.6,-1,.2],[90,14,132,3.1,-1.1,1,.24],[13,47,84,4.2,-3,1,.15],
           [83,49,90,3.6,-.9,-1,.15],[47,80,112,3.3,-2.2,1,.2],[23,86,74,2.7,-.3,-1,.13],[71,90,80,4,-1.5,1,.13]];
  const N=[5,12,20,3,8,15,2,10];
  return GV_SYM+'<div class="gv-amb">'+A.map(([x,y,s,d,dl,m,o])=>gvOne('gv',`left:${x}%;top:${y}%;--s:${s}px;--d:${d}s;--dl:${dl}s;--m:${m};--o:${o}`)).join('')
    +N.map((n,i)=>`<div class="gp" style="--x:${6+i*12.5}%;--s:${46+(i*17)%30}px;--d:${16+(i*7)%10}s;--dl:-${(i*5.3)%22}s;--o:${.1+(i%3)*.04}"><svg viewBox="0 0 100 160" aria-hidden="true"><use href="#gv-p" width="100" height="160"/><text x="50" y="62" text-anchor="middle">${n}</text></svg></div>`).join('')+'</div>'
    +gvOne('gv-big p0','--band:var(--s0);--gc:var(--s0);--gs:color-mix(in srgb,var(--s0) 35%,#000)')+gvOne('gv-big p1','--band:var(--s1);--gc:var(--s1);--gs:color-mix(in srgb,var(--s1) 35%,#000)')
    +'<i class="gv-glow p0"></i><i class="gv-glow p1"></i>';
}
function gavel(p,big){ // martillazo del lado de quien puja (y más fuerte al vender)
  const g=$('gbg');if(!g||!g.classList.contains('fx-auction'))return;
  [g.querySelector('.gv-big.p'+sideOf(p)),g.querySelector('.gv-glow.p'+sideOf(p))].forEach(el=>{if(!el)return;el.classList.remove('slam','sold');void el.getBoundingClientRect();el.classList.add(big?'sold':'slam')});
}
document.querySelectorAll('.fx-anime,.fx-ufc,.fx-foot').forEach(e=>{initFx(e);paintBg(e,e.classList.contains('fx-anime')?'anime':e.classList.contains('fx-ufc')?'ufc':'futbol')});


/* ---------- LOGO: se busca en pics/ y fotos/ (varios nombres y extensiones); si no hay ninguno, se muestra el nombre en grande ---------- */
(function(){
  const h=document.querySelector('h1.brandimg'),im=h&&h.querySelector('.logoimg');if(!im)return;
  const cands=names=>['pics/','fotos/'].flatMap(d=>names.flatMap(n=>['png','webp','svg','png.png'].map(x=>d+n+'.'+x)));
  const probe=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(src);i.onerror=()=>r(0);i.src=src});
  const first=async list=>{if(await assetsReady){for(const s of list){const i=s.indexOf('/'),u=assetUrl(s.slice(0,i),s.slice(i+1));if(u)return u}return 0}
    for(let i=0;i<list.length;i+=4){const r=(await Promise.all(list.slice(i,i+4).map(probe))).find(Boolean);if(r)return r}return 0};
  first(cands(['LogoBidVerse','logo-light','Logo-light','logo','Logo','BidverseLogo'])).then(s=>{
    if(!s){console.warn('BidVerse: no encuentro el logo. Pon pics/logo.png junto a index.html.');im.outerHTML='<span class="wordmark">BidVerse</span>';return} // solo se cambia la imagen: el enlace al inicio se queda
    im.src=s;
  });
})();