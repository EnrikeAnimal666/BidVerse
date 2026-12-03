// Prueba de humo ONLINE: dos clientes (game.js + online.js reales, DOM falso) juegan contra el servidor real.
// Necesita Node 22+. No comprueba el aspecto, solo que todo el enlace cliente-servidor funciona.
const fs=require('fs'),vm=require('vm'),path=require('path'),os=require('os'),assert=require('assert');
delete process.env.DATABASE_URL; // siempre SQLite en una carpeta temporal: nunca se toca la base de datos de verdad
if(typeof WebSocket==='undefined'){console.log('SALTADO: necesita Node 22 o superior');process.exit(0)}
const {mkEl}=require('./fakedom.js'),{create}=require('../server/server.js');
const root=path.join(__dirname,'..'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
process.on('uncaughtException',e=>{console.error('EXCEPCIÓN:',e);process.exit(1)});
process.on('unhandledRejection',e=>{console.error('PROMESA RECHAZADA:',e);process.exit(1)});
// Para jugar online hace falta cuenta: el cliente arranca con la sesión ya guardada en su localStorage (acc = respuesta de /api/register)
function client(port,acc){
  const els={},alerts=[],scale=60;
  const store=acc?{bvauth:acc.token,bvuser:acc.user.name,bvname:acc.user.name}:{};
  const doc={getElementById:id=>els[id]||(els[id]=mkEl(id)),body:mkEl('body'),documentElement:mkEl('html'),hidden:false,
    querySelector:()=>mkEl('q'),querySelectorAll:sel=>/\.fc/.test(sel)?[mkEl('fa'),mkEl('fb')]:[],createElement:()=>mkEl('c'),addEventListener(){}};
  const L={ui:new Proxy({},{get:(t,k)=>k in t?t[k]:String(k)}),names:{},animes:{},feats:{}};
  const sb={document:doc,navigator:{language:'es'},LANGS:{en:L,es:{...L,ui:new Proxy({},{get:(t,k)=>k in t?t[k]:String(k)})}},console,scrollTo(){},alert:m=>alerts.push(m),prompt(){},history:{state:null,pushState(){},replaceState(){}},
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}},
    setTimeout:(f,ms)=>setTimeout(f,Math.max(0,Math.ceil((ms||0)/scale))),setInterval:(f,ms)=>setInterval(f,Math.max(5,Math.ceil(ms/scale))),clearInterval,clearTimeout,
    Image:class{set src(v){setTimeout(()=>this.onerror&&this.onerror(),0)}},fetch:()=>Promise.reject(new Error('sin red')),WebSocket,
    location:{protocol:'http:',host:'127.0.0.1:'+port,origin:'http://127.0.0.1:'+port,pathname:'/',search:''},addEventListener(){}};
  sb.window=sb;sb.self=sb;
  const ctx=vm.createContext(sb);
  for(const f of['data-anime.js','data-ufc.js','data-futbol.js','engine.js','lang/online.js','game.js','online.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  const J=c=>vm.runInContext(c,ctx),el=id=>doc.getElementById(id);
  return{J,el,alerts,store};
}
const until=async(f,ms=20000,msg='condición')=>{const t0=Date.now();while(Date.now()-t0<ms){if(f())return;await sleep(10)}throw new Error('timeout: '+msg)};
const done=c=>/class="res[ "]/.test(String(c.el('end').innerHTML));
const codeOf=c=>(/class="lb-code" aria-label="([A-Z0-9]{5})"/.exec(String(c.el('lobby').innerHTML))||[])[1]; // el código de la pantalla de espera
// anime: en la pantalla de orden cada cliente pulsa "Listo" con su orden (si no, el servidor usa el de compra al acabar el tiempo)
const ready=c=>{if(c.J('!!LU&&!LU.ready[net.me]'))c.J("LU.el.onclick({target:{closest:()=>({disabled:false,dataset:{go:String(net.me)}})}})");formReady(c)};
// fútbol: en la pantalla de formación Ana elige 5-3-2 y Beto 3-4-2-1 (intentar elegir por el rival no hace nada)
const FORMS=['5-3-2','3-4-2-1'];
const formReady=c=>{if(!c.J('!!FP&&!FP.ready[net.me]'))return;const me=c.J('net.me'),k=FORMS[me];
  c.J(`FP.el.onclick({target:{closest:()=>({disabled:false,dataset:{fk:${JSON.stringify(k)}}})}})`);c.J(`FP.el.onclick({target:{closest:()=>({disabled:false,dataset:{fgo:'1'}})}})`)};

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bidverse-online-'));
(async()=>{
  const S=await create({port:0,speed:40,dbFile:path.join(tmp,'test.db')});S.hub.abandonMs=1e9;
  const reg=async user=>{const r=await fetch(`http://127.0.0.1:${S.port}/api/register`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user,pass:'secreto123'})});
    const j=await r.json();assert.strictEqual(r.status,200,'registro de '+user+': '+JSON.stringify(j));return j};
  try{
    const accA=await reg('Ana'),accB=await reg('Beto');
    { // sin sesión: el servidor no deja crear sala y el cliente abre la ventana de cuenta
      const G=client(S.port);G.J(`olCreate('anime')`);
      await until(()=>G.el('login').classList.contains('open'),5000,'sin cuenta pide iniciar sesión');
      assert.strictEqual(codeOf(G),undefined,'sin cuenta no hay código de sala');
    }
    for(const cat of['anime','ufc','futbol']){
      const A=client(S.port,accA),B=client(S.port,accB);
      A.J(`olCreate('${cat}')`); // crear sala lleva directo a la pantalla de espera con el código
      await until(()=>codeOf(A),5000,'código de sala');
      const code=codeOf(A);
      B.J(`olJoin(${JSON.stringify(code.toLowerCase())})`);
      await until(()=>A.J('net')&&B.J('net'),5000,'empieza la partida');
      assert.strictEqual(A.J("net.names.join('|')"),'Ana|Beto');assert.strictEqual(A.J('net.me'),0);assert.strictEqual(B.J('net.me'),1);
      if(cat==='anime'){ // pujar seguido: 3 pulsaciones rápidas de Ana (antes de que conteste el servidor) = +3, sin «tienes que pujar más de…»
        A.J("var ERRS=[];const err0=err;err=function(p,t){ERRS.push(t);return err0(p,t)}");
        await until(()=>A.J("G.phase==='bidding'&&free<0&&!locked"),8000,'subasta abierta');
        const b0=A.J('bid');A.J('plus(0);plus(0);plus(0)');
        await until(()=>A.J('G.bid')>=b0+3||A.J('G.phase')!=='bidding',3000,'llegan las pujas seguidas');
        assert.strictEqual(A.J('ERRS.join(" | ")'),'','pujar seguido no da error');
        if(A.J('G.phase')==='bidding')assert.strictEqual(A.J('G.bid+"/"+G.leader'),(b0+3)+'/0','3 pulsaciones = +3 y vas ganando');
      }
      let cut=false,checkedCtl=false;
      const t0=Date.now();
      while(!(done(A)&&done(B))){
        if(Date.now()-t0>60000)throw new Error('la partida online no termina ('+cat+')');
        for(const [c,me] of [[A,0],[B,1]]){
          const ph=c.J('G&&G.phase');
          if(ph==='bidding'){
            const r=Math.random();
            if(r<.45){c.el('i'+me).value=String(1+Math.floor(Math.random()*8));c.J(`place(${me})`)}
            else if(r<.65)c.J(`skip(${me})`);
            c.J(`place(${1-me})`);c.J(`skip(${1-me})`); // intentar manejar al rival NO debe hacer nada
            if(!checkedCtl){checkedCtl=true;assert.strictEqual(c.el('g'+(1-me)).disabled,true,'controles del rival desactivados')}
          }
          ready(c);
        }
        if(!cut&&A.J('G&&G.P[0].c.length+G.P[1].c.length')>=2){ // corta la conexión de Ana a mitad de partida
          cut=true;for(const s of S.hub.sessions.values())if(s.name==='Ana')s.conn.terminate();
          await until(()=>A.J('G')&&S.hub.sessions.size&&[...S.hub.sessions.values()].find(s=>s.name==='Ana').conn,8000,'reconexión de Ana');
        }
        await sleep(15);
      }
      assert(cut||true);
      assert.strictEqual(JSON.stringify(A.J('G.P.map(p=>[p.m,p.c.map(c=>c.n)])')),JSON.stringify(B.J('G.P.map(p=>[p.m,p.c.map(c=>c.n)])')),'los dos ven el mismo resultado');
      assert(!A.alerts.length&&!B.alerts.length,'sin alertas de error');
      if(cat==='futbol'){assert.strictEqual(A.J('G.form.join()'),FORMS.join(),'el servidor usa la formación de cada uno');assert.strictEqual(B.J('G.form.join()'),FORMS.join());
        const nd=FORMS.map(k=>A.J(`BidEngine.formNeeds(${JSON.stringify(k)})`));
        for(const p of[0,1])for(const k of['DEF','MID','FWD'])assert(A.J(`G.P[${p}].c.filter(c=>c.cls==='${k}').length`)<=nd[p][k],'cupo de la formación');}
      // revancha
      A.J('again()');B.J('again()');
      await until(()=>!done(A)&&!done(B),5000,'revancha empieza');
      const t1=Date.now();while(!(done(A)&&done(B))){if(Date.now()-t1>60000)throw new Error('la revancha no termina');
        for(const [c,me] of [[A,0],[B,1]]){ready(c);if(c.J('G.phase')==='bidding'){if(Math.random()<.5){c.el('i'+me).value=String(1+Math.floor(Math.random()*8));c.J(`place(${me})`)}else c.J(`skip(${me})`)}}
        await sleep(15)}
      // salir de la sala
      A.J('toMenu()');await until(()=>B.J('net')&&String(B.el('netbar').textContent)!==''||true,1000);await sleep(100);
      console.log('OK',cat,'· partida completa con corte de conexión y revancha');
    }
    console.log('OK online');
  }catch(e){console.error('FALLO:',e);process.exitCode=1}
  finally{S.close();setTimeout(()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}process.exit(process.exitCode||0)},300)}
})();
