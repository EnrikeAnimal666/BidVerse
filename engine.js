/* BidVerse · MOTOR DE REGLAS
   Sin DOM, sin setTimeout, sin Date: solo estado + reglas. Corre igual en el navegador (window.BidEngine) y en Node (require).
   Quien lo use (el cliente hoy, el servidor mañana) llama a las acciones y recibe { ev, wait }:
     ev   = lista de eventos que han ocurrido (para pintarlos o enviarlos a los jugadores)
     wait = null, o { ms, act:'close'|'next' } = "llámame a close()/next() dentro de ms milisegundos"
   El reloj de 1 segundo lo pone quien use el motor: mientras g.phase==='bidding' llama a tick(g) cada segundo.
   Los jugadores son 0 y 1. Las tarjetas son los objetos de POOLS.anime / UFC (necesitan n, pw, cls, sty…). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BidEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '2026-12-17-auto';
  const CFG = { anime: { start: 20 }, ufc: { start: 40 }, futbol: { start: 100 } }, MAXC = 3, SECS = 10;
  // Fútbol: se subasta por posiciones (porteros, defensas, medios, delanteros), igual que la UFC por categorías.
  // Antes de pujar cada jugador elige su formación (FORMS) y eso fija cuántos necesita de cada posición: con un 5-3-2 puja por 5 defensas,
  // 3 medios y 2 delanteros. Sin elegir, 4-3-3. FUT_DIVS da el orden de la subasta (y los huecos del 4-3-3).
  const FUT_DIVS = [{ k: 'GK', n: 1 }, { k: 'DEF', n: 4 }, { k: 'MID', n: 3 }, { k: 'FWD', n: 3 }];
  const NONE = () => ({ ev: [], wait: null });

  /* ---------- FORMACIONES (las 44 de EA SPORTS FC 27) ----------
     Cada formación es una lista de líneas, de atrás adelante, igual que su nombre (4-2-3-1 = 4 líneas de 4, 2, 3 y 1).
     La primera línea son los defensas, la última los delanteros y las de en medio los centrocampistas: 3-5-2 = 3 DEF · 5 MED · 2 DEL.
     Cada hueco: "POS@u,v" · POS = posición de FC (LB CB RB LWB RWB · CDM CM LM RM CAM · LW ST RW)
     u = altura (0 su portería … 1 la rival) · v = banda (−1 izquierda … 1 derecha, mirando a la portería rival). Las usan el partido 2D y el 3D. */
  const B3 = 'CB@.17,-.4 CB@.15,0 CB@.17,.4', B4 = 'LB@.22,-.68 CB@.17,-.24 CB@.17,.24 RB@.22,.68';
  const B5W = 'LWB@.27,-.8 CB@.16,-.36 CB@.14,0 CB@.16,.36 RWB@.27,.8', B5 = 'LB@.21,-.76 CB@.16,-.36 CB@.14,0 CB@.16,.36 RB@.21,.76';
  const ST2 = 'ST@.65,-.18 ST@.65,.18', ST1 = 'ST@.66,0', W3 = 'LW@.62,-.7 ST@.66,0 RW@.62,.7';
  const FORM_SRC = {
    '3-1-4-2': [B3, 'CDM@.29,0', 'LM@.45,-.76 CM@.41,-.24 CM@.41,.24 RM@.45,.76', ST2],
    '3-4-1-2': [B3, 'LM@.42,-.76 CM@.37,-.24 CM@.37,.24 RM@.42,.76', 'CAM@.52,0', ST2],
    '3-4-2-1': [B3, 'LM@.42,-.78 CDM@.33,-.22 CM@.36,.22 RM@.42,.78', 'CAM@.55,-.3 CAM@.55,.3', 'ST@.67,0'],
    '3-4-3': [B3, 'LM@.42,-.78 CM@.36,-.22 CM@.36,.22 RM@.42,.78', 'LW@.61,-.62 ST@.66,0 RW@.61,.62'],
    '3-4-3 Flat': [B3, 'LM@.4,-.74 CM@.4,-.25 CM@.4,.25 RM@.4,.74', 'LW@.65,-.6 ST@.65,0 RW@.65,.6'],
    '3-5-2': [B3, 'LM@.43,-.78 CDM@.32,-.22 CAM@.5,0 CDM@.32,.22 RM@.43,.78', ST2],
    '4-1-2-1-2': [B4, 'CDM@.3,0', 'CM@.41,-.34 CM@.41,.34', 'CAM@.52,0', ST2],
    '4-1-2-1-2 (2)': [B4, 'CDM@.3,0', 'LM@.43,-.7 RM@.43,.7', 'CAM@.52,0', ST2],
    '4-1-2-1-2 Narrow': [B4, 'CDM@.3,0', 'CM@.4,-.26 CM@.4,.26', 'CAM@.51,0', 'ST@.64,-.15 ST@.64,.15'],
    '4-1-2-1-2 Wide': [B4, 'CDM@.31,0', 'LM@.45,-.78 RM@.45,.78', 'CAM@.53,0', 'ST@.65,-.2 ST@.65,.2'],
    '4-1-3-2': [B4, 'CDM@.3,0', 'LM@.44,-.74 CM@.42,0 RM@.44,.74', ST2],
    '4-1-4-1': [B4, 'CDM@.3,0', 'LM@.45,-.74 CM@.42,-.24 CM@.42,.24 RM@.45,.74', ST1],
    '4-2-1-3': [B4, 'CDM@.31,-.2 CDM@.31,.2', 'CAM@.48,0', W3],
    '4-2-2-2': [B4, 'CDM@.31,-.22 CDM@.31,.22', 'CAM@.5,-.5 CAM@.5,.5', ST2],
    '4-2-3-1': [B4, 'CDM@.31,-.2 CDM@.31,.2', 'LM@.52,-.7 CAM@.5,0 RM@.52,.7', ST1],
    '4-2-3-1 (2)': [B4, 'CDM@.31,-.2 CDM@.31,.2', 'CAM@.5,-.42 CAM@.52,0 CAM@.5,.42', ST1],
    '4-2-3-1 Narrow': [B4, 'CDM@.31,-.18 CDM@.31,.18', 'CAM@.5,-.3 CAM@.51,0 CAM@.5,.3', ST1],
    '4-2-3-1 Wide': [B4, 'CDM@.31,-.22 CDM@.31,.22', 'LM@.55,-.78 CAM@.5,0 RM@.55,.78', ST1],
    '4-2-4': [B4, 'CM@.38,-.22 CM@.38,.22', 'LW@.62,-.72 ST@.66,-.18 ST@.66,.18 RW@.62,.72'],
    '4-3-1-2': [B4, 'CM@.39,-.4 CM@.36,0 CM@.39,.4', 'CAM@.51,0', ST2],
    '4-3-2-1': [B4, 'CM@.38,-.4 CM@.35,0 CM@.38,.4', 'CAM@.55,-.3 CAM@.55,.3', 'ST@.67,0'],
    '4-3-3': [B4, 'CM@.42,-.36 CDM@.33,0 CM@.42,.36', W3],
    '4-3-3 (2)': [B4, 'CM@.43,-.32 CDM@.3,0 CM@.43,.32', W3],
    '4-3-3 (3)': [B4, 'CM@.39,-.34 CAM@.5,0 CM@.39,.34', W3],
    '4-3-3 (4)': [B4, 'CM@.41,-.42 CM@.41,0 CM@.41,.42', W3],
    '4-3-3 Attack': [B4, 'CM@.42,-.34 CAM@.53,0 CM@.42,.34', 'LW@.65,-.72 ST@.68,0 RW@.65,.72'],
    '4-3-3 Defend': [B4, 'CDM@.3,-.22 CM@.43,0 CDM@.3,.22', 'LW@.6,-.68 ST@.65,0 RW@.6,.68'],
    '4-3-3 Flat': [B4, 'CM@.4,-.36 CM@.4,0 CM@.4,.36', 'LW@.64,-.72 ST@.65,0 RW@.64,.72'],
    '4-3-3 Holding': [B4, 'CM@.45,-.3 CDM@.28,0 CM@.45,.3', W3],
    '4-4-1-1 Midfield': [B4, 'LM@.43,-.72 CM@.37,-.22 CM@.37,.22 RM@.43,.72', 'CAM@.54,0', 'ST@.67,0'],
    '4-4-2': [B4, 'LM@.44,-.72 CM@.38,-.22 CM@.38,.22 RM@.44,.72', ST2],
    '4-4-2 (2)': [B4, 'LM@.41,-.7 CM@.35,-.2 CM@.35,.2 RM@.41,.7', 'ST@.62,-.14 ST@.62,.14'],
    '4-4-2 Flat': [B4, 'LM@.4,-.72 CM@.4,-.24 CM@.4,.24 RM@.4,.72', 'ST@.65,-.2 ST@.65,.2'],
    '4-4-2 Holding': [B4, 'LM@.44,-.72 CDM@.31,-.18 CM@.43,.18 RM@.44,.72', ST2],
    '4-5-1': [B4, 'LM@.45,-.76 CM@.4,-.32 CM@.36,0 CM@.4,.32 RM@.45,.76', ST1],
    '4-5-1 (2)': [B4, 'LM@.46,-.76 CDM@.32,-.22 CAM@.52,0 CDM@.32,.22 RM@.46,.76', ST1],
    '4-5-1 Attack': [B4, 'LM@.5,-.76 CM@.4,-.24 CAM@.54,0 CM@.4,.24 RM@.5,.76', ST1],
    '4-5-1 Flat': [B4, 'LM@.4,-.8 CM@.4,-.4 CM@.4,0 CM@.4,.4 RM@.4,.8', ST1],
    '5-2-1-2': [B5W, 'CM@.38,-.24 CM@.38,.24', 'CAM@.5,0', ST2],
    '5-2-3': [B5W, 'CM@.38,-.24 CM@.38,.24', 'LW@.61,-.62 ST@.66,0 RW@.61,.62'],
    '5-3-2': [B5W, 'CM@.4,-.36 CM@.37,0 CM@.4,.36', ST2],
    '5-3-2 Holding': [B5W, 'CM@.44,-.3 CDM@.28,0 CM@.44,.3', ST2],
    '5-4-1': [B5W, 'LM@.43,-.74 CM@.38,-.22 CM@.38,.22 RM@.43,.74', 'ST@.65,0'],
    '5-4-1 Flat': [B5, 'LM@.38,-.72 CM@.38,-.24 CM@.38,.24 RM@.38,.72', 'ST@.63,0'],
  };
  const FORMS = Object.keys(FORM_SRC), FORM0 = '4-3-3', FORMC = new Map();
  const isForm = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(FORM_SRC, k);
  // form(k) = { k, slots: 11 × { pos, cls: GK|DEF|MID|FWD, u, v } (portero, defensas, medios y delanteros, cada línea de izquierda a derecha), need: { GK, DEF, MID, FWD } }
  function form(k) {
    if (!isForm(k)) k = FORM0;
    let f = FORMC.get(k); if (f) return f;
    const L = FORM_SRC[k], slots = [{ pos: 'GK', cls: 'GK', u: .03, v: 0 }];
    L.forEach((s, li) => s.split(' ').forEach(t => { const [pos, uv] = t.split('@'), [u, v] = uv.split(',').map(Number); slots.push({ pos, cls: li === 0 ? 'DEF' : li === L.length - 1 ? 'FWD' : 'MID', u, v }); }));
    const need = { GK: 0, DEF: 0, MID: 0, FWD: 0 }; slots.forEach(s => { need[s.cls]++; });
    f = { k, slots, need }; FORMC.set(k, f); return f;
  }
  const formNeeds = k => Object.assign({}, form(k).need);

  /* ---------- utilidades (siempre con el rng recibido: en el servidor será criptográfico) ---------- */
  const pad2 = n => String(n).padStart(2, '0');
  const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rndi = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (rng, a) => a[rndi(rng, 0, a.length - 1)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (rng, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* MAZO DE ANIME. Barajado sin más, el 40 % eran débiles y salían rachas largas de flojos: la subasta se hacía aburrida. Ahora es
     todo al azar (cualquiera, rotos incluidos, puede salir en cualquier momento), salvo que:
       · los débiles (poder < 400) salen 4 veces menos: más o menos 1 de cada 7 lotes
       · el primer lote nunca es débil, y nunca salen más de 2 débiles seguidos: después sale uno fuerte (600+) seguro
       · Light Yagami no cuenta como débil: con la Death Note se lleva a cualquiera (vpw = su valor real, también para la CPU). Además sale
         5 veces más que cualquier otro (LIGHTW: en ~1 de cada 4 partidas; con el peso normal casi nunca salía) y vale como fuerte para
         abrir la subasta o cortar una racha de débiles
     Rotos (poder ≥ 900: God, Zeno, La Verdad, Gran Sacerdote, Whis, Saitama, Goku, Beerus): salen como cualquier otro.
     Para que no compense guardarse el dinero y esperar, el reparto de los lotes sin pujas cuenta el dinero que le queda a cada uno (giveRandom). */
  const ROTO_PW = 900, WEAK = 400, STRONG = 600, WRUN = 2, WEAKW = .25, LIGHTW = 5;
  const vpw = c => c.tr === 'dnote' ? 650 : c.pw || 0;
  const tierOf = c => { const v = vpw(c); return v < WEAK ? 0 : v < STRONG ? 1 : 2; };
  const deckW = c => c.tr === 'dnote' ? LIGHTW : vpw(c) < WEAK ? WEAKW : 1;
  function animeDeck(rng, pool) {
    const left = pool.slice(), deck = [];
    const draw = ok => { // sorteo ponderado entre los que cumplen ok; si no queda ninguno, entre todos
      const can = left.filter(ok), from = can.length ? can : left;
      let r = rng() * from.reduce((s, c) => s + deckW(c), 0);
      for (const c of from) if ((r -= deckW(c)) < 0) return c;
      return from[from.length - 1];
    };
    let run = 0;
    while (left.length) {
      const c = !deck.length ? draw(c => tierOf(c) > 0)   // el primero nunca es débil
        : run >= WRUN ? draw(c => tierOf(c) === 2)        // tras 2 débiles, uno fuerte seguro
        : draw(() => true);
      left.splice(left.indexOf(c), 1); deck.push(c); run = tierOf(c) ? 0 : run + 1;
    }
    return deck;
  }

  /* ---------- LOTES ESPECIALES (anime · BidVerse 2.0) ----------
     Desde el 2.º lote cualquiera puede salir especial (nunca dos seguidos), con el mismo rng que el resto (el servidor decide):
       · gold  LOTE DORADO (~1 de cada 7 lotes; casi una por partida): quien se lo lleva pagando recupera la mitad de lo que ha pagado (hacia abajo: $1 → nada).
               Se puja más fuerte por él: es la chispa de las guerras de pujas
       · mys   LOTE MISTERIOSO (~1 de cada 9 lotes): nadie sabe quién es hasta que se adjudica (o se descarta). Solo se ve su serie y su
               nivel de poder (hintOf: banda 0 <400 · 1 400-599 · 2 600-799 · 3 800-899 · 4 900+). Online el servidor ni siquiera manda
               el nombre mientras se puja (rooms.js · snap); en local la página lo sabe pero lo tapa
     Las cartas compradas llevan gold / mys (solo para pintarlas) y los eventos de cierre (sold, discard, noBids) llevan sp. */
  const SP_GOLD = .2, SP_MYS = .15, SP_BANDS = [400, 600, 800, 900];
  const bandOf = c => { const v = vpw(c); let b = 0; while (b < SP_BANDS.length && v >= SP_BANDS[b]) b++; return b; };
  const hintOf = c => c ? { a: c.a, b: bandOf(c) } : null;
  const spRoll = g => { if (g.cat !== 'anime' || g.idx < 1 || g.sp) return ''; const r = g.rng(); return r < SP_GOLD ? 'gold' : r < SP_GOLD + SP_MYS ? 'mys' : ''; };
  const spTag = g => g.sp ? { [g.sp]: true } : null, spEv = g => g.sp ? { sp: g.sp } : null; // marca de la carta · del evento

  /* ---------- estado ---------- */
  function create({ cat, pool, divs = [], rng = Math.random, forms }) {
    if (!CFG[cat]) throw new Error('categoría desconocida: ' + cat);
    if (cat === 'futbol' && !(divs && divs.length)) divs = FUT_DIVS;
    const deck = cat !== 'anime'
      ? divs.flatMap(d => shuffle(rng, pool.filter(x => x.cls === d.k)))
      : animeDeck(rng, pool);
    const g = {
      cat, rng, divs, deck, idx: -1, dv: '', cur: null, sp: '', bid: 0, leader: -1, left: SECS, free: -1, fp: false,
      passed: [false, false], skips: [2, 2], locked: false,
      phase: 'idle', // idle → bidding → (forced) → closing → … → fight
      P: [{ m: CFG[cat].start, c: [] }, { m: CFG[cat].start, c: [] }],
    };
    if (cat === 'futbol') { g.form = [0, 1].map(p => form(forms && forms[p]).k); g.needs = g.form.map(formNeeds); }
    return g;
  }
  // Fútbol: cada jugador elige su formación antes de que salga el primer lote. Devuelve false si no se puede (ya empezó o no existe).
  function setForm(g, p, k) {
    if (!g || g.cat !== 'futbol' || (p !== 0 && p !== 1) || g.phase !== 'idle' || g.idx >= 0 || !isForm(k)) return false;
    g.form[p] = k; g.needs[p] = formNeeds(k); return true;
  }

  // anime: hasta 3 personajes · UFC: un peleador por categoría · fútbol: los huecos que pide la formación de cada uno (dv = categoría/posición en subasta)
  const DIVC = g => g.cat !== 'anime';
  const need = (g, k, p) => { if (g.needs && g.needs[p]) return g.needs[p][k] || 0; const d = (g.divs || []).find(d => d.k === k); return (d && d.n) || 1; };
  const can = (g, p) => DIVC(g) ? g.P[p].c.filter(c => c.cls === g.dv).length < need(g, g.dv, p) : g.P[p].c.length < MAXC;
  const out = (g, p) => !can(g, p) || g.P[p].m < 1;
  const divEnd = g => { let n = g.idx; while (n < g.deck.length && g.deck[n].cls === g.dv) n++; return n; };
  /* Lote gratis (g.free = quien se lo puede quedar sin pagar). Hay dos motivos:
       · el rival no puede pujar (sin dinero o sin hueco): g.fp = false
       · el rival ha pasado (saltado) este lote:          g.fp = true
     gives(g, p): pasar ahora le regala el lote al rival sin gastar saltos (el rival no tiene dinero pero sí hueco). */
  const gives = (g, p) => g.free === p && !g.fp && can(g, 1 - p);

  /* ---------- subasta ---------- */
  function next(g) {
    if (!['idle', 'closing', 'dealt'].includes(g.phase)) return NONE();
    g.idx++;
    if (DIVC(g) && (g.idx >= g.deck.length || g.deck[g.idx].cls !== g.dv || (!can(g, 0) && !can(g, 1)))) { // categoría cerrada: pasa a la siguiente
      if (g.idx < g.deck.length && g.deck[g.idx].cls === g.dv) g.idx = divEnd(g);
      if (g.idx < g.deck.length) { g.dv = g.deck[g.idx].cls; g.skips = [2, 2]; }
    }
    if (g.idx >= g.deck.length || (g.cat === 'anime' && !can(g, 0) && !can(g, 1))) {
      g.locked = true; g.phase = 'fight'; g.sp = '';
      return { ev: [{ t: 'finish' }], wait: null };
    }
    g.cur = g.deck[g.idx]; g.bid = 0; g.leader = -1; g.left = SECS; g.free = -1; g.fp = false; g.sp = spRoll(g);
    const e = [can(g, 0), can(g, 1)], b = [e[0] && g.P[0].m >= 1, e[1] && g.P[1].m >= 1], dead = e[0] && e[1] && !b[0] && !b[1];
    if (e[0] && e[1]) { if (b[0] !== b[1]) g.free = b[0] ? 0 : 1; } else g.free = e[0] ? 0 : 1; // lote gratis para quien aún puede coger
    g.passed = [false, false]; if (g.free >= 0) g.passed[1 - g.free] = true;
    g.locked = dead; g.phase = 'bidding';
    const ev = [{ t: 'lot' }];
    if (dead) { const r = giveRandom(g, true); return { ev: ev.concat(r.ev), wait: r.wait }; } // nadie tiene dinero: este lote va a uno al azar
    if (g.free >= 0 && g.skips[g.free] <= 0 && !gives(g, g.free)) { // no le quedan descartes (y no puede regalárselo al rival): se lo lleva gratis
      g.locked = true; g.leader = g.free; g.phase = 'forced';
      return { ev: ev.concat({ t: 'forced' }), wait: { ms: 1600, act: 'close' } };
    }
    return { ev, wait: null };
  }

  function tick(g) {
    if (g.phase !== 'bidding') return NONE();
    g.left--;
    if (g.left <= 0) { const r = close(g, true); r.ev.unshift({ t: 'tick' }); return r; }
    return { ev: [{ t: 'tick' }], wait: null };
  }

  function place(g, p, raw) {
    if ((p !== 0 && p !== 1) || g.phase !== 'bidding' || g.locked || g.passed[p]) return NONE();
    if (g.free === p) { g.leader = p; g.bid = 0; return close(g, false); } // lote gratis: se lo queda
    const v = Math.floor(Number(raw)), err = (code, arg) => ({ ev: [{ t: 'err', p, code, arg }], wait: null });
    if (!v || v < 1) return err('errValid');
    if (v <= g.bid) return err('errOver', g.bid);
    if (v > g.P[p].m) return err('errMoney', g.P[p].m);
    g.bid = v; g.leader = p; g.left = SECS;
    // El rival no puede superarla (no le llega el dinero para pujar más: tiene $4 y pujas 4, o lo ha pujado todo y le subes): adjudicado al momento
    const o = 1 - p, maxed = !g.passed[o] && g.P[o].m <= v, closing = !!g.passed[o] || maxed, ev = [{ t: 'bid', p, amount: v, closing }];
    if (closing) { const r = close(g, false); if (maxed) r.ev.forEach(e => { if (e.t === 'sold') e.maxed = true; }); return { ev: ev.concat(r.ev), wait: r.wait }; }
    return { ev, wait: null };
  }

  function skip(g, p) {
    if ((p !== 0 && p !== 1) || g.phase !== 'bidding' || g.locked || g.leader === p) return NONE();
    if (g.leader >= 0) return close(g, false); // el otro va ganando: aceptas
    if (g.passed[p] || (g.skips[p] <= 0 && !gives(g, p))) return NONE(); // regalárselo al rival sin dinero no gasta saltos
    g.passed[p] = true;
    if (g.free === p) return close(g, false); // pasa quien tenía el lote gratis: regalo, descarte o los dos pasan
    // Pasa con el lote abierto: el rival se lo puede llevar GRATIS (y se lo lleva si no hace nada). Si a él tampoco le quedan saltos, ya es suyo.
    const o = 1 - p; g.free = o; g.fp = true; g.left = SECS;
    const ev = [{ t: 'pass', p }];
    if (g.skips[o] <= 0) { g.locked = true; g.leader = o; g.phase = 'forced'; ev.push({ t: 'forced' }); return { ev, wait: { ms: 1600, act: 'close' } }; }
    return { ev, wait: null };
  }

  function close(g, afk) {
    if (g.phase !== 'bidding' && g.phase !== 'forced') return NONE();
    g.locked = true; g.phase = 'closing';
    if (afk && g.leader < 0 && g.free >= 0) { g.leader = g.free; g.bid = 0; }
    const ev = [];
    if (g.leader >= 0) {
      const p = g.leader, cb = g.sp === 'gold' ? Math.floor(g.bid / 2) : 0; // lote dorado: le devuelven la mitad de lo pagado
      g.P[p].m -= g.bid - cb; g.P[p].c.push({ ...g.cur, paid: g.bid, free: g.free === p, ...spTag(g) });
      ev.push({ t: 'sold', p, price: g.bid, free: g.free === p, ...spEv(g), ...(cb ? { cb } : null) });
    } else if (afk) return giveRandom(g, false); // se acabó el tiempo sin pujas: SOLO este lote se reparte solo (equilibrado)
    else if (g.free >= 0 && !g.fp) { // pasa quien lo tenía gratis porque el rival no podía pujar
      const o = 1 - g.free;
      if (can(g, o)) { g.P[o].c.push({ ...g.cur, paid: 0, free: true, ...spTag(g) }); ev.push({ t: 'sold', p: o, price: 0, free: true, gift: true, ...spEv(g) }); } // el rival sin dinero pero con hueco se lo queda gratis (no cuesta saltos)
      else { g.skips[g.free] = Math.max(0, g.skips[g.free] - 1); ev.push({ t: 'discard', ...spEv(g) }); } // sin hueco en el rival: se descarta y cuesta un salto
    }
    else { ev.push({ t: 'noBids', ...spEv(g) }); g.skips = g.skips.map(s => Math.max(0, s - 1)); } // pasan los dos
    return { ev, wait: { ms: 2600, act: 'next' } };
  }

  /* Nadie puja (o nadie tiene dinero): el lote actual, y solo ese, se reparte solo. La subasta sigue.
     REPARTO EQUILIBRADO (no es una moneda al aire): cada equipo vale lo que sus personajes pasan (o no llegan) de la media de su
     categoría (anime: todo el mazo · UFC/fútbol: su división/posición); así un hueco vacío cuenta como uno normal.
     El lote va a quien deja los equipos más igualados: uno flojo (bajo la media) al que va más fuerte, uno bueno al que va más flojo.
     EL DINERO QUE LE QUEDA TAMBIÉN CUENTA: todo el dinero inicial vale lo mismo que el mejor personaje del mazo (lo que pasa de la media).
       · quien lo ha apostado todo (p. ej. se queda a 0 con Goku) va "fuerte": los flojos sin pujas le tocan a él, no al rival
       · quien no gasta y lo pasa todo va igual de "fuerte" por el dinero guardado: ya no se lleva gratis los buenos que nadie puja
     Solo se sortea si quedan empatados. El mensaje no cambia: sigue saliendo como "asignado al azar". */
  const avgOf = (g, c) => { const s = DIVC(g) ? g.deck.filter(x => x.cls === c.cls) : g.deck; return s.reduce((t, x) => t + vpw(x), 0) / (s.length || 1); };
  const cash = g => g.deck.reduce((t, c) => Math.max(t, vpw(c) - avgOf(g, c)), 0) / CFG[g.cat].start; // lo que vale $1
  const edge = (g, p, k) => g.P[p].c.reduce((t, c) => t + vpw(c) - avgOf(g, c), 0) + g.P[p].m * k;
  function giveRandom(g, broke) {
    g.locked = true; g.phase = 'closing';
    const o = [0, 1].filter(p => can(g, p));
    if (!o.length) return { ev: [{ t: 'discard', ...spEv(g) }], wait: { ms: 2600, act: 'next' } };
    let p = o[0];
    if (o.length > 1) {
      const k = cash(g), d = vpw(g.cur) - avgOf(g, g.cur), gap = edge(g, 0, k) - edge(g, 1, k), a = Math.abs(gap + d), b = Math.abs(gap - d); // a: diferencia si va al 0 · b: si va al 1
      p = Math.abs(a - b) < 1e-6 ? (g.rng() < .5 ? 0 : 1) : a < b ? 0 : 1;
    }
    g.leader = p; g.bid = 0;
    g.P[p].c.push({ ...g.cur, paid: 0, rand: true, ...spTag(g) });
    return { ev: [{ t: 'sold', p, price: 0, free: false, rand: true, broke: !!broke, ...spEv(g) }], wait: { ms: 2800, act: 'next' } };
  }

  /* ---------- ESTADÍSTICAS (anime) ----------
     Cada personaje tiene 5 estadísticas en la escala del poder (0-1000): STR fuerza · SPD velocidad · DUR resistencia · TEC técnica · ENE energía.
     Salen de su poder y de su perfil (B/S/T/M/D/U), con una pequeña variación fija por nombre. */
  const PRO = { A: [0, 0, 0, 0, 0], B: [60, -40, 50, -60, -10], S: [-40, 90, -50, 30, -30], T: [0, 30, -30, 90, -60], M: [-50, 0, -20, 10, 80], D: [0, -50, 100, -20, 10], U: [-60, 0, -20, 60, 50] };
  const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  function stats(c) {
    if (c.st) return c.st;
    const o = PRO[c.pr] || PRO.A, h = hsh(c.n), v = o.map((x, i) => Math.max(5, Math.min(1000, Math.round(c.pw + x * .6 + ((h >>> (i * 5)) % 31) - 15))));
    return c.st = { STR: v[0], SPD: v[1], DUR: v[2], TEC: v[3], ENE: v[4] };
  }
  /* PUNTOS DE VIDA (anime): cada personaje tiene su vida máxima, sobre todo por su resistencia (DUR) y algo por el resto.
     Crece en exponencial como el poder: ~400 PS un humano corriente, ~2.000 a media tabla, ~10.000 un dios.
     El duelo se sigue calculando en fracción de vida (0-1); el daño en puntos = fracción × vida máxima de quien lo recibe. */
  function hpMax(s) {
    if (!s) return 1000;
    const v = .7 * s.DUR + .3 * (s.STR + s.SPD + s.TEC + s.ENE) / 4;
    return Math.max(100, Math.round(400 * Math.pow(10, 1.4 * clamp(v, 0, 1100) / 1000) / 10) * 10);
  }

  /* ---------- DUELO (anime) v2 ----------
     Idea: diferencias pequeñas de poder = combate igualado; diferencias enormes = paliza. La ventaja crece despacio hasta ~250 puntos
     y muy deprisa a partir de ~250: con 300+ de diferencia el débil apenas araña al fuerte, aunque le sobren turnos o llegue herido
     (Pucci 450 no puede con Broly 880 ni con Made in Heaven). Calibrado con miles de duelos simulados (mismo perfil, sin daño previo):
       +50 → ~55 %   +100 → ~63 %   +150 → ~71 %   +250 → ~87 %   +300 → ~93 %   +400 → ~99 %   +500 → 100 %
     Mecánicas (todas salen en el guion para animarlas):
       · golpe / crítico                · técnica especial (gasta ki, más daño)   · esquiva (+ contraataque)
       · choque de técnicas: los dos lanzan su técnica a la vez y empujan; el que gana revienta al otro
       · despertar: la primera vez que un personaje baja del 33 % de vida puede (55 %) sacar su verdadero poder (+stats, recupera ki). Una vez por combate.
     Formas de pegar (v3): el daño sale de la misma fórmula; cambian el reparto y cómo se anima.
       · combo aéreo { cb: n }: lo lanza por los aires y encadena n golpes (3-5) hasta estamparlo contra el suelo (×1,35). Más si es más hábil
       · agarre { gr: 1 }: lo agarra y lo estrella contra el suelo. No se esquiva (salvo Ultra Instinto / Intocable), ×1,15. Más si es de fuerza bruta
       · golpe cruzado { tx: 1|2 }: los dos se golpean a la vez (×0,8 cada uno). Solo si el que recibe no es mucho menos hábil
       · bloqueo { bk: 1 }: el que recibe para el golpe con la guardia (×0,4, nunca crítico); si aun así lo tumba, le rompe la guardia
       · ataque definitivo { ul: 1 }: 1 vez por duelo, por debajo del 45 % de vida y con ki de sobra (60 %): su técnica insignia ×1,7
     La vida y el ki que le quedan al ganador pasan al siguiente duelo (el ki se recupera un poco entre duelos). */
  const AN = { FORM: 80, K1: 7000, K3: 900, GAP: 250, K4: 40000, BASE: .19, KS: 3000, KA: 2600, AWK: 55, AWHP: .33, AWP: .55, SPC: .34, REGEN: .05, CAP: 80,
    CMB: .12, CBX: 1.35, GRAB: .05, GRB: .03, GRX: 1.15, TRADE: .04, TRX: .8, BLK: .06, BKX: .4, ULHP: .45, ULC: .6, ULP: .6, ULX: 1.7 }; // formas de pegar (v3)
  const ex = d => d / AN.K1 + Math.sign(d) * (Math.pow(Math.abs(d) / AN.K3, 3) + Math.pow(Math.max(0, Math.abs(d) - AN.GAP), 2) / AN.K4); // lineal suave + cúbico + un extra a partir de 250 de diferencia (las diferencias enormes son palizas)
  const mul = d => Math.pow(10, ex(d));
  /* ---------- RASGOS (anime): habilidades propias de algunos personajes. La clave está en data-anime.js (TRAITS) y llega como c.tr ----------
     COMPARTIDOS
       touch   God: actúa primero y borra al rival de un solo toque
       inf     Infinito: los 2 primeros ataques que recibe no le llegan
       time    Tiempo detenido: 1 vez por duelo, 2 golpes seguidos imposibles de esquivar
       ui      Intocable: el rival falla un 18 % más
       req     Requiem: anula el primer golpe que le dejaría K.O. y el rival no puede despertar
       serious Golpe serio: tras recibir 3 golpes, su siguiente ataque quita al menos un 55 % de vida (atraviesa el Infinito)
       domain  Expansión de dominio: 1 vez por duelo (gasta 50 % de ki): sus 4 siguientes ataques no fallan y hacen un 40 % más
       regen   Regeneración: por debajo del 60 % de vida se cura un 7 % al actuar (hasta 4 veces por duelo)
       adapt   Adaptación: cada golpe que recibe le hace un 10 % menos de daño (hasta 4 veces)
       gen     Genjutsu: en su primer turno deja al rival 2 turnos sin actuar
       rage    Furia: por debajo del 40 % de vida pega un 30 % más
       sun     The One: sus 4 primeros turnos pega un 50 % más
     ÚNICAS (una por personaje icónico)
       ultra     Goku: el rival falla un 22 % más y cada esquiva es un contraataque a plena potencia
       ego       Vegeta: Ultra Ego. 1 vez por duelo, cuando quiera: se transforma (+EGOB a todo y recupera EGOE de ki). Ya transformado se
                 crece con el dolor: cada golpe que recibe le sube EGO a todo y le da EGOK de ki (hasta EGON veces). En el táctico es su ★;
                 en el automático se transforma solo en cuanto le hieren (sin perder el turno)
       hakai     Beerus: 1 vez, si el rival baja del 35 %, lo destruye
       erase     Zeno: al empezar el duelo, 50 % de borrar al rival
       rewind    Whis: 1 vez, deshace el primer golpe de 15 %+ y el rival pierde un turno
       copy      Garou: cuando le alcanza una técnica la copia y la devuelve (2 veces)
       clones    Naruto: en sus 3 primeros ataques un clon también golpea (60 %)
       amaterasu Sasuke: su primer golpe prende llamas negras: el rival pierde un 4 % en cada turno (8 turnos)
                 (aparte, cualquier técnica llamada Amaterasu —la de Itachi— pega un 35 % más y también prende las llamas)
       meteor    Madara: empieza el duelo con 2 meteoritos (esquivables si el rival es más rápido)
       tsukuyomi Itachi: en su primer turno el rival pierde 2 turnos, un 12 % de vida y un 30 % de ki
       kamui     Kakashi: la primera técnica del rival se va a otra dimensión
       gates     Might Guy: 1 vez por debajo del 35 %: Night Guy (60 %+) a cambio de quemarse el cuerpo
       gear5     Luffy: 1 vez por debajo del 50 %: +25 % de vida, +70 a todo y acierta más
       asura     Zoro: +15 % de críticos y sus críticos pegan ×2,4
       quake     Barbablanca: sus técnicas tienen un 50 % de dejar al rival sin turno
       haki      Shanks: el rival con 200 de poder menos se desmaya; el resto pierde su primer turno
       mugetsu   Ichigo: 1 vez por debajo del 30 %: golpe de 65 %+, y después pierde sus poderes
       kyoka     Aizen: los 2 primeros ataques del rival golpean una ilusión
       shrine    Sukuna: dominio (como domain) y además los cortes hieren al rival un 5 % cada turno mientras dura
       bflash    Yuji: 15 % de Destello Negro en sus golpes (×2,5, recupera ki); +10 % tras cada uno
       jackpot   Hakari: cada turno 12 % de premio: se cura entero y los 4 golpes siguientes se regeneran al instante
       rumbling  Eren: 1 vez por debajo del 40 %: 3 pisotones de Colosales imposibles de esquivar
       ackerman  Levi y Mikasa: +1 % de daño por cada 8 de poder que el rival tenga de más (hasta +80 %)
       adult     Gon: 1 vez por debajo del 30 %: +220 a todo 3 turnos; después se consume (−150)
       rose      Netero: al caer, la Rosa del Pobre le hace un 50 % al rival
       steal     Chrollo: roba la habilidad del rival al empezar el duelo (menos el Toque de Dios)
       chain     Kurapika: mata al instante a la Brigada Fantasma; contra el resto, Emperor Time (+90, −3 % de vida por turno)
       hinokami  Tanjiro: tras su primera técnica encadena 3 más sin gastar ki
       anti      Asta: anula la habilidad del rival (menos el Death Note) y las técnicas le hacen un 40 % menos
       zawarudo  Dio: 1 vez: detiene el tiempo, un golpe y remata con una apisonadora
       heaven    Pucci: el tiempo se acelera: tiene al menos el 60 % de los turnos
       counter   Meliodas: devuelve la primera técnica del rival con el doble de fuerza
       arise     Sung Jin-Woo: al empezar el duelo atacan sus sombras: 2 + 1 por rival derrotado (hasta 5); cada una pega con su fuerza (~13 % a uno de su nivel).
                 Además se cura (poción del Sistema): 2 veces por duelo, por debajo del 60 %, +15 %. Si está muy tocado (< 25 %) ya no puede
       geass     Lelouch: una orden por persona: el primer ataque del rival se vuelve contra él
       eclipse   Griffith: 1 vez por combate, al quedar muy tocado (< 30 %) o si un golpe lo iba a tumbar, celebra el Eclipse: sacrifica a la
                 Banda del Halcón y renace como Femto al 80 %, +100 a todo el resto del combate (también en los duelos siguientes),
                 y los apóstoles hieren al rival un 10 %. No le cuesta ningún compañero
       supreme   Gran Sacerdote: anula la habilidad de cualquier rival con menos poder que él y el rival falla un 30 % más (instinto de ángel)
       creator   Absolute Being: abre cada duelo con 3 Fragmentos de Luz (los Gobernantes) que no se pueden esquivar
       forms     Freezer: por debajo del 70 % se vuelve Golden (+50 a todo); por debajo del 40 %, Black Freezer (+80 más y se cura un 10 %)
       sixpaths  Hagoromo: las Esferas Buscadoras de la Verdad se tragan las 2 primeras técnicas del rival y cada una le cura un 6 %
       phase     Obito: Kamui: el 25 % de los ataques del rival le atraviesan (menos los definitivos)
       calamity  Don Freecss: al empezar cada duelo trae una de las Cinco Calamidades del Continente Oscuro, al azar:
                 Brion (golpe del 20 %) · Ai (le roba un 12 % de vida) · Pap (2 turnos sin actuar) · Hellbell (−50 % de ki y −8 %) · Zobae (−4 % por turno, 6 turnos)
       gravity   Lucifero: al empezar cada duelo aplasta al rival con su gravedad: −70 a todo y −8 % de vida
       command   Rey Demonio: Mandamiento: el primero que le hiere rompe el mandamiento y queda maldito: pierde 1 turno y −80 a todo el duelo
       wood      Hashirama: Mokuton: se cura sin sellos como la Regeneración y, 1 vez por duelo por debajo del 50 %, el Shin Sūsenju:
                 el Buda de Mil Brazos aplasta al rival (40 %+, no se esquiva)
       gate      Truth: abre la Puerta de la Verdad al empezar cada duelo, antes que nada: el rival pierde un 40 % de ki y un 20 % de vida;
                 si no es otro dios supremo (poder < 1000) además pierde su habilidad, no puede despertar y la Puerta se cobra
                 parte de su cuerpo (−160 a todo). Así nadie por debajo de los dioses le gana salvo de rebote
       dnote     Light Yagami: antes que nadie escribe el nombre del rival; el rival lo mata de un golpe (es un simple humano) y
                 40 s después muere de un ataque al corazón. Caen los dos siempre: nada lo para, ni God, ni robarlo ni anularlo.
       legend    Broly: Súper Saiyan Legendario. Su poder no tiene techo: +12 a todo en cada uno de sus turnos (hasta 8 veces). 1 vez por
                 duelo, por debajo del 45 %, la Ira: a plena potencia (+60 más, se cura un 12 %) y el Rugido Gigante deja al rival 1 turno sin actuar.
                 El nivel de su poder va en cada golpe del guion (lg) para que el aura crezca
       dim       Kaguya: Amenominaka. En su 1.er turno y cada 3 (hasta 3 veces por duelo) arrastra el combate a una de sus dimensiones, nunca
                 la misma dos veces seguidas: lava (−9 %) · hielo (el rival pierde 1 turno) · desierto (−40 a todo) · océano de ácido (−30 % de ki y −5 %)
       perfect   Cell: células de namekiano (se regenera como la Regeneración) y, 1 vez por combate, un golpe que lo iba a tumbar le hace
                 autodestruirse: la explosión le quita un 10 % al rival (sin rematarlo) y Cell renace de su núcleo con un 12 % de vida como
                 Super Perfect Cell (+40 a todo el resto del combate, también en los duelos siguientes: el zenkai de sus células saiyan).
                 Calibrado: ~60 % contra rivales de su nivel (antes, con la Regeneración sola, ~40 %)
       makanko   Piccolo: se regenera como un namekiano y carga el Makankosappo desde el principio del duelo: en su 3.er turno lo dispara.
                 El rayo lo atraviesa todo (no se esquiva, ni lo para el Infinito ni una ilusión): 30 %+
       wish      Nanika: al empezar cada duelo le hace 3 peticiones al rival. Cada una que cumple le cuesta un 15 % de ki y un 5 % de vida;
                 si se niega a las tres (42 % cada una), muere al instante
     Todo sale en el guion como golpes { k:'tr', tr:<clave>, a:<dueño> } para animarlo. */
  const TR = { INF: 2, TS: 2, UI: .18, DOMC: .5, DOMN: 4, DOMX: 1.4, RGHP: .6, RG: .07, RGN: 4, AD: .1, ADN: 4, GEN: 2, RAGEHP: .4, RAGEX: 1.3, SUNN: 4, SUNX: 1.5, SER: 3, SERX: .55,
    ULTRA: .22, EGO: 30, EGON: 5, EGOB: 60, EGOE: .5, EGOK: .08, HAKAI: .35, ERASE: .5, RWD: .15, CPN: 2, CLN: 3, CLX: .6, BURN: .04, BURNN: 8, AMX: 1.35, MET: 2, GATEHP: .35, G5HP: .5, G5B: 70, G5H: .25, G5A: .12,
    ASC: .15, ASX: 2.4, QK: .5, HAKI: 200, MUGHP: .3, MUGB: 90, KYO: 2, SLASH: .05, BF: .15, BFU: .1, BFX: 2.5, JP: .12, JPN: 4, RBHP: .4, RBN: 3, ACK: 800, ACKX: .8,
    GONHP: .3, GONB: 220, GONN: 3, GONP: 150, ROSE: .5, EMB: 90, EMH: .03, HKN: 3, ANTI: .6, ZWN: 1, MIH: .6, ECL: .8, ECLB: 100, GATEE: .4, GATEH: .2, GATEB: 160, GOD: 1000, GS: 1, SHAD: 2, SHADN: 5, FC: .4,
    ECLHP: .3, ECLD: .1, SJH: .15, SJN: 2, SJHI: .6, SJLO: .25, SUPM: .3, LUX: 3, FZ1: .7, FZB1: 50, FZ2: .4, FZB2: 80, FZH: .1, GDN: 2, GDH: .06, PH: .25,
    CBR: .2, CAI: .12, CPAP: 2, CHBE: .5, CHBH: .08, SICK: .04, SICKN: 6, GRAV: 70, GRAVH: .08, CMDS: 1, CMDB: 80, WDHP: .5, WDX: .4,
    LGB: 12, LGN: 8, LGHP: .45, LGW: 60, LGH: .12, DMN: 3, DME: 3, DML: .09, DMS: 40, DMA: .3, DMAH: .05,
    SPCH: .12, SPCB: 40, SPCX: .1, MKN: 3, MKX: .3, MKF: 2, WRQ: 3, WRF: .42, WRE: .15, WRH: .05 };
  const TROUPE = ['Chrollo Lucilfer', 'Uvogin', 'Feitan', 'Phinks', 'Nobunaga', 'Franklin', 'Machi', 'Shalnark', 'Pakunoda', 'Shizuku', 'Bonolenov', 'Kortopi', 'Kalluto']; // Brigada Fantasma (Kurapika)
  /* ---------- COMBATE TÁCTICO (anime) v4 ----------
     El combate ya no se mira en piloto automático: cada duelo va por INTERCAMBIOS y en cada uno los dos eligen a la vez, en secreto:
       Golpe (S) · Guardia (G) · Técnica (T, gasta un 34 % de ki)
     Piedra, papel o tijera (ganar la lectura es lo que más pega):
       · la Guardia para el Golpe (casi no le hace nada), contraataca (×2 de un contraataque) y recupera algo de ki
       · el Golpe interrumpe la Técnica con un combo (×1,6; la técnica no sale y su ki se pierde)
       · la Técnica rompe la Guardia (×1,3 de una técnica)
       · Golpe contra Golpe = golpe cruzado: el más rápido pega primero y más fuerte; si el otro lo esquiva, le contraataca
       · Guardia contra Guardia = los dos cargan ki · Técnica contra Técnica = choque de técnicas (gana quien tenga más energía… casi siempre)
     Y cuando se puede:
       · Definitivo (U): por debajo del 45 % de vida y con el 60 % de ki, 1 vez por duelo: su técnica insignia ×1,7. Arrasa al Golpe,
         gana más choques y, contra la Guardia, entra igual (×0,85)
       · Habilidad ★ (A): las que antes saltaban solas (Hakai, las Puertas, ZA WARUDO, Gear 5, la Expansión de dominio, el Tsukuyomi…) las
         dispara el jugador cuando quiere en cuanto están listas. Van antes que nada; si dejan al rival sin turno (Genjutsu, Tsukuyomi,
         la Ira de Broly), el rival pierde lo que iba a hacer
     El resto de rasgos funciona igual que siempre (Infinito, regeneración, llamas negras, Kamui, Hagoromo, Meliodas…) y el daño sale de la
     misma fórmula: el poder sigue mandando, pero leer bien al rival le da la vuelta a un duelo igualado.
     Ajustes solo del táctico (calibrados con miles de duelos CPU contra CPU para que cada habilidad gane más o menos lo mismo que en el automático,
     de media +1 punto y nunca más de ±9 contra un rival de su mismo poder sin habilidad):
       · XM daño de cada intercambio (~5 intercambios por duelo igualado) · PG cuánto pesa la diferencia de poder (con techo suave, ver exT): +100 → 60 %, +200 → 78 %,
         +300 → 95 %, +400 en adelante → ~100 % (pero el débil ya no cae de un golpe sin hacer nada)
       · Hakai listo con el rival por debajo del 20 % · Jackpot 8 % por intercambio · Full Counter hasta 20 % · Made in Heaven: Pucci golpea
         otra vez cada 3 intercambios · el tiempo detenido pega ×0,8 · Ultra Instinto, el instinto de ángel e Intocable esquivan más, y Goku
         y el Gran Sacerdote contraatacan a plena potencia cuando paran un golpe
     duel() (el combate automático de siempre) no cambia: lo usa resolveAnime y lo comprueban las pruebas. */
  const XA = { XM: 1.15, PG: 1.4, HAK: .2, JP: .08, FC: .2, UI: .28, ULTRA: .42, SUPM: .45, MIH: 3, TSX: .8, CAP: 24, CHG: .25, PRC: .2, PRX: 2, PRE: .1, ITX: 1.6, GBX: 1.3,
    UGX: .5, UQ: 80, CQ: 160, DGP: 150, UCX: 1.25, TX1: .7, TX2: .55, DG: .1, CTX: 1.5, MS: 12000, // MS: tiempo para elegir (ms)
    OPX: 1.8, GRV: 140, SL: .52, SE: 420, SK: 2200, HC: .85, HCU: 1, UD0: 150, UDK: 500, UDX: .2 }; // ataques de apertura (★ desde el 2.º intercambio): disparar uno gasta el intercambio, así que pegan más que cuando saltaban
                          // solos (OPX: peticiones de Nanika, calamidades; GRV: −140 de la gravedad de Lucifero, que además quita un 8 % × OPX).
                          // Calibrado CPU contra CPU contra un clon sin habilidad: Lucifero 61 %, Nanika 61 %, Shanks 57 %, Don Freecss 57 %
  /* El débil araña algo (solo en el táctico), pero el fuerte sigue mandando. Con la curva de siempre, a partir de ~400 de diferencia el
     fuerte tumbaba al débil de un golpe y el débil no le hacía nada (0 % de victorias y 0-1 % de daño, ~1,4 intercambios por duelo).
     Ahora la ventaja de daño crece igual que antes hasta ~250 y después se aplana un poco (SL: techo suave del exponente; SK: lo que
     sigue subiendo a partir de SE). HC: lo máximo que quita un golpe normal (un 85 %: con la vida llena hacen falta dos). El fuerte
     sigue ganando casi siempre y en ~3 intercambios, pero el débil le mete algún golpe. Ojo: un primer ajuste más blando (débil
     ganando un 5 % a +500 y quitando un 45 %) dejaba a los fuertes como normales. Calibrado CPU contra CPU, rival sin habilidad
     (victorias del débil · daño que le hace al fuerte · intercambios):
       +100 → 40 % · 78 % · 5,2   +200 → 22 % · 61 % · 4,6   +300 → 5 % · 34 % · 3,8   +400 → 0,2 % · 18 % · 3,3   +500 → 0 % · 13 % · 3,1
       +900 → 0 % · 7 % · 2,9   (antes: +300 → 3,6 % · 18 % · 2,5 y de +400 en adelante 0 % · 0-1 % · 1,4)
     Premio pequeño a la buena lectura: cuando el más débil gana el piedra, papel o tijera (para y contraataca, interrumpe la técnica o
     rompe la guardia), ese golpe pega un +1 % por cada 5 puntos de diferencia a partir de UD0 (150), hasta +20 % (UDX). */
  const exT = e => XA.SL * Math.tanh(ex(e) / XA.SL) + Math.sign(e) * Math.max(0, Math.abs(e) - XA.SE) / XA.SK;
  // Habilidades ★ que el jugador dispara él mismo en el combate táctico: rasgo → marca de "ya usada"
  const XACT = { gen: 'gen', tsukuyomi: 'tk', legend: 'lgw', makanko: 'mk', hakai: 'hk', gates: 'gt', mugetsu: 'mg', wood: 'wd', rumbling: 'rb', gear5: 'g5', adult: 'gon', ego: 'ego',
    serious: 'ser', time: 'ts', zawarudo: 'ts', domain: 'dom', shrine: 'dom' };
  // Ataques de apertura: antes saltaban solos al empezar cada duelo (Lucifero aplastaba al rival sin venir a cuento). En el táctico son ★
  // que el jugador dispara cuando quiere a partir del 2.º intercambio. Al empezar solo actúan la Death Note, God y los que anulan habilidades
  const OPEN = { haki: 'hki', erase: 'ers', wish: 'wsh', meteor: 'met', arise: 'ari', creator: 'lux', gravity: 'grv', calamity: 'cal' };
  Object.assign(XACT, OPEN);
  // Con qué ganas la dispara la CPU (o el modo AUTO) en cuanto la tiene lista (probabilidad por intercambio)
  const XAI = { hakai: 1, makanko: .85, gates: .85, mugetsu: .85, wood: .85, rumbling: .85, serious: .85, gear5: .75, adult: .75, ego: .55, wrath: .75, gen: .5, tsukuyomi: .5, domain: .45, shrine: .45,
    gravity: .7, creator: .7, meteor: .7, arise: .7, calamity: .6, wish: .6, haki: .6, erase: .55 };
  function mkDuel(rng, A, B) {
    const fm = [0, 1].map(() => (rng() - .5) * 2 * AN.FORM), F = [A, B];
    const base = F.map((c, i) => { const s = c.st || stats(c); return { STR: s.STR + fm[i], SPD: s.SPD + fm[i], DUR: s.DUR + fm[i], TEC: s.TEC + fm[i], ENE: s.ENE + fm[i] }; });
    const hp = F.map(c => c.f == null ? 1 : c.f), en = F.map(c => c.e == null ? 1 : c.e), aw = F.map(c => !!c.aw), bo = [0, 0], dmg = [0, 0], hits = [];
    const tr = F.map(c => c.tr || ''), has = (i, k) => tr[i] === k, pwOf = i => F[i].pw || 0;
    const X = [{}, {}], used = [{}, {}], dom = [0, 0], stun = [0, 0], acts = [0, 0], taken = [0, 0], inf = [0, 0];
    let tac = false, xm = 1, xg = 1; // combate táctico: daño extra de los intercambios y cuánto pesa la diferencia de poder (en el automático, 1 y 1)
    const S = (i, k) => base[i][k] + bo[i];
    const pm = d => tac ? Math.pow(10, exT(xg * d)) : mul(d); // cuánto multiplica la diferencia de poder (táctico: con techo suave, ver exT)
    const rec = o => { hits.push(Object.assign(o, { hp: hp.map(x => +x.toFixed(4)), en: en.map(x => +x.toFixed(3)) }, dom[0] || dom[1] ? { dz: [...dom] } : null,
      X[0].lg || X[1].lg ? { lg: [X[0].lg || 0, X[1].lg || 0] } : null)); return o; }; // lg: lo que ha crecido Broly (para su aura)
    const pA = () => {
      let p = clamp(1 / (1 + Math.pow(10, -ex(S(0, 'SPD') - S(1, 'SPD')) * AN.K1 / AN.KS)), .2, .8);
      if (has(0, 'heaven')) p = Math.max(p, TR.MIH); if (has(1, 'heaven')) p = Math.min(p, 1 - TR.MIH); // Made in Heaven
      return p;
    };
    const skill = i => .6 * S(i, 'SPD') + .4 * S(i, 'TEC');
    const fx = (a, d, k, P = 'ENE') => AN.BASE * mul(S(a, P) - S(d, 'DUR')) * k; // daño "de fórmula" de las técnicas de los rasgos
    const hurt = (d, x) => { const v = Math.min(hp[d], x); hp[d] = Math.max(0, hp[d] - x); dmg[1 - d] += v; return v; };
    // Griffith: el Eclipse. Renace como Femto y los apóstoles hieren al rival (sin tumbarlo)
    const canEcl = d => has(d, 'eclipse') && !used[d].ecl && !F[d].fem;
    const eclipse = d => {
      used[d].ecl = 1; X[d].fem = 1; X[d].eh = Math.max(0, TR.ECL - hp[d]); hp[d] = Math.max(hp[d], TR.ECL); bo[d] += TR.ECLB;
      X[d].ebr = hurt(1 - d, Math.max(0, Math.min(hp[1 - d] - .02, TR.ECLD)));
    };
    const eclTag = d => ({ heal: +X[d].eh.toFixed(4), dmg: +X[d].ebr.toFixed(4) });
    // Cell: el golpe que lo iba a tumbar le hace autodestruirse. La explosión hiere al rival y él renace de su núcleo (Super Perfect)
    const selfDestruct = d => {
      X[d].spc = 1; const h0 = hp[d]; hp[d] = TR.SPCH; bo[d] += TR.SPCB; // del cuerpo solo queda el núcleo
      X[d].sph = hp[d] - h0; X[d].spx = hurt(1 - d, Math.max(0, Math.min(hp[1 - d] - .02, TR.SPCX)));     // la explosión no remata
    };
    // ¿Algo anula este golpe? Devuelve la clave del rasgo que lo para (y lo gasta), o ''
    const guard = (d, x) => {
      if (X[d].jp > 0) { X[d].jp--; return 'jpheal'; }                                                                                 // Jackpot: regeneración instantánea
      if (has(d, 'req') && !used[d].req && x >= hp[d]) { used[d].req = 1; return 'req'; }                                              // Requiem
      if (has(d, 'rewind') && !used[d].rw && x >= TR.RWD) { used[d].rw = 1; stun[1 - d] = Math.max(stun[1 - d], 1); return 'rewind'; } // Whis
      if (canEcl(d) && x >= hp[d]) { eclipse(d); return 'eclipse'; } // Griffith: en vez de caer, renace como Femto
      if (has(d, 'perfect') && !F[d].spc && !X[d].spc && x >= hp[d]) { selfDestruct(d); return 'perfect'; } // Cell: autodestrucción
      return '';
    };
    const block = (d, g, a) => rec(Object.assign({ a: d, k: 'tr', tr: g, by: a }, g === 'eclipse' ? eclTag(d) : null,
      g === 'perfect' ? { heal: +X[d].sph.toFixed(4), dmg: +X[d].spx.toFixed(4) } : null));
    const boost = (a, d) => (dom[a] > 0 ? TR.DOMX : 1) * (has(a, 'sun') && acts[a] <= TR.SUNN ? TR.SUNX : 1) * (has(a, 'rage') && hp[a] < TR.RAGEHP ? TR.RAGEX : 1)
      * (has(d, 'adapt') ? 1 - TR.AD * (X[d].ad || 0) : 1) * (has(a, 'ackerman') ? 1 + clamp((pwOf(d) - pwOf(a)) / TR.ACK, 0, TR.ACKX) : 1) * xm;
    const took = (d, v) => {
      if (!(v > 0)) return; taken[d]++;
      if (hp[d] <= 0) return;
      if (canEcl(d) && hp[d] < TR.ECLHP) { eclipse(d); rec(Object.assign({ a: d, k: 'tr', tr: 'eclipse' }, eclTag(d))); return; } // muy tocado: el Eclipse
      if (has(d, 'command') && !used[d].cmd) { // Rey Demonio: quien le hiere primero rompe el mandamiento
        used[d].cmd = 1; stun[1 - d] = Math.max(stun[1 - d], TR.CMDS); bo[1 - d] -= TR.CMDB; rec({ a: d, k: 'tr', tr: 'command' });
      }
      if (has(d, 'adapt') && (X[d].ad || 0) < TR.ADN) { X[d].ad = (X[d].ad || 0) + 1; rec({ a: d, k: 'tr', tr: 'adapt', lv: X[d].ad }); }
      if (has(d, 'ego') && X[d].ue && (X[d].eg || 0) < TR.EGON) { X[d].eg = (X[d].eg || 0) + 1; bo[d] += TR.EGO; en[d] = Math.min(1, en[d] + TR.EGOK); rec({ a: d, k: 'tr', tr: 'ego', lv: X[d].eg }); } // Ultra Ego: se crece con el dolor
    };
    const awaken = d => { // despertar: solo si sigue en pie, aún no lo ha usado y el rival no tiene Requiem
      if (aw[d] || hp[d] <= 0 || hp[d] > AN.AWHP || has(1 - d, 'req') || X[d].noaw) return;
      aw[d] = true; if (rng() > AN.AWP) return; // solo lo intenta una vez por combate, y no siempre sale
      bo[d] += AN.AWK; hp[d] = Math.min(1, hp[d] + .06); en[d] = Math.min(1, en[d] + .5);
      rec({ a: d, k: 'awake' });
    };
    const chip = (a, d, x, key, tag, pierce) => { // daño directo de un rasgo (meteoritos, sombras, llamas, cortes…)
      if (!pierce && inf[d] > 0) { inf[d]--; rec({ a: d, k: 'tr', tr: 'inf', by: a }); return 0; }
      const g = guard(d, x); if (g) { block(d, g, a); return 0; }
      const v = hurt(d, x); rec(Object.assign({ a, k: 'tr', tr: key, dmg: +v.toFixed(4) }, tag)); took(d, v); awaken(d); return v;
    };
    const ult = (a, x, tag) => { // golpe definitivo de un rasgo: no se puede esquivar y atraviesa el Infinito
      if (hp[a] <= 0) return 0; // ya ha caído (la explosión de Cell…): no sigue golpeando
      const d = 1 - a; x = Math.min(1, x);
      const g = guard(d, x); if (g) { block(d, g, a); return 0; }
      const v = hurt(d, x); rec(Object.assign({ a, k: 'spc', crit: true, dmg: +v.toFixed(4), v: 0 }, tag)); took(d, v); awaken(d); return v;
    };
    const strike = (a, kind, tag, mlt = 1, P) => { // kind: 'hit' | 'sp' | 'ctr' · P: poder a usar si no es el de siempre
      const d = 1 - a, sp = kind === 'sp', ctr = kind === 'ctr';
      if (hp[a] <= 0) return null; // ya ha caído (la copia de Garou, la explosión de Cell…): no sigue golpeando
      if (inf[d] > 0) { inf[d]--; rec(Object.assign({ a: d, k: 'tr', tr: 'inf', by: a }, tag)); return null; }
      if (has(d, 'phase') && !(tag && tag.ul) && rng() < TR.PH) { rec({ a: d, k: 'tr', tr: 'phase', by: a }); return null; } // Kamui de Obito: le atraviesa
      const crit = !(tag && tag.bk) && rng() < .06 + clamp(S(a, 'TEC'), 0, 1000) / 1000 * .1 + (has(a, 'asura') ? TR.ASC : 0); // un golpe bloqueado nunca es crítico
      const bf = !sp && has(a, 'bflash') && rng() < TR.BF + TR.BFU * (X[a].bf || 0); // Destello Negro
      if (bf) { X[a].bf = (X[a].bf || 0) + 1; en[a] = Math.min(1, en[a] + .25); }
      const pw = P != null ? P : sp ? S(a, 'ENE') : S(a, 'STR');
      const mv = tag && tag.v != null ? tag.v : rndi(rng, 0, 5), ama = sp && !(tag && tag.cp != null) && F[a].am >= 0 && mv % F[a].nmv === F[a].am; // su técnica se llama Amaterasu (Itachi)
      const x = Math.min(tac ? (tag && tag.ul ? XA.HCU : XA.HC) : 1, AN.BASE * pm(pw - S(d, 'DUR')) * (.7 + .6 * rng()) * (crit ? (has(a, 'asura') ? TR.ASX : 1.6) : 1) * (sp ? 1.55 : 1)
        * (ctr && !(tag && tag.ui) ? .6 : 1) * (tac && tag && (tag.it || tag.gb || tag.pr && !tag.bk) ? 1 + clamp((pwOf(d) - pwOf(a) - XA.UD0) / XA.UDK, 0, XA.UDX) : 1) * (bf ? TR.BFX : 1) * (sp && has(d, 'anti') ? TR.ANTI : 1) * (ama ? TR.AMX : 1) * mlt * boost(a, d));
      const g = guard(d, x); if (g) { block(d, g, a); return null; }
      const v = hurt(d, x);
      const r = rec(Object.assign({ a, k: ctr ? 'ctr' : sp ? (crit ? 'spc' : 'sp') : crit ? 'crit' : 'hit', crit, dmg: +v.toFixed(4), v: mv }, bf ? { bf: 1 } : null, crit && has(a, 'asura') ? { as: 1 } : null, tag));
      took(d, v); awaken(d);
      if (hp[d] > 0 && hp[a] > 0) {
        if (ama) { X[d].burn = TR.BURNN; rec({ a, k: 'tr', tr: 'amaterasu' }); } // la técnica Amaterasu también deja llamas negras (vuelve a prenderlas)
        if (has(a, 'amaterasu') && !used[a].am) { used[a].am = 1; X[d].burn = TR.BURNN; rec({ a, k: 'tr', tr: 'amaterasu' }); }
        if (sp && has(a, 'quake') && rng() < TR.QK) { stun[d] = Math.max(stun[d], 1); rec({ a, k: 'tr', tr: 'quake' }); }
        if (sp && has(d, 'copy') && (X[d].cp || 0) < TR.CPN && !(tag && tag.cp != null)) { // Garou copia la técnica y la devuelve
          X[d].cp = (X[d].cp || 0) + 1; rec({ a: d, k: 'tr', tr: 'copy', m: r.v, by: a });
          strike(d, 'sp', { cp: r.v }, 1.15, Math.max(S(d, 'STR'), S(d, 'ENE')));
        }
      }
      return r;
    };
    const dimension = a => { // Kaguya: Amenominaka, arrastra el combate a otra de sus dimensiones (nunca la misma dos veces seguidas)
      const d = 1 - a; X[a].dm = (X[a].dm || 0) + 1;
      let w = rndi(rng, 0, 3); if (w === X[a].dw) w = (w + 1 + rndi(rng, 0, 2)) % 4; X[a].dw = w;
      const o = { a, k: 'tr', tr: 'dim', w, n: X[a].dm };
      if (w === 0) o.dmg = +hurt(d, Math.max(0, Math.min(hp[d] - .02, TR.DML))).toFixed(4);                                  // lava
      else if (w === 1) stun[d] = Math.max(stun[d], 1);                                                                      // hielo: congelado
      else if (w === 2) bo[d] -= TR.DMS;                                                                                      // desierto: la arena lo traga
      else { en[d] = Math.max(0, en[d] - TR.DMA); o.dmg = +hurt(d, Math.max(0, Math.min(hp[d] - .02, TR.DMAH))).toFixed(4); } // océano de ácido
      rec(o);
    };
    const clone = a => { if (X[a].cl > 0 && hp[0] > 0 && hp[1] > 0) { X[a].cl--; strike(a, 'hit', { cl: 1 }, TR.CLX); } }; // Naruto: el clon también golpea
    // ¿Alguien para la técnica de a antes de que salga? Hagoromo se la traga, Kakashi la manda a otra dimensión, Meliodas la devuelve. true = sale
    const intercept = a => {
      const d = 1 - a;
      if (has(d, 'sixpaths') && (X[d].gd || 0) < TR.GDN) { // Hagoromo: las Esferas Buscadoras de la Verdad se tragan la técnica
        X[d].gd = (X[d].gd || 0) + 1; const h0 = hp[d]; hp[d] = Math.min(1, hp[d] + TR.GDH);
        rec({ a: d, k: 'tr', tr: 'sixpaths', by: a, m: rndi(rng, 0, 5), heal: +(hp[d] - h0).toFixed(4) }); return false;
      }
      if (has(d, 'kamui') && !used[d].km) { used[d].km = 1; rec({ a: d, k: 'tr', tr: 'kamui', by: a, m: rndi(rng, 0, 5) }); return false; }
      if (has(d, 'counter') && !used[d].fc) { // Full Counter: le devuelve su propia técnica con el doble de fuerza
        used[d].fc = 1; const m = rndi(rng, 0, 5); rec({ a: d, k: 'tr', tr: 'counter', by: a, m });
        const x = Math.min(tac ? XA.FC : TR.FC, 2 * AN.BASE * mul(S(a, 'ENE') - S(d, 'DUR')) * 1.55 * (.7 + .6 * rng())), g = guard(a, x);
        if (g) { block(a, g, d); return false; }
        const v = hurt(a, x); rec({ a: d, k: 'spc', crit: true, dmg: +v.toFixed(4), v: 0, fc: m }); took(a, v); awaken(a); return false;
      }
      return true;
    };
    const hino = a => { if (has(a, 'hinokami') && !used[a].hn && hp[0] > 0 && hp[1] > 0) { used[a].hn = 1; X[a].hk = TR.HKN; rec({ a, k: 'tr', tr: 'hinokami' }); } }; // Tanjiro: la danza empieza
    // daño al empezar su turno (aunque esté atrapado): llamas negras, cortes del Santuario y la enfermedad Zobae. true = ha caído
    const startDmg = a => {
      const d = 1 - a;
      if (X[a].burn > 0) { X[a].burn--; chip(d, a, TR.BURN, 'burn', null, 1); if (hp[a] <= 0) return true; }
      if (dom[d] > 0 && has(d, 'shrine')) { chip(d, a, TR.SLASH, 'slash', null, 1); if (hp[a] <= 0) return true; }
      if (X[a].sick > 0) { X[a].sick--; chip(d, a, TR.SICK, 'sick', null, 1); if (hp[a] <= 0) return true; } // enfermedad Zobae (Don Freecss)
      return false;
    };
    const upkeep = a => { // al empezar su turno (si puede actuar): recupera ki y se activan los rasgos que van solos
      acts[a]++;
      en[a] = Math.min(1, en[a] + AN.REGEN);
      if (X[a].emp) hp[a] = Math.max(.01, hp[a] - TR.EMH); // Emperor Time: cada turno le cuesta vida
      if (X[a].gon > 0 && --X[a].gon === 0) { bo[a] -= TR.GONB + TR.GONP; rec({ a, k: 'tr', tr: 'spent' }); } // Gon adulto: se consume
      if (has(a, 'legend') && (X[a].lg || 0) < TR.LGN) { X[a].lg = (X[a].lg || 0) + 1; bo[a] += TR.LGB; } // Broly: su poder no tiene techo
      if (has(a, 'dim') && (X[a].dm || 0) < TR.DMN && (acts[a] - 1) % TR.DME === 0) dimension(a); // Kaguya: turnos 1, 4 y 7
      if ((has(a, 'regen') || has(a, 'wood') || has(a, 'perfect') || has(a, 'makanko')) && hp[a] < TR.RGHP && (X[a].rg || 0) < TR.RGN) { X[a].rg = (X[a].rg || 0) + 1; hp[a] = Math.min(1, hp[a] + TR.RG); rec({ a, k: 'tr', tr: 'regen', heal: TR.RG }); }
      if (has(a, 'arise') && (X[a].sh || 0) < TR.SJN && hp[a] < TR.SJHI) { // Sung Jin-Woo: se cura… salvo que esté demasiado tocado
        if (hp[a] >= TR.SJLO) { X[a].sh = (X[a].sh || 0) + 1; const h0 = hp[a]; hp[a] = Math.min(1, hp[a] + TR.SJH); rec({ a, k: 'tr', tr: 'sheal', heal: +(hp[a] - h0).toFixed(4) }); }
        else if (!X[a].nh) { X[a].nh = 1; rec({ a, k: 'tr', tr: 'noheal' }); }
      }
      if (has(a, 'forms') && (X[a].fz || 0) < 2 && hp[a] < (X[a].fz ? TR.FZ2 : TR.FZ1)) { // Freezer: Golden y después Black
        const lv = X[a].fz = (X[a].fz || 0) + 1, h0 = hp[a]; bo[a] += lv === 1 ? TR.FZB1 : TR.FZB2;
        if (lv === 2) hp[a] = Math.min(1, hp[a] + TR.FZH);
        rec({ a, k: 'tr', tr: 'forms', lv, heal: +(hp[a] - h0).toFixed(4) });
      }
      if (has(a, 'rage') && hp[a] < TR.RAGEHP && !used[a].rage) { used[a].rage = 1; rec({ a, k: 'tr', tr: 'rage' }); }
      if (has(a, 'jackpot') && !used[a].jp && rng() < (tac ? XA.JP : TR.JP)) { used[a].jp = 1; const h0 = hp[a]; hp[a] = 1; X[a].jp = TR.JPN; rec({ a, k: 'tr', tr: 'jackpot', heal: +(1 - h0).toFixed(4) }); }
      if (has(a, 'clones') && !used[a].cl) { used[a].cl = 1; X[a].cl = TR.CLN; rec({ a, k: 'tr', tr: 'clones' }); }
    };
    // Lo que hace cada habilidad ★ al dispararse (en el automático saltan solas en turn(); en el táctico las dispara el jugador)
    const FIRE = {
      gen: a => { used[a].gen = 1; stun[1 - a] = TR.GEN; rec({ a, k: 'tr', tr: 'gen' }); },
      tsukuyomi: a => {
        const d = 1 - a; used[a].tk = 1; stun[d] = TR.GEN; en[d] = Math.max(0, en[d] - .3);
        const v = hurt(d, Math.max(0, Math.min(hp[d] - .02, .12))); rec({ a, k: 'tr', tr: 'tsukuyomi', dmg: +v.toFixed(4) });
      },
      wrath: a => { // Broly: la Ira. Súper Saiyan Legendario a plena potencia y el Rugido Gigante
        const d = 1 - a; used[a].lgw = 1; bo[a] += TR.LGW; const h0 = hp[a]; hp[a] = Math.min(1, hp[a] + TR.LGH); stun[d] = Math.max(stun[d], 1);
        rec({ a, k: 'tr', tr: 'wrath', heal: +(hp[a] - h0).toFixed(4) });
      },
      makanko: a => { used[a].mk = 1; ult(a, Math.max(TR.MKX, fx(a, 1 - a, TR.MKF)), { u: 'makanko' }); }, // Piccolo: el Makankosappo cargado
      hakai: a => { const d = 1 - a; used[a].hk = 1; rec({ a, k: 'tr', tr: 'hakai' }); if (ult(a, hp[d], { u: 'hakai' }) && hp[d] <= 0) X[d].gone = 1; },
      gates: a => { used[a].gt = 1; hp[a] = Math.max(.01, hp[a] * .4); rec({ a, k: 'tr', tr: 'gates' }); ult(a, Math.max(.6, fx(a, 1 - a, 3, 'STR')), { u: 'gates' }); },
      mugetsu: a => { used[a].mg = 1; rec({ a, k: 'tr', tr: 'mugetsu' }); ult(a, Math.max(.65, fx(a, 1 - a, 3)), { u: 'mugetsu' }); en[a] = 0; bo[a] -= TR.MUGB; },
      wood: a => { used[a].wd = 1; rec({ a, k: 'tr', tr: 'wood' }); ult(a, Math.max(TR.WDX, fx(a, 1 - a, 1.5)), { u: 'wood' }); }, // Hashirama: Shin Sūsenju
      rumbling: a => { const d = 1 - a; used[a].rb = 1; rec({ a, k: 'tr', tr: 'rumbling' }); for (let j = 0; j < TR.RBN && hp[d] > 0; j++) ult(a, Math.max(.08, fx(a, d, .6, 'STR')), { u: 'rumbling', j }); },
      ego: a => { used[a].ego = 1; X[a].ue = 1; bo[a] += TR.EGOB; en[a] = Math.min(1, en[a] + TR.EGOE); rec({ a, k: 'tr', tr: 'ego', on: 1 }); }, // Vegeta: Ultra Ego
      gear5: a => { used[a].g5 = 1; X[a].g5 = 1; bo[a] += TR.G5B; const h0 = hp[a]; hp[a] = Math.min(1, hp[a] + TR.G5H); rec({ a, k: 'tr', tr: 'gear5', heal: +(hp[a] - h0).toFixed(4) }); },
      adult: a => { used[a].gon = 1; X[a].gon = TR.GONN + 1; bo[a] += TR.GONB; rec({ a, k: 'tr', tr: 'adult' }); },
      serious: a => { used[a].ser = 1; rec({ a, k: 'tr', tr: 'serious' }); ult(a, Math.max(TR.SERX, fx(a, 1 - a, 2.5, 'STR'))); }, // atraviesa el Infinito
      time: a => { const d = 1 - a; used[a].ts = 1; rec({ a, k: 'tr', tr: 'time' }); for (let j = 0; j < TR.TS && hp[d] > 0; j++) strike(a, 'hit', { ts: 1 }, tac ? XA.TSX : 1); },
      zawarudo: a => {
        const d = 1 - a; used[a].ts = 1; rec({ a, k: 'tr', tr: 'zawarudo' });
        for (let j = 0; j < TR.ZWN && hp[d] > 0; j++) strike(a, 'hit', { ts: 1 }, tac ? XA.TSX : 1);
        if (hp[d] > 0) { rec({ a, k: 'tr', tr: 'roller' }); strike(a, 'hit', { ts: 1, rr: 1 }, 1.3 * (tac ? XA.TSX : 1)); }
      },
      domain: a => { used[a].dom = 1; en[a] -= TR.DOMC; dom[a] = TR.DOMN; rec({ a, k: 'tr', tr: tr[a] }); }, // también el Santuario de Sukuna
      // Las que antes saltaban solas al empezar el duelo. En el automático siguen ahí (pre); en el táctico son ★ (ver OPEN)
      haki: a => {
        const o = 1 - a; used[a].hki = 1;
        if (pwOf(a) - pwOf(o) >= TR.HAKI) { const v = hurt(o, hp[o]); rec({ a, k: 'tr', tr: 'haki', ko: 1, dmg: +v.toFixed(4) }); }
        else { stun[o] = Math.max(stun[o], tac ? TR.GEN : 1); rec({ a, k: 'tr', tr: 'haki' }); } // táctico: le cuesta este intercambio y el siguiente
      },
      erase: a => {
        const o = 1 - a; used[a].ers = 1;
        if (rng() < TR.ERASE) { X[o].gone = 1; const v = hurt(o, hp[o]); rec({ a, k: 'tr', tr: 'erase', dmg: +v.toFixed(4) }); }
        else rec({ a, k: 'tr', tr: 'erase', no: 1 });
      },
      wish: a => { // Nanika: tres peticiones. Cada una que cumple le cuesta ki y vida; si se niega a las tres, muere
        const o = 1 - a, rq = []; let pay = 0; used[a].wsh = 1;
        for (let j = 0; j < TR.WRQ; j++) { const ok = rng() >= TR.WRF; rq.push(ok ? 1 : 0); if (ok) { pay++; en[o] = Math.max(0, en[o] - TR.WRE * (tac ? XA.OPX : 1)); } }
        if (!pay) { X[o].gone = 1; const v = hurt(o, hp[o]); rec({ a, k: 'tr', tr: 'wish', rq, ko: 1, dmg: +v.toFixed(4) }); }
        else { const v = hurt(o, Math.max(0, Math.min(hp[o] - .02, TR.WRH * pay * (tac ? XA.OPX : 1)))); rec({ a, k: 'tr', tr: 'wish', rq, dmg: +v.toFixed(4) }); }
      },
      meteor: a => {
        const o = 1 - a; used[a].met = 1; rec({ a, k: 'tr', tr: 'meteor' });
        for (let j = 0; j < TR.MET && hp[o] > 0; j++) {
          if (rng() < clamp(.15 + (S(o, 'SPD') - S(a, 'SPD')) / 1000, .05, .5)) rec({ a, k: 'tr', tr: 'rock', miss: 1, j });
          else chip(a, o, clamp(fx(a, o, .8), .07, .4), 'rock', { j });
        }
      },
      arise: a => {
        const o = 1 - a, n = Math.min(TR.SHADN, TR.SHAD + (F[a].ko || 0)); used[a].ari = 1; rec({ a, k: 'tr', tr: 'arise', n });
        for (let j = 0; j < n && hp[o] > 0; j++) chip(a, o, clamp(fx(a, o, .7, 'STR'), .05, .18), 'shadow', { j }); // Igris, Beru…: golpes de verdad
      },
      creator: a => { // Absolute Being: los Gobernantes, sus Fragmentos de Luz
        const o = 1 - a; used[a].lux = 1; rec({ a, k: 'tr', tr: 'creator', n: TR.LUX });
        for (let j = 0; j < TR.LUX && hp[o] > 0; j++) chip(a, o, clamp(fx(a, o, .6), .05, .14), 'light', { j });
      },
      gravity: a => { // Lucifero: la gravedad aplasta al rival el resto del duelo
        const o = 1 - a, g = tac ? XA.GRV : TR.GRAV; used[a].grv = 1; bo[o] -= g;
        const v = hurt(o, Math.max(0, Math.min(hp[o] - .02, TR.GRAVH * (tac ? XA.OPX : 1)))); rec({ a, k: 'tr', tr: 'gravity', g, dmg: +v.toFixed(4) });
      },
      calamity: a => { // Don Freecss: una de las Cinco Calamidades del Continente Oscuro
        const o = 1 - a, c = rndi(rng, 0, 4), m = tac ? XA.OPX : 1; used[a].cal = 1; rec({ a, k: 'tr', tr: 'calamity', c });
        if (c === 0) chip(a, o, TR.CBR * m, 'cal0');                                                                                   // Brion
        else if (c === 1) { const h0 = hp[a]; hp[a] = Math.min(1, hp[a] + TR.CAI * m); chip(a, o, TR.CAI * m, 'cal1', { heal: +(hp[a] - h0).toFixed(4) }); } // Ai
        else if (c === 2) { stun[o] = Math.max(stun[o], TR.CPAP); rec({ a, k: 'tr', tr: 'cal2' }); }                           // Pap
        else if (c === 3) { en[o] = Math.max(0, en[o] - TR.CHBE); chip(a, o, TR.CHBH * m, 'cal3'); }                                   // Hellbell
        else { X[o].sick = TR.SICKN; rec({ a, k: 'tr', tr: 'cal4' }); }                                                        // Zobae
      },
    };
    const turn = a => { // un turno del combate automático
      const d = 1 - a;
      if (startDmg(a)) return;
      if (stun[a] > 0) { stun[a]--; rec({ a, k: 'tr', tr: 'stun' }); return; }
      upkeep(a);
      if (has(a, 'gen') && !used[a].gen) { FIRE.gen(a); return; }
      if (has(a, 'tsukuyomi') && !used[a].tk) { FIRE.tsukuyomi(a); return; }
      if (has(a, 'legend') && !used[a].lgw && hp[a] < TR.LGHP) FIRE.wrath(a); // la Ira no le quita el turno
      if (has(a, 'ego') && !used[a].ego && taken[a] > 0) FIRE.ego(a); // Ultra Ego: en cuanto le hieren (tampoco le quita el turno)
      if (has(a, 'makanko') && !used[a].mk && acts[a] >= TR.MKN) { FIRE.makanko(a); return; }
      if (has(a, 'hakai') && !used[a].hk && hp[d] < TR.HAKAI) { FIRE.hakai(a); return; }
      if (has(a, 'gates') && !used[a].gt && hp[a] < TR.GATEHP) { FIRE.gates(a); return; }
      if (has(a, 'mugetsu') && !used[a].mg && hp[a] < TR.MUGHP) { FIRE.mugetsu(a); return; }
      if (has(a, 'wood') && !used[a].wd && hp[a] < TR.WDHP) { FIRE.wood(a); return; }
      if (has(a, 'rumbling') && !used[a].rb && hp[a] < TR.RBHP) { FIRE.rumbling(a); return; }
      if (has(a, 'gear5') && !used[a].g5 && hp[a] < TR.G5HP) { FIRE.gear5(a); return; }
      if (has(a, 'adult') && !used[a].gon && hp[a] < TR.GONHP) { FIRE.adult(a); return; }
      if (has(a, 'serious') && !used[a].ser && taken[a] >= TR.SER) { FIRE.serious(a); return; }
      if (has(a, 'time') && !used[a].ts && (hp[a] < .75 || rng() < .25)) { FIRE.time(a); return; }
      if (has(a, 'zawarudo') && !used[a].ts && (hp[a] < .75 || rng() < .25)) { FIRE.zawarudo(a); return; }
      if ((has(a, 'domain') || has(a, 'shrine')) && !used[a].dom && en[a] >= TR.DOMC && (hp[a] < .8 || rng() < .25)) { FIRE.domain(a); return; }
      if (X[a].ill > 0) { X[a].ill--; rec({ a: d, k: 'tr', tr: 'mirage', by: a }); return; } // Kyōka Suigetsu: ataca a una ilusión
      if (X[a].gs > 0) { X[a].gs--; const v = hurt(a, Math.min(.2, AN.BASE * (.6 + .4 * rng()))); rec({ a, k: 'tr', tr: 'self', dmg: +v.toFixed(4) }); awaken(a); return; } // Geass: se golpea a sí mismo
      // ATAQUE DEFINITIVO: una vez por duelo, contra las cuerdas y con ki de sobra, su técnica insignia a la máxima potencia
      if (!used[a].ul && hp[a] < AN.ULHP && en[a] >= AN.ULC && rng() < AN.ULP) { used[a].ul = 1; en[a] -= AN.ULC; strike(a, 'sp', { ul: 1, v: 0 }, AN.ULX); return; }
      const sure = dom[a] > 0, free = X[a].hk > 0; // Hinokami Kagura: la danza encadena técnicas sin gastar ki
      const wantSp = free || en[a] >= AN.SPC && rng() < .2 + (S(a, 'ENE') >= S(a, 'STR') ? .14 : 0) + (hp[a] < .4 ? .12 : 0);
      if (wantSp) {
        if (free) X[a].hk--; else en[a] -= AN.SPC;
        if (!intercept(a)) return;
        if (en[d] >= AN.SPC && rng() < .3) { // CHOQUE DE TÉCNICAS
          en[d] -= AN.SPC;
          const q = clamp(1 / (1 + Math.pow(10, -ex(S(a, 'ENE') - S(d, 'ENE')) * AN.K1 / AN.KS)), .1, .9), w = rng() < q ? a : 1 - a, l = 1 - w;
          let x = .5; const fr = []; // punto de choque (0 = lado del jugador 0, 1 = lado del jugador 1); empuja hacia el perdedor
          for (let i = 0; i < 4; i++) { x = clamp(x + (rng() - .5) * .34 + (l === 1 ? .05 : -.05), .2, .8); fr.push(+x.toFixed(2)); }
          fr.push(l === 1 ? 1 : 0);
          const crit = rng() < .1, dx = Math.min(1, AN.BASE * mul(S(w, 'ENE') - S(l, 'DUR')) * (.8 + .4 * rng()) * 1.7 * (crit ? 1.4 : 1) * (has(l, 'anti') ? TR.ANTI : 1) * boost(w, l));
          const g = guard(l, dx), v = g ? 0 : hurt(l, dx);
          rec({ a, k: 'clash', w, crit, fr, dmg: +v.toFixed(4), v: rndi(rng, 0, 5), vw: rndi(rng, 0, 5) });
          if (g) block(l, g, w); else { took(l, v); awaken(l); }
          return;
        }
      }
      const dS = skill(d) - skill(a); // cuánto más hábil es el que recibe
      if (!wantSp && !sure) { // golpe con el cuerpo: a veces lo agarra (no se esquiva) o se golpean los dos a la vez
        const r = rng();
        if (r < AN.GRAB + (S(a, 'STR') > S(a, 'SPD') ? AN.GRB : 0) && !has(d, 'ui') && !has(d, 'ultra') && !has(d, 'supreme')) { strike(a, 'hit', { gr: 1 }, AN.GRX); clone(a); return; }
        if (r > 1 - AN.TRADE && dS > -120) { strike(a, 'hit', { tx: 1 }, AN.TRX); if (hp[0] > 0 && hp[1] > 0) strike(d, 'hit', { tx: 2 }, AN.TRX); return; }
      }
      const acc = sure ? 1 : clamp(.8 + (skill(a) - skill(d)) / AN.KA + (wantSp ? .05 : 0) + (X[a].g5 ? TR.G5A : 0) - (has(d, 'ui') ? TR.UI : has(d, 'ultra') ? TR.ULTRA : has(d, 'supreme') ? TR.SUPM : 0), .35, .95);
      if (rng() > acc) {
        rec({ a, k: 'miss', crit: false, sp: wantSp, v: rndi(rng, 0, 5) });
        if (has(d, 'ultra')) strike(d, 'ctr', { ui: 1 }); // Ultra Instinto: cada esquiva es un contraataque a plena potencia
        else if (rng() < .22 + Math.max(0, S(d, 'TEC') - S(a, 'TEC')) / 1500) strike(d, 'ctr');
        clone(a); return;
      }
      let tg = null, mlt = 1; // golpe que entra: el rival lo bloquea o lo convierte en un combo aéreo
      if (!wantSp && !sure) { const r = rng();
        if (r < clamp(AN.BLK + dS / 4000, .02, .12)) { tg = { bk: 1 }; mlt = AN.BKX; }
        else if (r > 1 - clamp(AN.CMB - dS / 4000, .05, .2)) { tg = { cb: rndi(rng, 3, 5) }; mlt = AN.CBX; } }
      strike(a, wantSp ? 'sp' : 'hit', tg, mlt);
      if (wantSp) hino(a);
      clone(a);
    };
    const act = a => { const inDom = dom[a] > 0; turn(a); if (inDom) dom[a] = Math.max(0, dom[a] - 1); };
    const end = () => {
      for (const i of [0, 1]) if (hp[i] <= 0 && has(i, 'rose') && !X[i].gone && hp[1 - i] > 0) { // Rosa del Pobre: cuando Netero cae, la bomba explota
        const g = guard(1 - i, TR.ROSE);
        if (g) { rec({ a: i, k: 'tr', tr: 'rose', dmg: 0 }); block(1 - i, g, i); }
        else { const v = hurt(1 - i, TR.ROSE); rec({ a: i, k: 'tr', tr: 'rose', dmg: +v.toFixed(4) }); }
      }
      return { w: hp[0] > 0 ? 0 : hp[1] > 0 ? 1 : -1, hp, hits, en, aw, dmg, fem: X.map(x => !!x.fem), spc: X.map(x => !!x.spc) }; // w = -1: caen los dos
    };
    const KO = () => hp[0] <= 0 || hp[1] <= 0;
    const cap = () => { // tope de golpes (o de intercambios): el que va peor cae con un último golpe
      if (hp[0] <= 0 || hp[1] <= 0) return;
      const l = hp[0] < hp[1] ? 0 : hp[1] < hp[0] ? 1 : +(rng() < .5), v = hurt(l, hp[l]);
      rec({ a: 1 - l, k: 'crit', crit: true, dmg: +v.toFixed(4), v: rndi(rng, 0, 5) });
    };
    // Lo que pasa al empezar el duelo, antes del primer golpe. Devuelve true si el duelo ya ha terminado.
    // tc = combate táctico: al empezar solo saltan la Death Note, el Toque de Dios y lo que anula o roba habilidades (Puerta de la Verdad,
    // anti-magia, Gran Sacerdote, Cadena del Juicio, Skill Hunter) y los pasivos. Los ataques de apertura (gravedad, meteoritos, sombras,
    // Fragmentos de Luz, calamidades, peticiones, Haki del Rey y Borrar) los dispara el jugador como ★ a partir del 2.º intercambio (OPEN)
    const pre = tc => {
      // DEATH NOTE: antes que nada (ni God llega a tiempo, y no se puede robar ni anular). Light escribe el nombre, el rival lo mata
      // de un golpe porque es un simple humano y 40 segundos después al rival se le para el corazón. Siempre caen los dos.
      const dw = tr.indexOf('dnote');
      if (dw >= 0 && tr[1 - dw] !== 'dnote') {
        const v = 1 - dw;
        rec({ a: dw, k: 'tr', tr: 'dnote' });
        const x = hurt(dw, hp[dw]); rec({ a: v, k: 'crit', crit: true, dmg: +x.toFixed(4), v: rndi(rng, 0, 5) });
        const y = hurt(v, hp[v]); rec({ a: dw, k: 'tr', tr: 'heart', dmg: +y.toFixed(4) });
        return true;
      }
      // GOD: actúa primero y borra al rival de un solo toque (si los dos lo fueran, combate normal)
      const gd = tr.map(t => t === 'touch');
      if (gd[0] !== gd[1]) {
        const a = gd[0] ? 0 : 1; X[1 - a].gone = 1;
        rec({ a, k: 'tr', tr: 'touch' });
        const v = hurt(1 - a, hp[1 - a]);
        rec({ a, k: 'spc', crit: true, dmg: +v.toFixed(4), v: 0 });
        return true;
      }
      for (const i of [0, 1]) if (F[i].fem) { bo[i] += TR.ECLB; rec({ a: i, k: 'tr', tr: 'femto' }); } // Griffith sigue siendo Femto
      for (const i of [0, 1]) if (F[i].spc) { bo[i] += TR.SPCB; rec({ a: i, k: 'tr', tr: 'superp' }); } // Cell sigue siendo Super Perfect
      // LA PUERTA DE LA VERDAD (Truth): antes que nada, es un dios. A los que no son dioses supremos les quita la habilidad y el despertar
      for (const i of [0, 1]) {
        const o = 1 - i; if (!has(i, 'gate') || KO()) continue;
        const low = pwOf(o) < TR.GOD, take = low && tr[o] && tr[o] !== 'touch' ? tr[o] : '';
        if (take) tr[o] = ''; if (low) { X[o].noaw = 1; bo[o] -= TR.GATEB; } // y se cobra parte de su cuerpo
        en[o] = Math.max(0, en[o] - TR.GATEE); const v = hurt(o, Math.max(0, Math.min(hp[o] - .02, TR.GATEH)));
        rec(Object.assign({ a: i, k: 'tr', tr: 'gate', dmg: +v.toFixed(4) }, take ? { s: take } : null));
      }
      // al empezar el duelo, por este orden: anti-magia → Cadena del Juicio → Skill Hunter → Haki / Borrar → el resto
      for (const i of [0, 1]) { const o = 1 - i; if (has(i, 'anti') && tr[o]) { rec({ a: i, k: 'tr', tr: 'anti', s: tr[o] }); tr[o] = ''; } }
      for (const i of [0, 1]) { const o = 1 - i; if (has(i, 'supreme') && tr[o] && tr[o] !== 'touch' && pwOf(o) < pwOf(i)) { rec({ a: i, k: 'tr', tr: 'supreme', s: tr[o] }); tr[o] = ''; } } // Gran Sacerdote
      for (const i of [0, 1]) {
        const o = 1 - i; if (!has(i, 'chain') || KO()) continue;
        if (TROUPE.includes(F[o].n)) { const v = hurt(o, hp[o]); rec({ a: i, k: 'tr', tr: 'chain', ko: 1, dmg: +v.toFixed(4) }); }
        else { bo[i] += TR.EMB; X[i].emp = 1; rec({ a: i, k: 'tr', tr: 'chain' }); }
      }
      if (KO()) return true;
      for (const i of [0, 1]) { const o = 1 - i; if (has(i, 'steal') && tr[o] && tr[o] !== 'touch') { rec({ a: i, k: 'tr', tr: 'steal', s: tr[o] }); tr[i] = tr[o]; tr[o] = ''; } }
      for (const i of [0, 1]) inf[i] = has(i, 'inf') ? TR.INF : 0;
      for (const i of [0, 1]) {
        if (KO() || tc) break;
        if (has(i, 'haki')) FIRE.haki(i);
        if (has(i, 'erase')) FIRE.erase(i);
      }
      if (KO()) return true;
      for (const i of [0, 1]) { // el resto de rasgos que se activan al empezar el duelo
        const o = 1 - i; if (KO()) break;
        if (has(i, 'wish') && !tc) { FIRE.wish(i); if (KO()) break; }
        if (has(i, 'legend')) rec({ a: i, k: 'tr', tr: 'legend' });   // Broly: su poder empieza a subir
        if (has(i, 'makanko')) rec({ a: i, k: 'tr', tr: 'makanko' }); // Piccolo se lleva dos dedos a la frente y empieza a cargar
        if (has(i, 'sun')) rec({ a: i, k: 'tr', tr: 'sun' });
        if (has(i, 'heaven')) rec({ a: i, k: 'tr', tr: 'heaven' });
        if (has(i, 'kyoka')) { X[o].ill = TR.KYO; rec({ a: i, k: 'tr', tr: 'kyoka' }); }
        if (has(i, 'geass')) { X[o].gs = TR.GS; rec({ a: i, k: 'tr', tr: 'geass' }); }
        if (has(i, 'ackerman') && pwOf(o) - pwOf(i) >= 40) rec({ a: i, k: 'tr', tr: 'ackerman' });
        if (tc) continue; // táctico: los ataques de apertura son ★ (ver OPEN)
        if (has(i, 'meteor')) FIRE.meteor(i);
        if (has(i, 'arise')) FIRE.arise(i);
        if (has(i, 'creator')) FIRE.creator(i);
        if (has(i, 'gravity')) FIRE.gravity(i);
        if (has(i, 'calamity')) FIRE.calamity(i);
      }
      return KO();
    };

    /* ---- MODO TÁCTICO: intercambios (ver COMBATE TÁCTICO, arriba) ---- */
    let xn = 0, xd = 0; const sk = [0, 0], H =[{ S: 0, G: 0, T: 0 }, { S: 0, G: 0, T: 0 }]; // sk: aturdido este intercambio · H: lo que suele elegir cada uno
    const canT = p => en[p] >= AN.SPC || X[p].hk > 0;
    const canU = p => !used[p].ul && hp[p] < AN.ULHP && en[p] >= AN.ULC;
    const ready = p => { // la habilidad ★ que puede disparar ahora mismo ('' si ninguna)
      const q = 1 - p, u = used[p];
      if (has(p, 'gen') && !u.gen) return 'gen';
      if (has(p, 'tsukuyomi') && !u.tk) return 'tsukuyomi';
      if (has(p, 'legend') && !u.lgw && hp[p] < TR.LGHP) return 'wrath';
      if (has(p, 'makanko') && !u.mk && acts[p] >= TR.MKN) return 'makanko';
      if (has(p, 'hakai') && !u.hk && hp[q] < XA.HAK) return 'hakai';
      if (has(p, 'gates') && !u.gt && hp[p] < TR.GATEHP) return 'gates';
      if (has(p, 'mugetsu') && !u.mg && hp[p] < TR.MUGHP) return 'mugetsu';
      if (has(p, 'wood') && !u.wd && hp[p] < TR.WDHP) return 'wood';
      if (has(p, 'rumbling') && !u.rb && hp[p] < TR.RBHP) return 'rumbling';
      if (has(p, 'gear5') && !u.g5 && hp[p] < TR.G5HP) return 'gear5';
      if (has(p, 'ego') && !u.ego) return 'ego'; // Ultra Ego: cuando quiera
      if (has(p, 'adult') && !u.gon && hp[p] < TR.GONHP) return 'adult';
      if (has(p, 'serious') && !u.ser && taken[p] >= TR.SER) return 'serious';
      if ((has(p, 'time') || has(p, 'zawarudo')) && !u.ts) return tr[p];
      if ((has(p, 'domain') || has(p, 'shrine')) && !u.dom && en[p] >= TR.DOMC) return tr[p];
      if (OPEN[tr[p]] && !u[OPEN[tr[p]]] && xd >= 1) return tr[p]; // ataque de apertura: desde el 2.º intercambio
      return '';
    };
    // Lo que puede elegir p: s = aturdido (no elige) · t técnica · u definitivo · a habilidad ★ lista · k su habilidad ★ (aunque no esté lista) · x ya la ha usado
    const can = p => sk[p] ? { s: 1 } : { t: canT(p) ? 1 : 0, u: canU(p) ? 1 : 0, a: ready(p), k: XACT[tr[p]] ? tr[p] : '', x: XACT[tr[p]] && used[p][XACT[tr[p]]] ? 1 : 0 };
    const ok = (p, k) => k === 'S' || k === 'G' || k === 'T' && canT(p) || k === 'U' && canU(p) || k === 'A' && !!ready(p);
    // Antes de cada intercambio (el más rápido primero): llamas, cortes y enfermedad; quién está aturdido; lo que recupera cada uno
    const prep = () => {
      tac = true; xm = XA.XM; xg = XA.PG; sk[0] = sk[1] = 0;
      for (const a of rng() < pA() ? [0, 1] : [1, 0]) {
        if (KO() || startDmg(a)) return;
        if (stun[a] > 0) { stun[a]--; sk[a] = 1; rec({ a, k: 'tr', tr: 'stun' }); } else upkeep(a);
      }
    };
    const dodge = (a, d) => dom[a] > 0 ? 0 : clamp(XA.DG + (skill(d) - skill(a)) / AN.KA + (has(d, 'ui') ? XA.UI : has(d, 'ultra') ? XA.ULTRA : has(d, 'supreme') ? XA.SUPM : 0) - (X[a].g5 ? TR.G5A : 0), 0, .6);
    const miss = a => rec({ a, k: 'miss', crit: false, sp: false, v: rndi(rng, 0, 5) });
    const tech = (p, tag, mlt = 1) => { if (!intercept(p)) return false; strike(p, 'sp', tag, mlt); hino(p); clone(p); return true; };
    const land = p => { // Golpe sin respuesta: como en el combate automático (agarre, esquiva y contraataque, combo aéreo)
      const d = 1 - p, dS = skill(d) - skill(p);
      if (dom[p] <= 0) {
        const r = rng();
        if (r < AN.GRAB + (S(p, 'STR') > S(p, 'SPD') ? AN.GRB : 0) && !has(d, 'ui') && !has(d, 'ultra') && !has(d, 'supreme')) { strike(p, 'hit', { gr: 1 }, AN.GRX); clone(p); return; }
        if (rng() < dodge(p, d)) {
          miss(p);
          if (has(d, 'ultra')) strike(d, 'ctr', { ui: 1 }); else if (rng() < .22 + Math.max(0, S(d, 'TEC') - S(p, 'TEC')) / 1500) strike(d, 'ctr');
          clone(p); return;
        }
        if (r > 1 - clamp(AN.CMB - dS / 4000, .05, .2)) { strike(p, 'hit', { cb: rndi(rng, 3, 5) }, AN.CBX); clone(p); return; }
      }
      strike(p, 'hit'); clone(p);
    };
    const free = (p, k) => { // el rival no responde (aturdido, engañado…): lo suyo entra solo
      if (k === 'G') { en[p] = Math.min(1, en[p] + XA.CHG); rec({ a: p, k: 'chg' }); }
      else if (k === 'U') strike(p, 'sp', { ul: 1, v: 0 }, AN.ULX);
      else if (k === 'T') tech(p);
      else land(p);
    };
    const trade = o => { // Golpe contra Golpe: el más rápido pega primero (y más fuerte); si el otro lo esquiva, le contraataca
      const f = o[0], s = o[1];
      if (rng() < dodge(f, s)) { miss(f); strike(s, 'ctr', has(s, 'ultra') ? { ui: 1 } : null, XA.CTX); clone(f); return; }
      strike(f, 'hit', { tx: 1 }, XA.TX1);
      if (!KO()) { if (rng() < dodge(s, f)) { miss(s); strike(f, 'ctr', has(f, 'ultra') ? { ui: 1 } : null, XA.CTX); } else strike(s, 'hit', { tx: 2 }, XA.TX2); }
      clone(f); clone(s);
    };
    const parry = (g, s) => { // Guardia contra Golpe: lo para (casi no le hace nada), contraataca y recupera algo de ki
      // dentro de su dominio el golpe es seguro y la guardia no sirve (dg)… salvo la de alguien mucho más fuerte (DGP de poder más): esa aguanta (dh)
      const sure = dom[s] > 0;
      if (sure && pwOf(g) - pwOf(s) < XA.DGP) { strike(s, 'hit', { dg: 1 }); clone(s); return -1; }
      strike(s, 'hit', sure ? { bk: 1, pr: 1, dh: 1 } : { bk: 1, pr: 1 }, XA.PRC);
      if (!KO()) { en[g] = Math.min(1, en[g] + XA.PRE); strike(g, 'ctr', has(g, 'ultra') || has(g, 'supreme') ? { pr: 1, ui: 1 } : { pr: 1 }, XA.PRX); } // Ultra Instinto y el instinto de ángel: contraataque a plena potencia
      return g;
    };
    const xclash = u => { // choque de técnicas (u[p] = el de p es su definitivo: empuja más y revienta más)
      // Gana el que tenga más energía, y con claridad: +100 → 77 %, +200 → 92 %, +300 → 97 %, +400 → 99 %. El definitivo cuenta como UQ de energía
      // (antes la curva era casi plana hasta +250 y con un tope del 90 %: Vegeta perdía 1 de cada 4 choques contra Kenjaku, 380 por debajo)
      const dE = S(0, 'ENE') - S(1, 'ENE') + (u[0] ? XA.UQ : 0) - (u[1] ? XA.UQ : 0), q = clamp(1 / (1 + Math.pow(10, -dE / XA.CQ)), .01, .99);
      const w = rng() < q ? 0 : 1, l = 1 - w;
      let x = .5; const fr = [];
      for (let i = 0; i < 4; i++) { x = clamp(x + (rng() - .5) * .34 + (l === 1 ? .05 : -.05), .2, .8); fr.push(+x.toFixed(2)); }
      fr.push(l === 1 ? 1 : 0);
      const crit = rng() < .1, dx = Math.min(XA.HCU, AN.BASE * pm(S(w, 'ENE') - S(l, 'DUR')) * (.8 + .4 * rng()) * 1.7 * (crit ? 1.4 : 1) * (u[w] ? XA.UCX : 1) * (has(l, 'anti') ? TR.ANTI : 1) * boost(w, l));
      const g = guard(l, dx), v = g ? 0 : hurt(l, dx);
      rec({ a: 0, k: 'clash', w, crit, fr, dmg: +v.toFixed(4), v: u[0] ? 0 : rndi(rng, 0, 5), vw: u[1] ? 0 : rndi(rng, 0, 5), ul: [u[0] ? 1 : 0, u[1] ? 1 : 0] });
      if (g) block(l, g, w); else { took(l, v); awaken(l); }
    };
    const techs = (out, o) => { // Técnica o definitivo contra técnica o definitivo
      const u = out.map(k => k === 'U'), go = [1, 1];
      for (const p of o) if (!u[p] && !KO()) go[p] = intercept(p) ? 1 : 0; // a una técnica la pueden parar antes de chocar (a un definitivo, no)
      if (KO()) return;
      if (go[0] && go[1]) { xclash(u); return; }
      for (const p of o) if (go[p] && !KO()) { if (u[p]) strike(p, 'sp', { ul: 1, v: 0 }, AN.ULX); else { strike(p, 'sp'); hino(p); clone(p); } }
    };
    // Piedra, papel o tijera. Devuelve quién ha leído mejor al rival (0 | 1) o -1
    const rps = (out, o) => {
      const [x, y] = out, who = (k, l) => x === k && y === l ? 0 : y === k && x === l ? 1 : -1, isT = k => k === 'T' || k === 'U';
      if (x === 'N' && y === 'N') return -1;
      if (x === 'N' || y === 'N') { const p = x === 'N' ? 1 : 0; free(p, out[p]); return -1; }
      if (x === 'G' && y === 'G') { for (const p of [0, 1]) en[p] = Math.min(1, en[p] + XA.CHG); rec({ a: o[0], k: 'chg', both: 1 }); return -1; }
      if (x === 'S' && y === 'S') { trade(o); return -1; }
      if (isT(x) && isT(y)) { techs(out, o); return -1; }
      let p;
      if ((p = who('G', 'S')) >= 0) return parry(p, 1 - p);
      if ((p = who('T', 'G')) >= 0) return tech(p, { gb: 1 }, XA.GBX) ? p : -1;                                 // rompe la guardia
      if ((p = who('S', 'T')) >= 0) { strike(p, 'hit', { cb: rndi(rng, 3, 5), it: 1 }, XA.ITX); clone(p); return p; } // la interrumpe
      if ((p = who('U', 'G')) >= 0) { strike(p, 'sp', { ul: 1, v: 0, gd: 1 }, AN.ULX * XA.UGX); return -1; }
      if ((p = who('U', 'S')) >= 0) { strike(p, 'sp', { ul: 1, v: 0 }, AN.ULX); return -1; }
      return -1;
    };
    // Un intercambio: c = [lo que elige el 0, lo que elige el 1] ('S' | 'G' | 'T' | 'U' | 'A'). Lo que no vale se cambia por Golpe.
    const exch = c => {
      xn++;
      const ch = [0, 1].map(p => sk[p] ? 'N' : ok(p, c && c[p]) ? c[p] : 'S'), ak = ['', ''];
      for (const p of [0, 1]) for (const k of ['S', 'G', 'T']) H[p][k] = H[p][k] * .75 + (ch[p] === k ? 1 : 0); // memoria de lo que suele hacer
      const inDom = dom.map(v => v > 0), o = rng() < pA() ? [0, 1] : [1, 0], out = ch.slice();
      let rd = -1;
      for (const p of o) { // 1) las habilidades ★, antes que nada (el más rápido primero)
        if (out[p] !== 'A' || KO()) continue;
        const q = 1 - p, k = ready(p), s0 = stun[q];
        if (!k) { out[p] = ch[p] = 'S'; continue; } // ya no está lista (el rival se ha curado…): golpea
        ak[p] = k; out[p] = 'N'; FIRE[k === 'shrine' ? 'domain' : k](p);
        if (!KO() && out[q] !== 'N' && stun[q] > s0) { // le deja sin turno (Genjutsu, Tsukuyomi, el Rugido de Broly): pierde lo que iba a hacer
          if (stun[q] > 0) stun[q]--; out[q] = 'N'; rec({ a: q, k: 'tr', tr: 'stun' });
        }
      }
      if (!KO()) {
        for (const p of [0, 1]) { // 2) el ki del definitivo y de las técnicas (la técnica interrumpida también lo gasta). Si ya no le llega, golpea
          if (out[p] === 'U') { if (!used[p].ul && en[p] >= AN.ULC) { used[p].ul = 1; en[p] -= AN.ULC; } else out[p] = 'S'; }
          else if (out[p] === 'T') { if (X[p].hk > 0) X[p].hk--; else if (en[p] >= AN.SPC) en[p] -= AN.SPC; else out[p] = 'S'; }
        }
        for (const p of o) { // 3) Kyōka Suigetsu y Geass: el primer ataque (golpe o técnica) del engañado se pierde
          if (KO() || (out[p] !== 'S' && out[p] !== 'T')) continue;
          if (X[p].ill > 0) { X[p].ill--; rec({ a: 1 - p, k: 'tr', tr: 'mirage', by: p }); out[p] = 'N'; }
          else if (X[p].gs > 0) { X[p].gs--; const v = hurt(p, Math.min(.2, AN.BASE * (.6 + .4 * rng()))); rec({ a: p, k: 'tr', tr: 'self', dmg: +v.toFixed(4) }); awaken(p); out[p] = 'N'; }
        }
        if (!KO()) rd = rps(out, o); // 4) piedra, papel o tijera
        for (const p of o) if (has(p, 'heaven') && !sk[p] && xn % XA.MIH === 0 && !KO()) { rec({ a: p, k: 'tr', tr: 'mih' }); land(p); } // Made in Heaven: el tiempo se acelera y Pucci golpea otra vez
      }
      for (const p of [0, 1]) if (inDom[p]) dom[p] = Math.max(0, dom[p] - 1);
      xd++; // intercambios ya resueltos (xn sube al empezar uno: así lo que puede elegir no cambia entre can() y exch())
      return { c: ch, ak, r: rd };
    };
    // La CPU (y el modo AUTO): ★ y definitivo cuando conviene; si no, piedra, papel o tijera según lo que suele hacer el rival.
    // lvl 1 fácil (más al azar) · 2 normal · 3 difícil (casi siempre la mejor respuesta). No ve lo que ha elegido el rival en este intercambio.
    const auto = (p, lvl = 2, r = rng) => {
      if (sk[p]) return 'N';
      const q = 1 - p, k = ready(p);
      if (k && r() < (k === 'time' || k === 'zawarudo' ? (hp[p] < .6 || hp[q] < .35 ? .8 : .3) : XAI[k] || .5)) return 'A';
      if (canU(p) && r() < .6) return 'U';
      const tq = !sk[q] && canT(q), h = H[q], w = [h.S + .9, h.G + .7, tq ? h.T + .7 : 0], n = w[0] + w[1] + w[2], [ps, pg, pt] = w.map(v => v / n), K = .5;
      const ev = { S: -.9 * pg + 1.35 * pt, G: .8 * ps + XA.CHG * K * pg - 1.7 * pt, T: canT(p) ? -1.35 * ps + 1.7 * pg - (X[p].hk > 0 ? 0 : AN.SPC * K) : -9 };
      if (en[p] < AN.SPC) ev.G += .15;  // sin ki: a cargar
      if (hp[q] < .15) ev.S += .25;     // a rematar
      const tau = lvl >= 3 ? .3 : lvl <= 1 ? 1.1 : .55, ks = ['S', 'G', 'T'], ws = ks.map(x => Math.exp(ev[x] / tau));
      let x = r() * (ws[0] + ws[1] + ws[2]);
      for (let i = 0; i < 3; i++) if ((x -= ws[i]) < 0) return ks[i];
      return 'S';
    };
    return { hits, pre, act, end, KO, cap, pA, prep, exch, can, auto, take: () => hits.splice(0), xn: () => xn };
  }
  function duel(rng, A, B) { // el combate automático de siempre (resolveAnime, las pruebas): turnos según la velocidad hasta que uno cae
    const D = mkDuel(rng, A, B);
    if (!D.pre()) { while (!D.KO() && D.hits.length < AN.CAP) D.act(rng() < D.pA() ? 0 : 1); D.cap(); }
    return D.end();
  }

  // Antes del combate de anime cada jugador puede ordenar a sus luchadores. perm = nuevo orden con los índices actuales (p. ej. [2,0,1]).
  function order(g, p, perm) {
    if (g.cat !== 'anime' || g.phase !== 'fight' || (p !== 0 && p !== 1)) return false;
    const c = g.P[p].c;
    if (!Array.isArray(perm) || perm.length !== c.length || new Set(perm).size !== c.length || perm.some(x => !Number.isInteger(x) || x < 0 || x >= c.length)) return false;
    g.P[p].c = perm.map(x => c[x]); return true;
  }

  /* ---------- COMBATE POR EQUIPOS (anime): el ganador de cada duelo sigue con la vida que le quede (y algo de ki) contra el siguiente ----------
     Lo comparten el combate automático (resolveAnime) y el táctico (battle / bStep). */
  const aniTeams = g => g.P.map(p => p.c.map(c => { const st = stats(c); return { n: c.n, pw: c.pw, tr: c.tr || '', am: (c.mv || []).findIndex(m => /amaterasu/i.test(m)), nmv: (c.mv || []).length || 1, st, hm: hpMax(st), f: 1, e: 1, aw: false, dead: false, ko: 0, dmg: 0, fem: false, spc: false }; }));
  const bAlive = (B, p) => B.i[p] < B.T[p].length;
  const bAdv = (B, p) => { do B.i[p]++; while (B.i[p] < B.T[p].length && B.T[p][B.i[p]].dead); }; // el siguiente que siga vivo
  const bSend = (B, ev, p) => { const c = B.T[p][B.i[p]]; ev.push({ t: 'send', p, k: B.i[p], n: c.n, f: +c.f.toFixed(4), e: +c.e.toFixed(3), aw: c.aw, st: c.st, hm: c.hm }); };
  const bDone = (B, ev, sim) => { // un duelo ha terminado: quién cae, quién sigue (y con cuánto) y quién sale
    const T = B.T, i = B.i, A = T[0][i[0]], C = T[1][i[1]];
    A.dmg += sim.dmg[0]; C.dmg += sim.dmg[1]; A.aw = sim.aw[0]; C.aw = sim.aw[1];
    if (sim.fem[0]) A.fem = true; if (sim.fem[1]) C.fem = true; // Eclipse: ya es Femto el resto del combate
    if (sim.spc[0]) A.spc = true; if (sim.spc[1]) C.spc = true; // Cell ya se ha autodestruido: Super Perfect el resto del combate
    if (sim.w < 0) { // doble K.O.: caen los dos a la vez (Death Note, Rosa del Pobre…)
      [A, C].forEach((c, p) => { c.f = 0; c.dead = true; c.ko++; ev.push({ t: 'down', p, k: i[p], n: c.n }); });
      ev.push({ t: 'dko', a: A.n, b: C.n });
      bAdv(B, 0); bAdv(B, 1);
      for (const p of [0, 1]) if (bAlive(B, p)) bSend(B, ev, p);
      return;
    }
    const wp = sim.w, lp = 1 - wp, W = T[wp][i[wp]], L = T[lp][i[lp]];
    const rem = Math.max(.03, sim.hp[wp]);
    W.f = rem; W.e = Math.min(1, sim.en[wp] + .3); W.ko++; L.f = 0; L.dead = true;
    ev.push({ t: 'down', p: lp, k: i[lp], n: L.n }, { t: 'stands', p: wp, n: W.n, pct: Math.round(rem * 100), hp: Math.ceil(rem * W.hm), hm: W.hm, e: +W.e.toFixed(3) });
    bAdv(B, lp); if (bAlive(B, lp)) bSend(B, ev, lp);
  };
  const bEnd = B => {
    const T = B.T, w = bAlive(B, 0) ? 0 : bAlive(B, 1) ? 1 : -1;
    const all = T.flatMap((t, p) => t.map(c => ({ p, n: c.n, ko: c.ko, dmg: c.dmg })));
    const mvp = all.length ? all.sort((x, y) => y.ko - x.ko || y.dmg - x.dmg)[0] : null;
    return { t: 'end', w, sv: w < 0 ? [] : T[w].filter(c => !c.dead).map(c => ({ n: c.n, f: c.f, hm: c.hm })), mvp: mvp && { p: mvp.p, n: mvp.n, ko: mvp.ko, dmg: +mvp.dmg.toFixed(3) } };
  };

  // Combate final de anime (automático): devuelve el guion completo (eventos) para animarlo. Solo lleva nombres, vida, ki y estadísticas.
  function resolveAnime(g) {
    const B = { rng: g.rng, T: aniTeams(g), i: [0, 0], k: 0 }, ev = [{ t: 'start', teams: B.T.map(t => t.map(c => c.n)) }];
    for (const p of [0, 1]) if (bAlive(B, p)) bSend(B, ev, p);
    while (bAlive(B, 0) && bAlive(B, 1)) {
      const A = B.T[0][B.i[0]], C = B.T[1][B.i[1]], sim = duel(B.rng, A, C);
      ev.push({ t: 'duel', k: B.k++, a: A.n, b: C.n, hits: sim.hits });
      bDone(B, ev, sim);
    }
    const e = bEnd(B); ev.push(e);
    return { ev, winner: e.w };
  }

  /* COMBATE TÁCTICO por equipos. battle(g) prepara el combate y deja en B.ev los primeros eventos; después, cada vez que los dos han
     elegido, bStep(B, [k0, k1]) resuelve el intercambio y devuelve lo que ha pasado. La lista de eventos acaba siempre en
       { t:'need', x, can:[can0, can1] }  → toca elegir (x = número de intercambio; can = lo que puede elegir cada uno, ver can())
       { t:'end', w, sv, mvp }            → se acabó (B.w = ganador: 0, 1 o -1 empate)
     Eventos nuevos: { t:'duel', …, hits } trae solo lo que pasa al empezar el duelo; { t:'hits', x, c, ak, r, hits } = un intercambio:
     c = lo que eligió cada uno ('N' = aturdido), ak = habilidad ★ disparada, r = quién leyó mejor al rival (-1 nadie).
     Golpes nuevos en el guion: { k:'chg' } cargar ki (both = los dos) · tag pr = parada y contraataque · it = interrumpe la técnica (combo)
     · gb = la técnica rompe la guardia · gd = el definitivo entra contra la guardia · clash con ul = [definitivo del 0, del 1] */
  function bFlow(B, ev) {
    while (bAlive(B, 0) && bAlive(B, 1)) {
      if (!B.D) {
        const A = B.T[0][B.i[0]], C = B.T[1][B.i[1]], D = B.D = mkDuel(B.rng, A, C);
        let over = D.pre(1); if (!over) { D.prep(); over = D.KO(); }
        const sim = over ? D.end() : null;
        ev.push({ t: 'duel', k: B.k++, a: A.n, b: C.n, hits: D.take() });
        if (over) { B.D = null; bDone(B, ev, sim); continue; }
      }
      B.need = { t: 'need', x: ++B.x, can: [B.D.can(0), B.D.can(1)] }; ev.push(B.need);
      return ev;
    }
    B.D = null; B.need = null;
    const e = bEnd(B); B.w = e.w; ev.push(e);
    return ev;
  }
  function battle(g) {
    const B = { rng: g.rng, T: aniTeams(g), i: [0, 0], k: 0, x: 0, D: null, need: null, w: null }, ev = [{ t: 'start', teams: B.T.map(t => t.map(c => c.n)), tac: 1 }];
    for (const p of [0, 1]) if (bAlive(B, p)) bSend(B, ev, p);
    B.ev = bFlow(B, ev);
    return B;
  }
  function bStep(B, acts) {
    const D = B.D;
    if (!D || !B.need) return [];
    const ev = [], r = D.exch(Array.isArray(acts) ? acts : []);
    let over = D.KO();
    if (!over && D.xn() >= XA.CAP) { D.cap(); over = true; } // tope de intercambios
    if (!over) { D.prep(); over = D.KO(); }                  // lo que pasa antes del siguiente (llamas, regeneración…)
    const sim = over ? D.end() : null;
    ev.push({ t: 'hits', x: B.x, c: r.c, ak: r.ak, r: r.r, hits: D.take() });
    B.need = null;
    if (over) { B.D = null; bDone(B, ev, sim); }
    return bFlow(B, ev);
  }
  const bAuto = (B, p, lvl) => B.D && B.need ? B.D.auto(p, lvl) : 'S'; // lo que elegiría la CPU por el jugador p
  /* COMBATE AUTOMÁTICO (el que se juega ahora): el mismo motor que el táctico (guardias, paradas, técnicas, definitivos, ★…), pero en cada
     intercambio la IA elige por los DOS (bAuto, nivel normal), así que nadie tiene que pulsar nada: el combate se ve de principio a fin,
     como un capítulo. Devuelve el guion completo (sin los 'need'). Con la misma semilla sale siempre igual: online lo calcula el servidor. */
  function autoBattle(g, lvl = 2) {
    const B = battle(g), ev = B.ev.filter(e => e.t !== 'need');
    if (ev[0]) delete ev[0].tac;
    for (let i = 0; B.need && i < 5000; i++) ev.push(...bStep(B, [bAuto(B, 0, lvl), bAuto(B, 1, lvl)]).filter(e => e.t !== 'need'));
    return { ev, winner: B.w == null ? -1 : B.w };
  }
  // Cuánto tarda (más o menos) en animarse una lista de eventos: el servidor lo usa de margen si un cliente no avisa de que ha terminado
  const hitMs = h => h.k === 'clash' ? 4200 : h.ul ? 5600 : h.k === 'sp' || h.k === 'spc' ? (h.u ? 3200 : 2600) : h.k === 'tr' ? 1600 : h.cb ? 2000 : 1000;
  const bMs = ev => (ev || []).reduce((s, e) => s + (e.t === 'send' ? 2600 : e.t === 'down' ? 1800 : e.t === 'stands' || e.t === 'dko' ? 1600 : e.t === 'end' ? 2500
    : e.t === 'duel' ? 3800 + e.hits.reduce((x, h) => x + hitMs(h), 0) : e.t === 'hits' ? 1500 + e.hits.reduce((x, h) => x + hitMs(h), 0) : 0), 0);

  /* ---------- NOCHE DE COMBATES (UFC): un combate por categoría, gana quien tenga más victorias ---------- */
  const POOLF = { S: ['koPunch', 'koPunch', 'koKick', 'koKnee', 'tkoStrikes'], G: ['subRNC', 'subArm', 'subTri', 'subGuil', 'subKimura'], W: ['tkoGnp', 'tkoGnp', 'tkoStrikes', 'subRNC', 'subArm'], B: ['koPunch', 'koKick', 'tkoGnp', 'subRNC', 'subGuil', 'subArm', 'tkoStrikes'] };
  const FINP = { S: .62, G: .58, W: .45, B: .55 }; // probabilidad de finalizar según el estilo del ganador
  // P(gana A) = 1/(1+10^((rB-rA)/UFC_D)). Antes UFC_D = 250 era demasiado plano: Jon Jones (980) solo ganaba a Chuck Liddell (860) el 75 % de las veces.
  // Con 125: +50 → 72 %, +100 → 86 %, +120 (Jones-Liddell) → 90 %, +200 → 97,5 %.
  const UFC_D = 125;
  function decide(rng, A, B) { // A = jugador 0, B = jugador 1
    const pA = 1 / (1 + Math.pow(10, (B.pw - A.pw) / UFC_D)), aw = rng() < pA, W = aw ? A : B, L = aw ? B : A, gap = Math.abs(A.pw - B.pw), fav = W.pw > L.pw;
    if (rng() < Math.min(.97, FINP[W.sty] + (fav ? gap / 250 : 0))) {
      const big = fav && gap >= 110, rd = big ? 1 : rndi(rng, 1, 3);
      return { aw, fin: 1, big, rd, key: pick(rng, POOLF[W.sty]), time: big ? '0:' + pad2(rndi(rng, 5, 59)) : rndi(rng, 0, 4) + ':' + pad2(rndi(rng, 0, 59)) };
    }
    const sp = rng() < .12 + .3 * (1 - Math.abs(2 * pA - 1));
    return { aw, fin: 0, rd: 3, key: sp ? 'decS' : 'decU', sc: sp ? pick(rng, ['29-28, 28-29, 29-28', '29-28, 29-28, 28-29']) : pick(rng, ['30-27, 30-27, 30-27', '30-27, 29-28, 30-27', '29-28, 29-28, 29-28', '30-27, 30-27, 29-28']) };
  }

  // Devuelve todos los combates ya resueltos, con la coreografía golpe a golpe (vida de cada luchador tras cada golpe).
  function resolveUfc(g) {
    const rng = g.rng, bouts = [], sc = [0, 0], fn = [0, 0];
    const bs = g.divs.map(d => [g.P[0].c.find(c => c.cls === d.k), g.P[1].c.find(c => c.cls === d.k)]).filter(b => b[0] && b[1]);
    bs.forEach(([A, B], k) => {
      const o = decide(rng, A, B), wp = o.aw ? 0 : 1, lp = 1 - wp;
      const lt = o.fin ? 0 : .25 + rng() * .2, wt = o.fin ? .45 + rng() * .4 : .55 + rng() * .3, per = o.big ? 1 : 3, H = o.rd * per;
      let e = 0; const hp = [1, 1], rounds = [];
      for (let r = 1; r <= o.rd; r++) {
        const ex = [];
        for (let j = 0; j < per; j++) {
          e++; const beats = [];
          hp[lp] = 1 - (1 - lt) * e / H; beats.push({ a: wp, hp: [...hp] });                       // el ganador conecta
          if (per > 1 && j === 1) { hp[wp] = 1 - (1 - wt) * e / H; beats.push({ a: lp, hp: [...hp] }); } // el perdedor contraataca
          ex.push(beats);
        }
        rounds.push({ r, time: o.fin && r === o.rd ? o.time : '5:00', ex });
      }
      hp[wp] = wt; sc[wp]++; if (o.fin) fn[wp]++;
      bouts.push({ k, cls: A.cls, a: A.n, b: B.n, w: wp, fin: o.fin, big: !!o.big, rd: o.rd, key: o.key, time: o.time, sc: o.sc, rounds, hpEnd: [...hp] });
    });
    const w = sc[0] !== sc[1] ? +(sc[1] > sc[0]) : fn[0] !== fn[1] ? +(fn[1] > fn[0]) : -1, tb = sc[0] === sc[1] && w >= 0;
    return { bouts, result: { w, tb, sc, fn } };
  }


  /* ---------- FÚTBOL v2: partido simulado minuto a minuto con las estadísticas de la carta (EA SPORTS FC 27) ----------
     Cada futbolista lleva las 6 de su carta (c.fs): RIT TIR PAS REG DEF FÍS (portero: EST PAR SAQ REF VEL COL).
     · Quién tiene el balón: el centro del campo (pase, regate y físico de los medios contra la presión del rival).
     · Cada ataque acaba en un tipo de ocasión según quien la lleva, y antes hay un duelo contra un defensor concreto:
         run   pase al hueco + carrera (PAS del que la da y RIT del que corre contra RIT/DEF del central) → mano a mano
         drib  regate (REG contra DEF/FÍS)                                                                   → remate en el área
         cross centro de un extremo (PAS) y remate de cabeza (FÍS contra FÍS/DEF)                            → cabezazo
         box   paredes en la frontal (PAS y REG contra la defensa)                                          → remate en el área
         long  disparo lejano de un medio                                                                    → tiro lejano
       Si pierde el duelo, el defensor se queda el balón (out 'lost').
     · El remate es gol sobre todo por el TIRO de quien remata, y algo por el portero (estirada, reflejos, colocación, paradas):
         P(gol) = base(ocasión) · 10^((TIR − 80) / 30) · 10^((84 − portero) / 45)
       Un 91 de tiro (Mbappé) mete más de la mitad de lo que remata, un 75 uno de cada 5 y un defensa casi nunca.
     Calibrado con miles de partidos simulados entre onces al azar (victoria en 90' / contando penaltis):
       iguales ≈ 2,7 goles y 25 % de empates · +2 de media ≈ 52 % / 66 % · +4 ≈ 64 % / 75 % · +6 ≈ 77 % / 87 % · +10 ≈ 92 % / 94 %.
     Formación: la de cada uno (44 de FC 27) decide quién ocupa cada hueco y suma o resta un poco en cada línea (FB). Simulado con plantillas
       al azar del mismo nivel: todas ganan entre el 47 y el 53 % de los partidos y salen ≈ 2,5 goles por partido.
     Si hay empate se decide en una tanda de penaltis. */
  const FT = { ATT: .15, CARD: .03, PEN: .025, SH: 30, GKK: 45, POSS: 40, DU: 75, B: { run: .34, drib: .23, cross: .19, box: .21, long: .075 } };
  // estadísticas de la carta (los huecos vacíos son un jugador muy flojo)
  function fst(c) {
    const v = c && Array.isArray(c.fs) && c.fs.length === 6 && !c.fs.some(x => !(x >= 0)) ? c.fs : null, o = (c && c.ovr) || 45;
    if (c && c.cls === 'GK') { const [div, han, kic, ref, spd, pos] = v || [o, o, o, o, 40, o]; return { div, han, kic, ref, spd, pos, gk: .3 * div + .3 * ref + .2 * pos + .2 * han }; }
    const [pac, sho, pas, dri, def, phy] = v || [o - 5, o - 15, o - 10, o - 10, o - 10, o - 5];
    return { pac, sho, pas, dri, def, phy };
  }
  // Afinidad carta → hueco: cada hueco de la formación prefiere unos roles de la carta (DFC LI LD · MCD MC MCO · EI ED DC)
  const AFF = { GK: { POR: 3 }, CB: { DFC: 3, LI: 1.2, LD: 1.2 }, LB: { LI: 3, LD: 1.6, DFC: 1 }, RB: { LD: 3, LI: 1.6, DFC: 1 }, LWB: { LI: 3, LD: 1.6, DFC: .7 }, RWB: { LD: 3, LI: 1.6, DFC: .7 },
    CDM: { MCD: 3, MC: 2, MCO: .7 }, CM: { MC: 3, MCD: 2, MCO: 2 }, CAM: { MCO: 3, MC: 2, MCD: .6 }, LM: { MCO: 2.4, MC: 2.2, MCD: 1 }, RM: { MCO: 2.4, MC: 2.2, MCD: 1 },
    LW: { EI: 3, ED: 2, DC: 1.4 }, RW: { ED: 3, EI: 2, DC: 1.4 }, ST: { DC: 3, EI: 1.4, ED: 1.4 } };
  // Coloca las cartas fichadas en los huecos de la formación (cada una donde mejor encaja). Devuelve 11 × { s: hueco, c: carta | null }
  function futLine(cards, k) {
    const out = form(k).slots.map(s => ({ s, c: null }));
    for (const cls of ['GK', 'DEF', 'MID', 'FWD']) {
      const sl = out.filter(o => o.s.cls === cls), cs = (cards || []).filter(c => c && c.cls === cls).slice(0, sl.length), pr = [];
      sl.forEach((o, i) => cs.forEach((c, j) => pr.push({ i, j, w: ((AFF[o.s.pos] || {})[c.role] || 0) * 100 + (c.ovr || 0) * .01 - i * 1e-4 - j * 1e-5 })));
      pr.sort((a, b) => b.w - a.w); const ui = new Set(), uj = new Set();
      for (const q of pr) if (!ui.has(q.i) && !uj.has(q.j)) { ui.add(q.i); uj.add(q.j); sl[q.i].c = cs[q.j]; }
    }
    return out;
  }
  // 11 huecos en el orden de la formación: 0 portero · defensas · medios · delanteros (los vacíos son un jugador muy flojo)
  function futXI(cards, k) { return futLine(cards, k).map(o => o.c || { n: '', ovr: 45, cls: o.s.cls, role: '', ghost: 1 }); }
  function wpick(rng, ids, w) { const t = ids.reduce((s, i) => s + w(i), 0); let r = rng() * t; for (const i of ids) { r -= w(i); if (r <= 0) return i; } return ids[ids.length - 1]; }
  // quién encara y quién remata, según el hueco que ocupa
  const SLOTW = { ST: 3.2, LW: 2.3, RW: 2.3, CAM: 1.5, LM: 1.1, RM: 1.1, CM: .8, CDM: .35, LWB: .3, RWB: .3, LB: .2, RB: .2, CB: .08, GK: 0 };
  const fduel = (a, d, b = .55) => clamp(b + (a - d) / FT.DU, .18, .9);
  // Medias de cada línea. Lo que da la formación: más defensas defienden mejor (y ganan algún duelo más), más medios dominan el balón y más delanteros atacan mejor.
  // Y cuantos más jugadores quedan por detrás de los delanteros (defensas + medios), más le cuesta al rival: gana menos duelos y remata peor.
  const FB = { D: 2.4, M: 1.2, A: 2.4, DU: .015, BK: .012, SQ: .028 };
  function futTeam(x, sl) {
    const s = x.map(fst), by = k => sl.map((o, i) => o.cls === k ? i : -1).filter(i => i >= 0), DF = by('DEF'), MD = by('MID'), FW = by('FWD');
    const mean = (ids, f) => ids.reduce((a, i) => a + f(s[i]), 0) / ids.length;
    const C0 = MD.slice().sort((a, b) => Math.abs(sl[a].v) + sl[a].u - Math.abs(sl[b].v) - sl[b].u)[0]; // el medio centro más retrasado: el que recibe la salida
    return { s, sl, G: s[0].gk, DF, MD, FW, C0, CB: DF.filter(i => sl[i].pos === 'CB'),
      D: mean(DF, q => .6 * q.def + .25 * q.phy + .15 * q.pac) + (DF.length - 4) * FB.D,
      Mc: mean(MD, q => .45 * q.pas + .35 * q.dri + .2 * q.phy) + (MD.length - 3) * FB.M, // control del balón
      Mp: mean(MD, q => .55 * q.def + .3 * q.phy + .15 * q.pac) + (MD.length - 3) * FB.M, // presión
      A: mean(FW, q => .3 * q.pac + .3 * q.dri + .2 * q.sho + .2 * q.pas) + (FW.length - 3) * FB.A,
      dB: (DF.length - 4) * FB.DU + (DF.length + MD.length - 8) * FB.BK, // lo que pierde el rival en cada duelo
      qm: 1 - (DF.length + MD.length - 8) * FB.SQ };                      // y en cada remate
  }
  // P(gol) de un remate: el tiro de quien remata manda; el portero resta
  const shotQ = (k, sho, G, rng) => clamp(FT.B[k] * Math.pow(10, (sho - 80) / FT.SH) * Math.pow(10, (84 - G) / FT.GKK) * (.75 + .5 * rng()), .01, .86);
  function resolveFutbol(g) {
    const rng = g.rng, FK = [0, 1].map(p => form(g.form && g.form[p]).k), X = g.P.map((p, i) => futXI(p.c, FK[i])), T = X.map((x, p) => futTeam(x, form(FK[p]).slots));
    const ctl = p => .6 * T[p].Mc + .25 * (T[p].Mc - T[1 - p].Mp) + .15 * (T[p].A - T[1 - p].D);
    const sh0 = clamp(1 / (1 + Math.pow(10, -(ctl(0) - ctl(1)) / FT.POSS)), .28, .72);
    const sc = [0, 0], st = { sh: [0, 0], sot: [0, 0], xg: [0, 0], yc: [0, 0], att: [0, 0] }, R = X.map(x => x.map(c => c.ghost ? 0 : 6.4 + ((c.ovr || 45) - 80) / 40)), yc = [new Set(), new Set()];
    const ov = v => Math.round(v), avg = (p, ids) => ov(ids.reduce((a, i) => a + (X[p][i].ovr || 45), 0) / ids.length);
    const ev = [{ t: 'lineups', L: X.map(x => x.map(c => c.n)), F: FK,
      T: T.map((t, p) => ({ G: ov(X[p][0].ovr || 45), D: avg(p, t.DF), M: avg(p, t.MD), A: avg(p, t.FW) })) }, { t: 'ko', h: 1 }];
    const ids = [...Array(11).keys()];
    const S = (p, i) => T[p].s[i], SL = (p, i) => T[p].sl[i], ghost = (p, i) => !!X[p][i].ghost;
    const roleW = (p, i) => ghost(p, i) ? .05 : SLOTW[SL(p, i).pos] != null ? SLOTW[SL(p, i).pos] : .5;
    // defensor que sale a por él: el de su misma banda (v del atacante = −v del defensor, porque se miran de frente)
    const dvOf = (o, va) => wpick(rng, T[o].DF, i => .08 + Math.exp(-Math.pow(SL(o, i).v + va, 2) / .12));
    const shoot = (m, p, o, k, s, as, extra) => { // remate: gol, parada, palo, rechace o fuera
      const sv = S(p, s), sho = k === 'cross' ? .55 * sv.sho + .45 * sv.phy : sv.sho, G = T[o].G, q = shotQ(k, sho, G, rng) * T[o].qm;
      const r = rng(); let out;
      if (r < q) out = rng() < .05 ? 'var' : 'goal';
      else { const u = rng(), sv0 = clamp(.4 + (G - 84) / 100, .26, .58), bl = k === 'run' ? 0 : k === 'long' ? .24 : .14; out = u < sv0 ? 'save' : u < sv0 + .06 ? 'post' : u < sv0 + .06 + bl ? 'block' : 'wide'; }
      st.sh[p]++; st.xg[p] += q; if (out === 'goal' || out === 'save' || out === 'var') st.sot[p]++;
      if (out === 'goal') { sc[p]++; R[p][s] += 1.1; R[o][0] -= .25; for (const i of T[o].DF) R[o][i] -= .1; if (as >= 0) R[p][as] += .6; else if (as < 0) as = -1; }
      else if (out === 'save') R[o][0] += .25 + q;
      const bl = out === 'block' ? wpick(rng, T[o].DF.concat(T[o].C0), i => S(o, i).def) : -1; if (bl >= 0) R[o][bl] += .2;
      ev.push(Object.assign({ t: 'att', m, p, k, sh: s, as: out === 'goal' || out === 'var' ? as : -1, out, xg: +q.toFixed(2), sc: [...sc], d: rndi(rng, 0, 2), bl }, extra));
    };
    const lost = (m, p, o, k, ch, c, dv, z) => { // el defensor gana el duelo y se queda el balón
      R[o][dv] += .25; R[p][c] -= .05;
      ev.push({ t: 'att', m, p, k, ch, c, dv, sh: -1, as: -1, out: 'lost', z, sc: [...sc], d: rndi(rng, 0, 2) });
    };
    const attack = (m, p) => {
      const o = 1 - p, x = X[p], DF = T[p].DF, MD = T[p].MD, dB = T[o].dB;
      st.att[p]++;
      if (rng() < FT.PEN) { // penalti: lo tira el que mejor tira de los de arriba
        const s = wpick(rng, MD.concat(T[p].FW), i => Math.pow(S(p, i).sho / 80, 8) * (x[i].ghost ? .01 : 1)), dv = wpick(rng, T[o].DF.concat(T[o].C0), i => 1), G = T[o].G;
        const q = clamp(.72 + (S(p, s).sho - G) / 120, .5, .93), goal = rng() < q, out = goal ? 'goal' : rng() < .65 ? 'save' : 'wide';
        st.sh[p]++; st.xg[p] += .76; if (out !== 'wide') st.sot[p]++;
        if (goal) { sc[p]++; R[p][s] += 1; R[o][0] -= .3; } else if (out === 'save') R[o][0] += .9;
        R[o][dv] -= .2;
        ev.push({ t: 'att', m, p, pen: 1, k: 'pen', ch: [], sh: s, dv, out, xg: .76, sc: [...sc], d: rndi(rng, 0, 2) });
        return;
      }
      // salida del balón: portero o defensa y uno o dos medios
      const ch = [rng() < .15 ? 0 : DF[rndi(rng, 0, DF.length - 1)]];
      const nm = rng() < .5 ? 1 : 2; for (let i = 0; i < nm; i++) { let j = rndi(rng, 0, MD.length - 1); if (MD[j] === ch[ch.length - 1]) j = (j + 1) % MD.length; ch.push(MD[j]); }
      // pérdida en el centro del campo (la presión del rival contra el control propio)
      if (rng() < clamp(.11 + (T[o].Mp - T[p].Mc) / 110, .05, .22)) {
        const c = ch[ch.length - 1], dv = wpick(rng, T[o].MD, i => Math.pow(S(o, i).def / 70, 3));
        return lost(m, p, o, 'mid', ch, c, dv, 'mid');
      }
      // ¿quién encara? y ¿qué ocasión busca?
      const c = wpick(rng, ids.slice(1), i => roleW(p, i) * Math.pow(Math.max(30, (S(p, i).dri + S(p, i).pac) / 2) / 80, 4) * (i === ch[ch.length - 1] ? .5 : 1));
      if (ch[ch.length - 1] === c) ch.pop();
      const cs = SL(p, c), cv = S(p, c), pz = ch.length ? ch[ch.length - 1] : T[p].C0, pv = S(p, pz);
      const wing = ['LW', 'RW', 'LM', 'RM', 'LWB', 'RWB'].includes(cs.pos) || x[c].role === 'EI' || x[c].role === 'ED';
      const fw = cs.cls === 'FWD', w = {
        run: fw ? Math.pow(cv.pac / 80, 6) * (cs.pos === 'ST' ? 1.2 : .9) : .05,
        drib: Math.pow(cv.dri / 80, 6) * (fw || cs.pos === 'CAM' ? 1 : .35),
        cross: wing ? .9 * Math.pow(cv.pas / 80, 4) : .08,
        box: .8,
        long: cs.cls === 'MID' ? 1.1 * Math.pow(cv.sho / 80, 4) : .12 };
      const k = wpick(rng, Object.keys(w), q => w[q]);
      if (k === 'run') {
        const dv = dvOf(o, cs.v), dd = S(o, dv), ok = rng() < fduel(.4 * pv.pas + .6 * cv.pac, .55 * dd.pac + .45 * dd.def) - dB;
        if (!ok) return lost(m, p, o, k, ch, c, dv, 'att');
        return shoot(m, p, o, 'run', c, pz, { ch, c, dv });
      }
      if (k === 'drib') {
        const dv = dvOf(o, cs.v), dd = S(o, dv), ok = rng() < fduel(cv.dri, .7 * dd.def + .3 * dd.phy) - dB;
        if (!ok) return lost(m, p, o, k, ch, c, dv, 'att');
        return shoot(m, p, o, 'drib', c, pz, { ch, c, dv });
      }
      if (k === 'cross') { // el extremo centra; remata el que mejor cabecea de los de arriba
        const HW = { ST: 3, LW: 1.2, RW: 1.2, CAM: .7, CM: .45, LM: .45, RM: .45, CB: .45 }, hc = ids.slice(1).filter(i => i !== c && HW[SL(p, i).pos]);
        const s = wpick(rng, hc.length ? hc : ids.slice(1).filter(i => i !== c), i => (HW[SL(p, i).pos] || .3) * Math.pow(S(p, i).phy / 75, 4) * (x[i].ghost ? .01 : 1));
        const cb = T[o].CB.length ? T[o].CB : T[o].DF, dv = cb[rndi(rng, 0, cb.length - 1)], dd = S(o, dv), sv = S(p, s), gk = T[o].s[0];
        if (rng() < clamp(.08 + (gk.pos - 80) / 200, .03, .16)) return lost(m, p, o, k, ch.concat(c), s, 0, 'box'); // el portero sale y la atrapa
        const ok = rng() < fduel(.5 * cv.pas + .5 * sv.phy, .5 * dd.phy + .5 * dd.def, .5) - dB;
        if (!ok) return lost(m, p, o, k, ch.concat(c), s, dv, 'box');
        return shoot(m, p, o, 'cross', s, c, { ch: ch.concat(c), c, dv });
      }
      if (k === 'long') return shoot(m, p, o, 'long', c, pz, { ch, c, dv: -1 });
      // box: paredes en la frontal y remata uno de los de arriba
      const s = wpick(rng, ids.slice(1).filter(i => i !== c), i => roleW(p, i) * Math.pow(Math.max(30, S(p, i).sho) / 80, 5));
      const dv = dvOf(o, 0), ok = rng() < fduel(.5 * cv.pas + .5 * S(p, s).dri, T[o].D) - dB;
      if (!ok) return lost(m, p, o, k, ch.concat(c), s, dv, 'att');
      return shoot(m, p, o, 'box', s, c, { ch: ch.concat(c), c, dv });
    };
    const card = (m) => {
      const p = rng() < .5 ? 0 : 1, i = wpick(rng, ids.slice(1), i => SL(p, i).cls === 'DEF' ? 1.6 : SL(p, i).cls === 'MID' ? 1.2 : .5);
      if (X[p][i].ghost || yc[p].has(i)) return;
      yc[p].add(i); st.yc[p]++; R[p][i] -= .3;
      ev.push({ t: 'yc', m, p, i });
    };
    const half = (from, to, extra) => {
      for (let m = from; m <= to + extra; m++) {
        if (rng() < FT.ATT) attack(m > to ? to + '+' + (m - to) : m, rng() < sh0 ? 0 : 1);
        if (rng() < FT.CARD) card(m > to ? to + '+' + (m - to) : m);
      }
    };
    half(1, 45, rndi(rng, 1, 3)); ev.push({ t: 'ht', sc: [...sc] }, { t: 'ko', h: 2 });
    half(46, 90, rndi(rng, 2, 6)); ev.push({ t: 'ft', sc: [...sc] });
    let pens = null, w = sc[0] > sc[1] ? 0 : sc[1] > sc[0] ? 1 : -1;
    if (w < 0) { // tanda de penaltis: tiran primero los que mejor tiran
      const order = (x, p) => ids.filter(i => i && !x[i].ghost).sort((a, b) => S(p, b).sho - S(p, a).sho).concat(0);
      const O = X.map((x, p) => { const o = order(x, p); return o.length ? o : [9]; }), ps = [0, 0], seq = [];
      for (let k = 0; k < 30; k++) {
        const p = k % 2, o = 1 - p, s = O[p][Math.floor(k / 2) % O[p].length], G = T[o].G;
        const sho = s === 0 ? 45 : S(p, s).sho, goal = rng() < clamp(.72 + (sho - G) / 120, .5, .93); if (goal) ps[p]++;
        seq.push({ p, s, goal, out: goal ? 'goal' : rng() < .65 ? 'save' : 'wide', d: rndi(rng, 0, 2), gd: rndi(rng, 0, 2), ps: [...ps] });
        if (k < 10) { const rem0 = 5 - Math.ceil((k + 1) / 2), rem1 = 5 - Math.floor((k + 1) / 2); if (ps[0] > ps[1] + rem1 || ps[1] > ps[0] + rem0) break; }
        else if (p === 1 && ps[0] !== ps[1]) break;
      }
      pens = ps; w = ps[0] > ps[1] ? 0 : ps[1] > ps[0] ? 1 : +(rng() < .5); R[w][0] += .4;
      ev.push({ t: 'pens', seq });
    }
    R[w].forEach((v, i) => { R[w][i] = v + .3; });
    let best = { p: 0, i: 0, r: -1 }; R.forEach((rr, p) => rr.forEach((r, i) => { if (!X[p][i].ghost && r > best.r) best = { p, i, r }; }));
    const poss = Math.round(clamp(sh0 * 100 + (rng() - .5) * 8, 28, 72));
    ev.push({ t: 'end', w, sc: [...sc], pens, st: { poss: [poss, 100 - poss], sh: st.sh, sot: st.sot, xg: st.xg.map(v => +v.toFixed(2)), yc: st.yc },
      motm: { p: best.p, i: best.i, n: X[best.p][best.i].n, r: +clamp(best.r, 5, 10).toFixed(1) } });
    return { ev, winner: w };
  }
  // Para el servidor: resuelve el final de cualquier categoría y devuelve lo que hay que mandar a los jugadores como 'fight'.
  function resolve(g) {
    if (g.cat === 'ufc') return { kind: 'ufc', script: resolveUfc(g) };
    if (g.cat === 'futbol') return { kind: 'futbol', script: resolveFutbol(g) };
    return { kind: 'anime', script: resolveAnime(g) };
  }

  return { VERSION, CFG, MAXC, SECS, AN, TR, TROUPE, ROTO_PW, vpw, order, SP_BANDS, bandOf, hintOf, FT, FUT_DIVS, FORMS, FORM0, form, formNeeds, isForm, setForm, futLine, futXI, fst, shotQ, resolveFutbol, resolve, create, need, can, out, gives, next, tick, place, skip, close, duel, stats, hpMax, decide, resolveAnime, resolveUfc, mulberry32, XA, mkDuel, battle, bStep, bAuto, autoBattle, bMs };
});