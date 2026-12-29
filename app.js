{
const PFX='tierwelt',VERSION='1.4';
/* ---------- Anfragen begrenzen (Rate Limiting) ----------
   Jeder externe Dienst hier UND in der CSP. iNaturalist bittet um höchstens etwa 60 Anfragen pro Minute. */
const RL={'api.inaturalist.org':{max:12,per:12000},'de.wikipedia.org':{max:3,per:3000},'query.wikidata.org':{max:3,per:5000},'api.github.com':{max:5,per:1000}};
const _fetch=window.fetch.bind(window),rlQ={};let ghLimitUntil=0;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function rlWait(h,sig){const r=RL[h],q=rlQ[h]||(rlQ[h]=[]);
  for(;;){if(sig&&sig.aborted)throw new DOMException('Abgebrochen','AbortError');const now=Date.now();while(q.length&&now-q[0]>=r.per)q.shift();if(q.length<r.max){q.push(now);return}await pause(Math.min(400,r.per-(now-q[0])+5))}}
/* Ein Abruf samt Inhalt mit Zeitlimit, damit nichts endlos lädt */
async function abruf(url,init,ms){const ab=new AbortController(),sig=init.signal,weg=()=>ab.abort();let zeit=false;const t=setTimeout(()=>{zeit=true;ab.abort()},ms);if(sig){if(sig.aborted)weg();else sig.addEventListener('abort',weg)}
  try{const r=await _fetch(url,{...init,signal:ab.signal}),tx=await r.text();return{ok:r.ok,status:r.status,headers:r.headers,json:async()=>JSON.parse(tx)}}
  catch(e){throw zeit?new Error('Zeitlimit überschritten'):e}finally{clearTimeout(t);if(sig)sig.removeEventListener('abort',weg)}}
async function hole(url,init={}){
  const h=new URL(url).hostname;if(!RL[h])throw new Error('Dienst nicht erlaubt');
  for(let a=0;;a++){
    await rlWait(h,init.signal);const r=await abruf(url,init,h==='api.github.com'?40000:20000);
    const gl=h==='api.github.com'&&(r.status===403||r.status===429)&&r.headers.get('x-ratelimit-remaining')==='0';
    if(gl){const rs=+r.headers.get('x-ratelimit-reset');ghLimitUntil=rs?rs*1000:Date.now()+60000}
    if((r.status===429||r.status===503||gl)&&a<3){let w=(+r.headers.get('retry-after')||0)*1000;if(gl)w=Math.max(w,ghLimitUntil-Date.now());if(w>20000)return r;await pause(w||800*2**a);continue}
    return r}
}
async function json(url,sig){const r=await hole(url,{signal:sig});if(!r.ok)throw Object.assign(new Error('Dienst antwortet nicht ('+r.status+')'),{status:r.status});return r.json()}

/* ---------- Helfer ---------- */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okImg=u=>typeof u==='string'&&/^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/[a-z]+\.[a-z]{3,4}$/i.test(u);
const LS={get(k,d){try{const v=localStorage.getItem(PFX+'.'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(PFX+'.'+k,JSON.stringify(v));return true}catch(e){return false}},del(k){try{localStorage.removeItem(PFX+'.'+k)}catch(e){}}};
const nf=new Intl.NumberFormat('de-DE'),zahl=n=>nf.format(n),df=new Intl.DateTimeFormat('de-DE',{dateStyle:'medium'}),ABC=new Intl.Collator('de').compare,TG={},tagText=s=>TG[s]||(TG[s]=df.format(new Date(s+'T12:00')));
const str=(v,m)=>typeof v==='string'?v.slice(0,m):'',int=(v,a,b)=>{v=Math.round(+v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):a};
const normS=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim();
const ruhig=matchMedia('(prefers-reduced-motion:reduce)');
const IC={weiter:'<path d="m9 6 6 6-6 6"/>',zurueck:'<path d="m15 6-6 6 6 6"/>',haken:'<path d="m5 12.500 4.500 4.500L19 7.500"/>',pfote:'<path d="M12 20c-3.600 0-5.500-1.600-5.500-3.600 0-2.600 2.600-5.400 5.500-5.400s5.500 2.800 5.500 5.400c0 2-1.900 3.600-5.500 3.600Z"/><path d="M4.500 9.500v1M9 4.500v1.500M15 4.500v1.500M19.500 9.500v1" stroke-width="3.400"/>',ort:'<path d="M12 21c4.500-4.600 7-8 7-11a7 7 0 1 0-14 0c0 3 2.500 6.400 7 11Z"/><circle cx="12" cy="10" r="2.500"/>',welt:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.600 2.600 3.800 5.600 3.800 9s-1.200 6.400-3.800 9c-2.600-2.600-3.800-5.600-3.800-9S9.400 5.600 12 3Z"/>',netz:'<path d="M3 9c5-4.500 13-4.500 18 0M6.500 13c3-2.700 8-2.700 11 0M12 18h.01M4 3l16 18"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const haptic=ms=>{try{navigator.vibrate&&navigator.vibrate(ms||10)}catch(e){}};
let tt;const toastAus=()=>$('#toast').classList.remove('on');
function toast(m,ms=3200){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(toastAus,ms)}
function toastAct(m,l,fn){toast(m,7000);const b=document.createElement('button');b.textContent=l;b.onclick=()=>{toastAus();fn()};$('#toast').appendChild(b)}
function holdBtn(el,label,action){let t=null;const cancel=()=>{clearTimeout(t);t=null;el.classList.remove('ing')};
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.classList.add('ing');t=setTimeout(()=>{cancel();haptic(20);action()},1000)});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,()=>{if(t){cancel();toast(label)}}));
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat){el.classList.add('ing');t=setTimeout(()=>{cancel();action()},1000)}}});el.addEventListener('keyup',()=>{if(t){cancel();toast(label)}});
  el.addEventListener('contextmenu',e=>e.preventDefault())}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.parentNode.classList.contains('bild'))e.target.parentNode.classList.add('leer')},true);
document.addEventListener('load',e=>{if(e.target.tagName==='IMG'&&e.target.parentNode.classList.contains('bild'))e.target.parentNode.classList.add('ok')},true);

/* ---------- Bewegung wie auf dem iPhone: Feder, die Schwung mitnimmt und sich jederzeit anhalten lässt ---------- */
function feder(x,v,ziel,setz,fertig,hart=260){let id=0,t0=performance.now();if(ruhig.matches){setz(ziel);fertig&&fertig();return{halt:()=>ziel}}
  const d=2*Math.sqrt(hart)*(Math.abs(v)>400?.88:1),f=t=>{let dt=Math.min(.05,Math.max(0,(t-t0)/1000));t0=t;for(;dt>0;dt-=.004){const h=Math.min(.004,dt);v+=(-hart*(x-ziel)-d*v)*h;x+=v*h}
    if(Math.abs(x-ziel)<.5&&Math.abs(v)<20){id=0;setz(ziel);fertig&&fertig();return}setz(x);id=requestAnimationFrame(f)};id=requestAnimationFrame(f);return{halt(){cancelAnimationFrame(id);return x}}}
const auslauf=v=>v/1000*.998/.002; // Weg, den der Schwung noch trägt (v in Punkten pro Sekunde)
const zaeh=(x,w)=>Math.sign(x)*w*.55*(1-1/(Math.abs(x)/w+1)); // Widerstand am Rand
/* Waagerecht ziehen: start(e) liefert {x0,setz,los} oder nichts. Senkrechtes Scrollen bleibt beim Browser (touch-action:pan-y). */
function ziehen(el,start){let g=null;
  el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||!e.isPrimary||e.target.closest('select,input,textarea,.chips'))return;const s=start(e);if(s)g={...s,id:e.pointerId,sx:e.clientX,sy:e.clientY,an:false,sp:[]}});
  el.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.sx,dy=e.clientY-g.sy;
    if(!g.an){if(Math.hypot(dx,dy)<10)return;if(Math.abs(dx)<=Math.abs(dy)){const l=g;g=null;return l.los(l.x0,0,false)}g.an=true;g.sx=e.clientX;try{el.setPointerCapture(e.pointerId)}catch(_){}}
    g.x=g.x0+e.clientX-g.sx;g.setz(g.x);g.sp.push([e.timeStamp,e.clientX]);while(g.sp.length>2&&e.timeStamp-g.sp[0][0]>90)g.sp.shift()});
  const ende=e=>{if(!g||e.pointerId!==g.id)return;const l=g;g=null;if(!l.an)return l.los(l.x0,0,false);const a=l.sp[0],b=l.sp[l.sp.length-1],v=e.type==='pointerup'&&e.timeStamp-b[0]<80&&b[0]>a[0]?(b[1]-a[1])/(b[0]-a[0])*1000:0;l.los(l.x,v,e.type==='pointerup')};
  el.addEventListener('pointerup',ende);el.addEventListener('pointercancel',ende)}

/* ---------- Tiergruppen (Nummern = Gruppen bei iNaturalist) ---------- */
const OHNE='43584,47144,118552,74113'; // Mensch, Hund, Katze, Rind
const LAND=[['saeuger','Säugetiere','40151','Mammalia'],['voegel','Vögel','3','Aves'],['reptilien','Reptilien','26036','Reptilia'],['amphibien','Amphibien','20978','Amphibia'],['fische','Fische','47178','Actinopterygii'],['haie','Haie & Rochen','47273'],['insekten','Insekten','47158','Insecta'],['spinnen','Spinnentiere','47119','Arachnida'],['krebse','Krebstiere','85493'],['weich','Schnecken & Muscheln','47115','Mollusca'],['rest','Weitere','1',null,'355675,47158,47119,85493,47115']];
const MEER=[['fische','Fische','47178'],['haie','Haie & Rochen','47273'],['saeuger','Wale & Robben','152871,372843,46306'],['voegel','Meeresvögel','67565,67564,71268,4342,71295,71367'],['reptilien','Schildkröten & Seeschlangen','372234,492346'],['weich','Schnecken, Muscheln & Kraken','47115'],['krebse','Krebstiere','85493'],['nessel','Quallen & Korallen','47534'],['stachel','Seesterne & Seeigel','47549'],['rest','Weitere','1',null,'355675,47120,47115,47534,47549']];
const GN=Object.fromEntries([...MEER,...LAND].map(g=>[g[0],g[1]]));
const gruppen=A=>/^[OM]/.test(A.id)?MEER:LAND;
function gruppeVon(t){const a=t.ancestor_ids||[];const f=LAND.find(g=>g[0]!=='rest'&&a.includes(+g[2]));return f?f[0]:a.includes(47534)?'nessel':a.includes(47549)?'stachel':'rest'}
const MONATE=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'],monat=()=>new Date().getMonth()+1;

/* ---------- Daten bereinigen: ALLES von außen läuft hier durch ---------- */
const okTag=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d/.test(s)&&!isNaN(new Date(s.slice(0,10)+'T12:00'));
function cleanS(s){const o={v:1,items:{}};if(!s||typeof s!=='object'||!s.items||typeof s.items!=='object')return o;
  for(const id of Object.keys(s.items).slice(0,20000)){if(!/^\d{1,9}$/.test(id))continue;const x=s.items[id];if(!x||typeof x!=='object')continue;
    o.items[id]={n:str(x.n,120),s:str(x.s,120),p:okImg(x.p)?x.p:'',g:GN.hasOwnProperty(x.g)?x.g:'rest',c:/^L[A-Z0-9]{3}$/.test(x.c)?x.c:'',a:/^[KLORMD][A-Z0-9]{1,14}$/.test(x.a)?x.a:'',at:okTag(x.at)?x.at.slice(0,10):''}}
  return o}
/* Antwort von iNaturalist auf das eindampfen, was die App braucht */
function cleanT(t,n){if(!t||!Number.isInteger(t.id))return null;const p=t.default_photo||{},frei=p.license_code&&okImg(p.medium_url)?p.medium_url:'';
  const name=str(t.preferred_common_name,120);return{id:t.id,s:str(t.name,120),n:name?name[0].toUpperCase()+name.slice(1):'',p:frei,k:str(p.attribution,200),g:gruppeVon(t),z:int(n,0,1e9),e:t.preferred_establishment_means==='introduced'?1:0}}
let S=cleanS(LS.get('state',{})),CFG=LS.get('cfg',{})||{},dirty=new Set([].concat(LS.get('dirty',[])).map(String)),sha=null;
let OPT={hd:1,...(LS.get('opt',{})||{})};
/* „dirty“ erst nach der Liste sichern: Ein Eintrag ohne Tier dazu gälte beim nächsten Abgleich als gelöscht.
   Ist der Speicher voll, macht die App zuerst ihren eigenen Zwischenspeicher frei. */
let unterwegs=new Set(),voll=false;const sichern=()=>LS.set('state',S)&&LS.set('dirty',[...new Set([...dirty,...unterwegs])]);
function saveLocal(){let ok=sichern();if(!ok){LS.del('zahlen');ok=sichern()}voll=!ok;
  if(voll)setTimeout(()=>toast(verbunden()?'Der Speicher dieses Browsers ist voll. Deine Liste wird nur noch bei GitHub gespeichert.':'Nicht dauerhaft gespeichert: Der Speicher dieses Browsers ist voll. Kopiere unter Optionen die Sicherung oder richte den Abgleich ein.',9000));return ok}
const change=id=>{dirty.add(String(id));saveLocal();kopf();schedulePush()};

/* ==================== Geodaten ==================== */
const GEO={k:[],l:[],o:[],r:[],m:[]},ORT={},ERDE={id:'W',n:'Erde',c:[10,30]};ORT.W=ERDE;
function dec(s,sc){const o=[];let i=0,x=0,y=0;const nx=()=>{let r=0,sh=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);return r&1?~(r>>1):r>>1};
  while(i<s.length){x+=nx();y+=nx();o.push(x/sc,y/sc)}return Float32Array.from(o)}
const RAD=Math.PI/180;
/* In kleinen Häppchen, damit die App beim Start bedienbar bleibt */
async function einlesen(liste,sc,art){const o=[];let t=performance.now();for(const f of liste){o.push(einesLesen(f,sc,art));if(performance.now()-t>8){await pause(0);t=performance.now()}}return o}
function einesLesen(f,sc,art){
  const R=[];let x0=999,y0=999,x1=-999,y1=-999,sx=0,sy=0,sz=0,m=0;
  for(const poly of f.g)poly.forEach((s,h)=>{const ll=dec(s,sc),n=ll.length/2,v=new Float32Array(n*3);let a0=999,b0=999,a1=-999,b1=-999;
    for(let i=0;i<n;i++){const lo=ll[2*i],la=ll[2*i+1],c=Math.cos(la*RAD);v[3*i]=c*Math.cos(lo*RAD);v[3*i+1]=c*Math.sin(lo*RAD);v[3*i+2]=Math.sin(la*RAD);sx+=v[3*i];sy+=v[3*i+1];sz+=v[3*i+2];m++;
      if(lo<a0)a0=lo;if(lo>a1)a1=lo;if(la<b0)b0=la;if(la>b1)b1=la}
    R.push({ll,v,b:[a0,b0,a1,b1]});x0=Math.min(x0,a0);y0=Math.min(y0,b0);x1=Math.max(x1,a1);y1=Math.max(y1,b1)});
  const l=Math.hypot(sx,sy,sz)||1,mv=[sx/l,sy/l,sz/l];let cs=1;for(const r of R)for(let i=0;i<r.v.length;i+=3)cs=Math.min(cs,r.v[i]*mv[0]+r.v[i+1]*mv[1]+r.v[i+2]*mv[2]);
  const c=Math.cos(f.c[1]*RAD),e={...f,g:null,R,art,mv,rad:Math.acos(Math.max(-1,cs)),b:[x0,y0,x1,y1],cv:[c*Math.cos(f.c[0]*RAD),c*Math.sin(f.c[0]*RAD),Math.sin(f.c[1]*RAD)]};ORT[e.id]=e;return e}
function drin(f,lo,la){if(lo<f.b[0]||lo>f.b[2]||la<f.b[1]||la>f.b[3])return false;let c=false;
  for(const r of f.R){if(la<r.b[1]||la>r.b[3]||lo>r.b[2])continue;const p=r.ll;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const ya=p[i+1],yb=p[j+1];if(ya>la!==yb>la&&lo<(p[j]-p[i])*(la-ya)/(yb-ya)+p[i])c=!c}}return c}
const finde=(l,lo,la)=>{let b=null;for(const f of l)if((!b||f.a<b.a)&&drin(f,lo,la))b=f;return b};
/* Was liegt an dieser Stelle? Feinste Einheit der Zoomstufe, sonst die nächstgröbere. */
function wasIst(lo,la,st){
  if(st===3){const g=finde(GEO.r,lo,la)||finde(GEO.m,lo,la);if(g)return g}
  if(st>=2){const l=finde(GEO.l,lo,la);if(l)return l;const m=finde(GEO.m.filter(x=>x.r<=3),lo,la);if(m)return m}
  return(st===1&&finde(GEO.k,lo,la))||finde(GEO.o,lo,la)||finde(GEO.m,lo,la)||finde(GEO.l,lo,la)}
const landVon=A=>!A?null:A.id[0]==='L'?A:A.l?ORT[A.l]:null;
let gebieteDa;
const geoDa=_fetch('geo.json').then(r=>r.json()).then(async d=>{GEO.k=await einlesen(d.k,d.s,'k');GEO.o=await einlesen(d.o,d.s,'o');malen();GEO.l=await einlesen(d.l,d.s,'l');
  gebieteDa=_fetch('gebiete.json').then(r=>r.json()).then(async g=>{GEO.r=await einlesen(g.r,g.s,'r');GEO.m=await einlesen(g.m,g.s,'m');malen()});return gebieteDa.catch(()=>{})});

/* ==================== Weltkugel ==================== */
const V={lon:10,lat:32,R:170,w:390,h:600,dpr:1,st:1,zu:140};let auswahl=null,bereit=false;
const glc=$('#gl'),vec=$('#vec'),cx=vec.getContext('2d'),welt=$('#welt');
let gl,prog,U={},texBasis,RMIN=150;const RMAX=24000;
const fitR=()=>Math.min(V.w*.46,(V.h-190)*.5);
const grad=()=>V.R*RAD; // Bildpunkte pro Grad in der Mitte
const stufe=()=>V.R<fitR()*1.75?1:grad()<30?2:3;
const VS='#version 300 es\nin vec2 p;out vec2 q;uniform vec2 sz;void main(){q=p*sz*.5;gl_Position=vec4(p,0.,1.);}';
const FS=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 q;out vec4 o;
uniform float R,lat0,lon0,lod;uniform vec2 off;uniform sampler2D basis,ta,tb;uniform vec4 ba,bb; // b: lon0-West, Nord, Breite, Höhe (Bogenmaß)
const float PI=3.14159265359;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void kachel(sampler2D t,vec4 b,float dl,float la,inout vec3 c){if(b.z<=0.)return;float x=mod(dl+b.x,2.*PI)/b.z,y=(b.y-la)/b.w;if(x<0.||x>1.||y<0.||y>1.)return;vec4 k=textureLod(t,vec2(x,y),0.);if(k.a>.98)c=k.rgb;}
void main(){vec2 p=(q-off)/R;float r=length(p),px=1./R;
  float glut=min(.09,46./R);
  vec3 himmel=vec3(.018,.02,.03);vec2 zelle=floor(q/3.);float s=h(zelle);if(s>.9975)himmel+=vec3(.75,.8,.9)*(s-.9975)*320.*h(zelle+7.);
  float a=clamp((r-1.)/glut,0.,1.);himmel=mix(himmel,vec3(.30,.58,1.),pow(1.-a,3.)*.62);
  if(r>=1.+px){o=vec4(himmel,1.);return;}
  float z=sqrt(max(0.,1.-r*r)),y=p.y*cos(lat0)+z*sin(lat0),zc=z*cos(lat0)-p.y*sin(lat0);
  float la=asin(clamp(y,-1.,1.)),dl=atan(p.x,zc);
  vec3 c=textureLod(basis,vec2(fract((dl+lon0)/(2.*PI)+.5),.5-la/PI),lod).rgb;
  kachel(ta,ba,dl,la,c);kachel(tb,bb,dl,la,c);
  c=pow(c,vec3(.80))*1.10;                        // etwas heller, wie im Sonnenlicht
  float rand=1.-z;c*=mix(1.,.55,pow(rand,2.2));c=mix(c,vec3(.36,.62,1.),pow(rand,3.)*.55);
  o=vec4(mix(c,himmel,smoothstep(1.-px,1.+px,r)),1.);}`;
function glStart(){
  gl=glc.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'low-power'});if(!gl)return false;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
  for(const n of ['R','lat0','lon0','lod','sz','off','basis','ta','tb','ba','bb'])U[n]=gl.getUniformLocation(prog,n);
  gl.uniform1i(U.basis,0);gl.uniform1i(U.ta,1);gl.uniform1i(U.tb,2);
  texBasis=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texBasis);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([8,18,48,255]));
  DET.forEach((d,i)=>{d.tex=gl.createTexture();d.g=null;leer(d,1,1)});
  const zeigen=im=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texBasis);const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);let q=im;if(im.width>max){q=document.createElement('canvas');q.width=max;q.height=max/2;q.getContext('2d').drawImage(im,0,0,max,max/2)}
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,q);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);bereit=true;malen()},alt=()=>{const im=new Image();im.onload=()=>zeigen(im);im.src='erde.jpg'};
  // createImageBitmap entpackt das große Bild neben der laufenden App
  if(window.createImageBitmap)_fetch('erde.jpg').then(r=>r.blob()).then(b=>createImageBitmap(b)).then(b=>{zeigen(b);b.close()}).catch(alt);else alt();
  return true}
glc.addEventListener('webglcontextlost',e=>e.preventDefault());glc.addEventListener('webglcontextrestored',()=>{glStart();malen()});

/* Scharfe Kacheln (NASA GIBS, EPSG:4326, Stufe z: 288/2^z Grad je Kachel). Zwei Texturen: alte bleibt sichtbar, bis die neue gefüllt ist. */
const DET=[{},{}];let detAkt=1,detT=null;const KC=new Map();
function leer(d,w,h){gl.activeTexture(d===DET[0]?gl.TEXTURE1:gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,d.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
function kachelBild(z,r,c){const k=z+'/'+r+'/'+c;let e=KC.get(k);if(e){KC.delete(k);KC.set(k,e);return e}
  e={ok:0};e.pr=new Promise(res=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{e.im=im;e.ok=1;res(e)};im.onerror=()=>{KC.delete(k);res(e)};im.src=`https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/${z}/${r}/${c}.jpeg`});
  KC.set(k,e);while(KC.size>90)KC.delete(KC.keys().next().value);return e}
function details(){if(!gl||!OPT.hd||!navigator.onLine||!welt.offsetParent)return;
  const ppd=grad()*V.dpr;if(ppd<15)return;let z=Math.min(7,Math.max(3,Math.ceil(Math.log2(ppd/1.78)-.35))),g;
  const dLat=Math.asin(Math.min(1,V.h/2/V.R))/RAD,la0=Math.max(-90,V.lat-dLat),la1=Math.min(90,V.lat+dLat),cm=Math.cos(Math.min(89,Math.max(Math.abs(la0),Math.abs(la1)))*RAD);
  const dLon=Math.min(180,Math.asin(Math.min(1,V.w/2/V.R/Math.max(.02,cm)))/RAD);
  for(;;z--){const T=288/2**z,r0=Math.max(0,Math.floor((90-la1)/T)),r1=Math.min(Math.ceil(180/T)-1,Math.floor((90-la0)/T)),c0=Math.floor((V.lon-dLon+180)/T),c1=Math.floor((V.lon+dLon+180)/T);g={z,T,r0,c0,nr:r1-r0+1,nc:c1-c0+1};if((g.nc<=8&&g.nr<=8&&g.nc*g.nr<=32)||z<=3)break}
  if(g.z<3||g.nc>8||g.nr>8)return;
  const D=DET[detAkt];if(D.g&&D.g.z===g.z&&D.g.r0<=g.r0&&D.g.c0<=g.c0&&D.g.r0+D.g.nr>=g.r0+g.nr&&D.g.c0+D.g.nc>=g.c0+g.nc)return;
  detAkt=1-detAkt;const N=DET[detAkt];N.g=g;N.b=[0,(90-g.r0*g.T)*RAD,g.nc*g.T*RAD,g.nr*g.T*RAD];leer(N,g.nc*512,g.nr*512);
  const n=360/g.T;for(let r=0;r<g.nr;r++)for(let c=0;c<g.nc;c++){const cc=((c+g.c0)%n+n)%n,sp=n%1;if(sp&&(c+g.c0<0||c+g.c0>=n))continue; // ganze Kacheln passen ab Stufe 3 in 360°
    const auf=e=>{if(N.g!==g||!e.ok)return;gl.activeTexture(N===DET[0]?gl.TEXTURE1:gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,N.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,c*512,r*512,gl.RGBA,gl.UNSIGNED_BYTE,e.im);malen()};
    const e=kachelBild(g.z,r+g.r0,cc);if(e.ok)auf(e);else e.pr.then(auf)}
}
const detailsBald=()=>{clearTimeout(detT);detT=setTimeout(details,140)};

/* Vektoren: Grenzen, Auswahl, Beschriftung */
let ax,ay,az,bx,by,bz,ox,oy,oz,MX,MY;
function basisvektoren(){const l=V.lon*RAD,p=V.lat*RAD,sl=Math.sin(l),cl=Math.cos(l),sp=Math.sin(p),cp=Math.cos(p);ax=-sl;ay=cl;az=0;bx=-sp*cl;by=-sp*sl;bz=cp;ox=cp*cl;oy=cp*sl;oz=sp;MX=V.w/2;MY=mitteY()}
const mitteY=()=>V.h/2-18;
const sicht=f=>{const sr=Math.asin(Math.min(1,Math.hypot(V.w,V.h)/2/V.R)),d=Math.acos(Math.max(-1,Math.min(1,f.mv[0]*ox+f.mv[1]*oy+f.mv[2]*oz)));return d<sr+f.rad+.02};
function linien(f){const R=V.R;for(const r of f.R){const v=r.v,ll=r.ll,g=Math.max(r.b[2]-r.b[0],r.b[3]-r.b[1])*RAD*R;if(g<1.5)continue;let auf=false,lx=0,ly=0;
  for(let i=0,k=0;i<v.length;i+=3,k+=2){const X=v[i],Y=v[i+1],Z=v[i+2];if(X*ox+Y*oy+Z*oz<0){auf=false;continue}
    const x=MX+(X*ax+Y*ay)*R,y=MY-(X*bx+Y*by+Z*bz)*R;
    if(k&&((Math.abs(ll[k])>179.99&&Math.abs(ll[k-2])>179.99)||(ll[k+1]<-89.9))){auf=false} // Kartenrand ist keine Grenze
    if(!auf){cx.moveTo(x,y);auf=true;lx=x;ly=y}else if(Math.abs(x-lx)+Math.abs(y-ly)>1.3||i>=v.length-3){cx.lineTo(x,y);lx=x;ly=y}}}}
function flaeche(f){const R=V.R;cx.beginPath();for(const r of f.R){const v=r.v;let n=0,vis=false;for(let i=0;i<v.length;i+=9)if(v[i]*ox+v[i+1]*oy+v[i+2]*oz>0){vis=true;break}if(!vis)continue;let lx=1e9,ly=1e9;
  for(let i=0;i<v.length;i+=3){let x=v[i]*ax+v[i+1]*ay,y=v[i]*bx+v[i+1]*by+v[i+2]*bz;if(v[i]*ox+v[i+1]*oy+v[i+2]*oz<0){const l=Math.hypot(x,y)||1;x/=l;y/=l}x=MX+x*R;y=MY-y*R;if(Math.abs(x-lx)+Math.abs(y-ly)<1)continue;lx=x;ly=y;n++?cx.lineTo(x,y):cx.moveTo(x,y)}cx.closePath()}}
function zeichneListe(l,farbe,b){cx.beginPath();for(const f of l)if(sicht(f))linien(f);cx.strokeStyle=farbe;cx.lineWidth=b;cx.stroke()}
function schrift(l,o){cx.font=`${o.kursiv?'italic ':''}${o.w||600} ${o.px}px -apple-system,system-ui,"Segoe UI",Roboto,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';
  for(const f of l){const p=f.cv,z=p[0]*ox+p[1]*oy+p[2]*oz;if(z<.18&&V.R<3000||z<0)continue;let x=MX+(p[0]*ax+p[1]*ay)*V.R;const y=MY-(p[0]*bx+p[1]*by+p[2]*bz)*V.R;if(x<-20||x>V.w+20||y<64||y>V.h-126)continue;
    const g=Math.sqrt(f.a)/6371*V.R;if(o.min&&g<o.min)continue;
    let t=[f.n];if(f.n.length>15&&/[ -]/.test(f.n.slice(4))){const m=f.n.length/2;let b=-1;for(let i=3;i<f.n.length-3;i++)if(/[ -]/.test(f.n[i])&&(b<0||Math.abs(i-m)<Math.abs(b-m)))b=i;if(b>0)t=[f.n.slice(0,b+1).trim(),f.n.slice(b+1).trim()]}
    const w=Math.max(...t.map(s=>cx.measureText(s).width))/2+4,h=t.length*o.px*.62+2;x=Math.max(w+4,Math.min(V.w-w-4,x)); // am Rand hereinrücken statt abschneiden
    if(o.frei!==false&&belegt.some(q=>Math.abs(q[0]-x)<q[2]+w&&Math.abs(q[1]-y)<q[3]+h))continue;belegt.push([x,y,w,h]);
    t.forEach((s,i)=>{const yy=y+(i-(t.length-1)/2)*o.px*1.15;cx.strokeStyle='#000000b0';cx.lineWidth=3;cx.strokeText(s,x,yy);cx.fillStyle=f===auswahl?'#8df0b4':o.farbe;cx.fillText(s,x,yy)})}}
let belegt=[],rahmen=0,sortiert={};
const nachGroesse=k=>sortiert[k]&&sortiert[k].length===GEO[k].length?sortiert[k]:sortiert[k]=[...GEO[k]].sort((a,b)=>k==='r'||k==='m'?(a.r-b.r)||b.a-a.a:b.a-a.a);
function malen(){if(!rahmen)rahmen=requestAnimationFrame(bild)}
function bild(){rahmen=0;if(!V.w||welt.hidden)return;basisvektoren();const st=stufe();if(st!==V.st){V.st=st;stufeUI()}
  if(gl){gl.viewport(0,0,glc.width,glc.height);gl.uniform1f(U.R,V.R*V.dpr);gl.uniform1f(U.lat0,V.lat*RAD);gl.uniform1f(U.lon0,V.lon*RAD);gl.uniform2f(U.sz,glc.width,glc.height);gl.uniform2f(U.off,0,(V.h/2-mitteY())*V.dpr);gl.uniform1f(U.lod,Math.max(0,Math.log2(4096/(2*Math.PI*V.R*V.dpr))+.1));
        // Textur 1 gehört fest zu DET[0], Textur 2 zu DET[1]; die aktuelle wird zuletzt gelesen
    gl.uniform1i(U.ta,detAkt?1:2);gl.uniform1i(U.tb,detAkt?2:1);
    for(const [u,d] of [[U.ba,DET[1-detAkt]],[U.bb,DET[detAkt]]]){if(d.g&&OPT.hd&&grad()*V.dpr>=15){const west=(d.g.c0*d.g.T-180);let dl=(V.lon-west)%360;if(dl<0)dl+=360;gl.uniform4f(u,dl*RAD,d.b[1],d.b[2],d.b[3])}else gl.uniform4f(u,0,0,0,0)}
    gl.drawArrays(gl.TRIANGLES,0,3)}
  cx.setTransform(V.dpr,0,0,V.dpr,0,0);cx.clearRect(0,0,V.w,V.h);cx.lineJoin='round';belegt=[[V.w-36,V.h-V.zu,28,52]]; // unter den Zoomknöpfen keine Namen

  if(!gl){cx.beginPath();cx.arc(MX,MY,V.R,0,7);cx.fillStyle='#12305c';cx.fill();for(const f of GEO.k)if(sicht(f)){flaeche(f);cx.fillStyle='#3d6b45';cx.fill('evenodd')}}
  if(auswahl&&auswahl.R&&sicht(auswahl)){flaeche(auswahl);cx.fillStyle='#5ecf8a40';cx.fill('evenodd')}
  if(st===1)zeichneListe(GEO.k,'#ffffff8c',1.1);
  if(st===2)zeichneListe(GEO.l,'#ffffffa6',1);
  if(st===3){const k=f=>{const g=f.rad*2*V.R;return g>16&&g<Math.max(V.w,V.h)*5};zeichneListe(GEO.m.filter(f=>f.r>0&&k(f)),'#8ecbff66',1);zeichneListe(GEO.r.filter(k),'#7be3a3b8',1.1);zeichneListe(GEO.l,'#ffffffd9',1.5)}
  if(auswahl&&auswahl.R&&sicht(auswahl)){cx.beginPath();linien(auswahl);cx.strokeStyle='#5ecf8a';cx.lineWidth=2.4;cx.stroke()}
  if(st===1){schrift(GEO.k,{px:15,w:700,farbe:'#fff'});schrift(GEO.o,{px:12.5,farbe:'#b9dcff',kursiv:1})}
  if(st===2){schrift(nachGroesse('l'),{px:12.5,farbe:'#fff',min:26});schrift(GEO.o,{px:12,farbe:'#b9dcff',kursiv:1});schrift(nachGroesse('m').filter(f=>f.r<=3),{px:11.5,farbe:'#b9dcff',kursiv:1,min:42})}
  if(st===3){schrift(nachGroesse('r'),{px:12,farbe:'#b5f5cd',min:22});schrift(nachGroesse('m'),{px:11.5,farbe:'#b9dcff',kursiv:1,min:22});if(grad()<70)schrift(nachGroesse('l'),{px:11.5,w:700,farbe:'#ffffffc0',min:60})}
  if(PUNKT){const c=Math.cos(PUNKT.la*RAD),X=c*Math.cos(PUNKT.lo*RAD),Y=c*Math.sin(PUNKT.lo*RAD),Z=Math.sin(PUNKT.la*RAD);if(X*ox+Y*oy+Z*oz>0){cx.beginPath();cx.arc(MX+(X*ax+Y*ay)*V.R,MY-(X*bx+Y*by+Z*bz)*V.R,6,0,7);cx.fillStyle='#4da3ff';cx.fill();cx.lineWidth=2.5;cx.strokeStyle='#fff';cx.stroke()}}
}
function stufeUI(){$$('#stufe button').forEach(b=>{const an=+b.dataset.s===V.st;b.classList.toggle('on',an);b.setAttribute('aria-pressed',an)});$('#tipp').textContent=['','Kontinent oder Ozean antippen','Land oder Meer antippen','Naturgebiet oder Meer antippen'][V.st];$('#tipp').hidden=LS.get('tipps',0)>=3} // nach drei geöffneten Orten ist der Hinweis bekannt
function groesse(){const r=welt.getBoundingClientRect();if(!r.width)return;const alt=fitR(),rel=V.R/alt;V.w=r.width;V.h=r.height;{const z=$('.zoom').getBoundingClientRect();V.zu=r.bottom-(z.top+z.bottom)/2}V.dpr=Math.min(2.5,devicePixelRatio||1);for(const c of [glc,vec]){c.width=Math.round(V.w*V.dpr);c.height=Math.round(V.h*V.dpr)}RMIN=fitR()*.8;if(!groesse.an){V.R=fitR();groesse.an=1}else if(rel<1.3)V.R=fitR()*rel;V.R=Math.max(RMIN,V.R);stufeUI();malen();detailsBald()}
function lonlat(x,y){const px=(x-MX)/V.R,py=(MY-y)/V.R,r=px*px+py*py;if(r>1)return null;const z=Math.sqrt(1-r),p=V.lat*RAD,sy=py*Math.cos(p)+z*Math.sin(p),zc=z*Math.cos(p)-py*Math.sin(p);let lo=V.lon+Math.atan2(px,zc)/RAD;lo=((lo+180)%360+360)%360-180;return[lo,Math.asin(Math.max(-1,Math.min(1,sy)))/RAD]}
const norm=()=>{V.lat=Math.max(-88,Math.min(88,V.lat));V.lon=((V.lon+180)%360+360)%360-180};
function drehen(dx,dy){V.lon-=dx/(V.R*Math.max(.2,Math.cos(V.lat*RAD)))/RAD;V.lat+=dy/V.R/RAD;norm();malen()}
function zoomAuf(R,x=V.w/2,y=mitteY(),weich){basisvektoren();const a=lonlat(x,y),g=Math.max(RMIN,Math.min(RMAX,R));V.R=weich?g*Math.pow(R/g,.3):g;if(a){const b=lonlat(x,y);if(b){let d=a[0]-b[0];if(d>180)d-=360;if(d<-180)d+=360;V.lon+=d;V.lat+=a[1]-b[1];norm()}}malen();detailsBald()}
let flug=0;
function fliege(lon,lat,R,ms=900){const id=++flug,s={...V},t0=performance.now();let dl=lon-s.lon;if(dl>180)dl-=360;if(dl<-180)dl+=360;R=Math.max(RMIN,Math.min(RMAX,R));if(ruhig.matches)ms=1;
  const weit=Math.hypot(dl*Math.cos(lat*RAD),lat-s.lat)*RAD,rm=Math.min(s.R,R,V.h*.6/Math.max(.05,weit)),bogen=rm<Math.min(s.R,R)*.8;
  const f=t=>{if(id!==flug)return;const k=Math.min(1,(t-t0)/ms),e=k<.5?4*k**3:1-(2-2*k)**3/2;V.lon=s.lon+dl*e;V.lat=s.lat+(lat-s.lat)*e;const lg=Math.log(s.R)*(1-e)+Math.log(R)*e;V.R=Math.max(RMIN,Math.exp(bogen?lg-Math.sin(Math.PI*e)*(Math.log(Math.min(s.R,R)/rm)):lg));norm();malen();if(k<1)requestAnimationFrame(f);else detailsBald()};requestAnimationFrame(f)}
const RzuStufe=n=>n===1?fitR():n===2?Math.max(fitR()*2.6,14/RAD):52/RAD;
function fliegeZu(f){if(!f.R)return fliege(10,30,fitR());const g=Math.min(1.2,Math.max(.004,f.rad));let R=Math.min(V.w,V.h-150)*.42/Math.sin(g);if(f.art==='k'||f.art==='o')R=fitR();if(f.art==='l')R=Math.min(R,29/RAD);if(f.art==='r'||f.art==='m')R=Math.max(R,31/RAD);const c=(f.art==='r'||f.art==='m')&&f.b[2]-f.b[0]<90?[(f.b[0]+f.b[2])/2,(f.b[1]+f.b[3])/2]:f.c;fliege(c[0],c[1],R)}
/* Finger, Maus, Tastatur */
{const P=new Map();let bew=0,t0=0,vx=0,vy=0,lt=0,d0=0,R0=0,mx=0,my=0,multi=false;const pos=e=>{const r=welt.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 welt.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;flug++;try{welt.setPointerCapture(e.pointerId)}catch(_){}P.set(e.pointerId,pos(e));if(P.size===1){bew=0;t0=e.timeStamp;vx=vy=0;multi=false}else{multi=true;const[a,b]=[...P.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);R0=V.R;mx=(a[0]+b[0])/2;my=(a[1]+b[1])/2}});
 welt.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const n=pos(e),dx=n[0]-o[0],dy=n[1]-o[1];P.set(e.pointerId,n);
   if(P.size===1){bew+=Math.hypot(dx,dy);if(bew>6||multi){drehen(dx,dy);const dt=Math.max(1,e.timeStamp-lt);vx=.7*vx+.3*dx/dt;vy=.7*vy+.3*dy/dt;detailsBald()}lt=e.timeStamp}
   else if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;drehen(x-mx,y-my);mx=x;my=y;if(d0>10)zoomAuf(R0*d/d0,x,y,true)}});
 const einrasten=()=>{const z=Math.max(RMIN,Math.min(RMAX,V.R));if(z===V.R)return;const id=++flug;let h;h=feder(Math.log(V.R/z)*1000,0,0,k=>{if(id!==flug){h&&h.halt();return}V.R=z*Math.exp(k/1000);malen()},detailsBald)};
 const ende=e=>{if(!P.has(e.pointerId))return;const p=P.get(e.pointerId);P.delete(e.pointerId);if(P.size===1)einrasten();if(P.size)return;
   if(e.type==='pointerup'&&!multi&&bew<=6&&e.timeStamp-t0<600)return tippen(p[0],p[1]);
   if(!multi&&e.timeStamp-lt<60&&Math.hypot(vx,vy)>.09&&!ruhig.matches){const id=++flug;let t1=performance.now();const f=t=>{if(id!==flug)return;const dt=Math.min(50,Math.max(0,t-t1));t1=t;const k=.9962**dt;vx*=k;vy*=k;drehen(vx*dt,vy*dt);if(Math.hypot(vx,vy)>.012)requestAnimationFrame(f);else detailsBald()};requestAnimationFrame(f)}detailsBald()};
 welt.addEventListener('pointerup',ende);welt.addEventListener('pointercancel',ende);
 welt.addEventListener('wheel',e=>{e.preventDefault();flug++;const p=pos(e);zoomAuf(V.R*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)),p[0],p[1])},{passive:false});
 welt.addEventListener('keydown',e=>{if(e.target!==welt)return;const s=46,k={ArrowLeft:[s,0],ArrowRight:[-s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];if(k){e.preventDefault();drehen(...k);detailsBald()}else if(e.key==='+'||e.key==='=')zoomAuf(V.R*1.4);else if(e.key==='-')zoomAuf(V.R/1.4);else if(e.key==='Enter')tippen(V.w/2,mitteY())})}
function tippen(x,y){basisvektoren();const p=lonlat(x,y);if(!p)return;const f=wasIst(p[0],p[1],V.st);if(!f)return toast('Hier ist nichts eingezeichnet. Tippe etwas daneben oder zoome heran.');
  haptic(8);LS.set('tipps',Math.min(3,LS.get('tipps',0)+1));stufeUI();auswahl=f;malen();const r=welt.getBoundingClientRect();setTimeout(()=>oeffneListe(f,{x:r.left+x,y:r.top+y}),160)}
$('#zIn').onclick=()=>fliege(V.lon,V.lat,V.R*2,300);$('#zOut').onclick=()=>fliege(V.lon,V.lat,V.R/2,300);
$('#stufe').onclick=e=>{const b=e.target.closest('button');if(b){const n=+b.dataset.s;fliege(V.lon,n===3&&Math.abs(V.lat)<1?1:V.lat,RzuStufe(n))}};

/* ==================== iNaturalist: Artenlisten ==================== */
const INAT='https://api.inaturalist.org/v1/',FEST='quality_grade=research&captive=false&locale=de&without_taxon_id=';
let A=ERDE,PUNKT=null; // offener Ort, eigener Standort
const orteQ=o=>o.id==='W'?['']:o.id==='P'?[`&lat=${o.la.toFixed(2)}&lng=${o.lo.toFixed(2)}&radius=25`]:o.i?['&place_id='+o.i]:(o.q||[]).map(b=>`&swlng=${b[0]}&swlat=${b[1]}&nelng=${b[2]}&nelat=${b[3]}`);
const genau=o=>o.id==='W'||o.id==='P'||!!o.i; // ein Aufruf reicht, Gesamtzahl bekannt
/* Bewusst ohne preferred_place_id: sonst liefert iNaturalist die Namen in der Landessprache (Carpa statt Karpfen).
   Bei Ländern steht „eingeschleppt“ trotzdem in der Antwort, für Gebiete und den Standort kommt die Liste des Landes dazu. */
const FREMD={};
function fremde(o,g,sig){const l=landVon(o);if(!l||!l.i||o.i)return Promise.resolve(null);const k=l.id+g[0];if(FREMD[k])return Promise.resolve(FREMD[k]);
  return json(url(l,g,'&introduced=true&per_page=500','&place_id='+l.i),sig).then(d=>FREMD[k]=new Set((d.results||[]).map(x=>x.taxon&&x.taxon.id))).catch(()=>null)}
const url=(o,g,rest,q)=>`${INAT}observations/species_counts?${FEST}${OHNE}${g[4]?','+g[4]:''}&taxon_id=${g[2]}${q}${rest}`;
let ZAHL=LS.get('zahlen',{})||{};const FRISCH=7*864e5;
const zahlen=o=>{const z=ZAHL[o.id];return z&&typeof z==='object'&&Date.now()-z.t<FRISCH?z:null};
function merkZahl(o,x){ZAHL[o.id]={...(zahlen(o)||{}),t:Date.now(),...x};const k=Object.keys(ZAHL);if(k.length>120){k.sort((a,b)=>ZAHL[a].t-ZAHL[b].t).slice(0,30).forEach(i=>delete ZAHL[i])}LS.set('zahlen',ZAHL)}
const laeuft={};
async function ladeZahlen(o){if(!genau(o)||o.id==='P')return null;const z=zahlen(o);if(z&&z.ges!=null)return z;if(laeuft[o.id])return laeuft[o.id];
  return laeuft[o.id]=(async()=>{try{const d=await json(`${INAT}observations/iconic_taxa_species_counts?quality_grade=research&captive=false&taxon_id=1${orteQ(o)[0]}`);const n={};let ges=0;
    for(const r of d.results||[]){const c=int(r.count,0,1e7);ges+=c;const g=LAND.find(g=>g[3]===(r.taxon||{}).name);if(g)n[g[0]]=c}merkZahl(o,{ges,n:{...n,...((zahlen(o)||{}).n||{})}});return zahlen(o)}finally{delete laeuft[o.id]}})()}

/* Manche Hauptfotos sind nicht frei lizenziert: dann das erste freie Foto der Art nehmen */
const freiesFoto=x=>{for(const q of x.taxon_photos||[]){const p=q.photo||{};if(p.license_code&&okImg(p.medium_url||(p.url||'').replace('/square.','/medium.')))return[p.medium_url||p.url.replace('/square.','/medium.'),str(p.attribution,200)]}return null};
async function ersatzBilder(l,sig,dann){l=l.filter(t=>!t.p&&!t.pf);for(let i=0;i<l.length;i+=30){const t=l.slice(i,i+30);t.forEach(x=>x.pf=1);const d=await json(INAT+'taxa/'+t.map(x=>x.id).join(','),sig).catch(()=>null);if(!d)return;for(const x of d.results||[]){const f=freiesFoto(x),z=t.find(y=>y.id===x.id);if(f&&z){[z.p,z.k]=f;dann(z)}}}}

/* ---------- Kopf ---------- */
function gesehenIn(o){const I=S.items,k=Object.keys(I);if(o.id==='W')return k;
  if(o.id[0]==='K')return k.filter(i=>I[i].a===o.id||(ORT[I[i].c]||{}).k===o.id.slice(1));
  if(o.id[0]==='L')return k.filter(i=>I[i].c===o.id);const id=o.id==='P'?o.geb:o.id;return k.filter(i=>id&&I[i].a===id)}
function prozent(a,b){const p=a/b*100;return a&&p<1?'< 1 %':Math.floor(p)+' %'}
/* „Gesehen“ und die Standortfrage gelten für alle Orte: dort zeigt der Kopf die Erde statt des zuletzt gewählten Ortes */
const kopfOrt=()=>!LI&&(TAB==='gesehen'||TAB==='hier')?ERDE:A;
function kopf(){const O=kopfOrt(),n=gesehenIn(O).length,z=zahlen(O),g=z&&z.ges;$('#hName').textContent=O.n;$('#hName').classList.toggle('lang',O.n.length>16);
  $('#hCnt').innerHTML=g?`<b>${zahl(n)}</b> / ${zahl(g)}<span class="pc">${prozent(n,g)}</span>`:`<b>${zahl(n)}</b> gesehen`;
  const w=g?Math.min(100,n/g*100):0;$('#hBar i').style.width=(n&&g?Math.max(1.5,w):0)+'%';$('#hBar').setAttribute('aria-valuenow',Math.round(w));
  $('#kArt b').textContent=g?zahl(g):'Liste';$('#kGes b').textContent=zahl(Object.keys(S.items).length);const l=new Set(Object.values(S.items).map(x=>x.c).filter(Boolean));$('#kLand b').textContent=zahl(l.size);
  const t=oben();$('#kArt').classList.toggle('on',t==='liste');$('#kGes').classList.toggle('on',t==='gesehen'&&gesAnsicht==='tiere');$('#kLand').classList.toggle('on',t==='gesehen'&&gesAnsicht==='laender')}
function setzeOrt(o){A=o;auswahl=o.R?o:null;LS.set('ort',o.id==='P'?'W':o.id);kopf();ladeZahlen(o).then(()=>{if(A===o){kopf();if(LI&&LI.A===o)chips()}}).catch(()=>{});malen()}

/* ---------- Liste ---------- */
let LI=null;const lyL=$('#lyList');
function oeffneListe(o,von,g,extra={}){
  if(LI&&LI.ab)LI.ab.abort();setzeOrt(o);const gs=gruppen(o);
  LI={A:o,g:gs.some(x=>x[0]===g)?g:extra.behalte&&gs.some(x=>x[0]===extra.behalte)?extra.behalte:gs[0][0],mon:o.id==='P'?LS.get('nurMonat',1):0,q:'',sort:'h',it:new Map(),seite:0,ende:false,ab:null,fehler:''};
  const hier=o.id==='P';
  lyL.innerHTML=`<div class="stk">${hier?`<div class="seg" id="lMon" role="group" aria-label="Zeitraum" style="margin-bottom:8px"><button data-m="1">Im ${MONATE[monat()-1]}</button><button data-m="0">Ganzes Jahr</button></div>`:''}<div class="zeile"><input type="search" id="lQ" maxlength="60" autocomplete="off" placeholder="Liste filtern" aria-label="Liste filtern"><select id="lS" aria-label="Sortierung"><option value="h">Häufigkeit</option><option value="n">Name A–Z</option><option value="u">Ungesehene</option></select></div><div class="chips" id="lC" role="tablist" aria-label="Tiergruppen"></div></div><div class="sum" id="lSum"></div><div class="grid" id="lG"></div><div class="mehr" id="lM"></div>${hier?'<div class="mehr"><button class="ib" id="lOrt">Anderen Ort wählen</button></div>':''}`;
  $('#lQ').oninput=e=>{LI.q=e.target.value;zeigeListe()};$('#lS').onchange=e=>{LI.sort=e.target.value;zeigeListe()};
  if(hier){const s=()=>$$('#lMon button').forEach(b=>{b.classList.toggle('on',+b.dataset.m===LI.mon);b.setAttribute('aria-pressed',+b.dataset.m===LI.mon)});s();$('#lMon').onclick=e=>{const b=e.target.closest('button');if(!b)return;LI.mon=+b.dataset.m;LS.set('nurMonat',LI.mon);s();neu()};$('#lOrt').onclick=ortSuche}
  $('#lC').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.g===LI.g)return;LI.g=b.dataset.g;chips();neu()};
  chips(true);lyL.scrollTop=0;zeigeEbene(lyL,von);neu()}
function chips(erst){const z=zahlen(LI.A),n=(z&&z.n)||{},c=$('#lC');if(!c)return;const l=c.scrollLeft;c.innerHTML=gruppen(LI.A).map(g=>`<button role="tab" data-g="${g[0]}" class="${g[0]===LI.g?'on':''}" aria-selected="${g[0]===LI.g}">${esc(g[1])}${n[g[0]]!=null&&genau(LI.A)?` <small>${zahl(n[g[0]])}</small>`:''}</button>`).join('');c.scrollLeft=l;
  const on=c.querySelector('.on');if(on){const x=on.offsetLeft-(c.clientWidth-on.offsetWidth)/2;c.scrollTo({left:x,behavior:erst||ruhig.matches?'auto':'smooth'})}}
function neu(){if(LI.ab)LI.ab.abort();LI.it=new Map();LI.seite=0;LI.ende=false;LI.fehler='';LI.laedt=false;LI.ges=null;$('#lG').innerHTML='';if(lyL.scrollTop>0)lyL.scrollTop=0;nachladen()}
async function nachladen(){const L=LI;if(!L||L.laedt||L.ende)return;L.laedt=true;L.fehler='';const ab=L.ab=new AbortController(),g=gruppen(L.A).find(x=>x[0]===L.g),qs=orteQ(L.A),pp=qs.length>1?100:60,s=L.seite+1;listenFuss();
  try{const rest=`&per_page=${pp}&page=${s}${L.mon?'&month='+monat():''}`;
    const[fr,...r]=await Promise.all([fremde(L.A,g,ab.signal),...qs.map((q,i)=>s>1&&L.voll&&L.voll[i]?null:json(url(L.A,g,rest,q),ab.signal))]);if(LI!==L||L.ab!==ab)return;
    L.voll=L.voll&&s>1?L.voll:[];const neuT=new Map();r.forEach((d,i)=>{if(!d){return}L.voll[i]=s*pp>=int(d.total_results,0,1e7);for(const x of d.results||[]){const t=cleanT(x.taxon,x.count);if(!t)continue;const a=neuT.get(t.id);if(a)a.z+=t.z;else neuT.set(t.id,t)}});
    [...neuT.values()].sort((a,b)=>b.z-a.z).forEach(t=>{if(fr&&fr.has(t.id))t.e=1;const alt=S.items[t.id];if(alt&&t.n&&alt.n!==t.n){alt.n=t.n;change(t.id)}if(!L.it.has(t.id))L.it.set(t.id,t)});
    L.seite=s;L.ende=L.voll.every(Boolean)||s*pp>=10000;if(qs.length===1){L.ges=int(r[0].total_results,0,1e7);if(!L.mon&&L.A.id!=='P'){const z=zahlen(L.A)||{};if(!z.n||z.n[L.g]!==L.ges){merkZahl(L.A,{n:{...(z.n||{}),[L.g]:L.ges}});chips(true)}}}
  }catch(e){if(e.name==='AbortError'||LI!==L||L.ab!==ab)return;L.fehler=navigator.onLine?'Die Artendatenbank antwortet gerade nicht.':'Du bist offline. Die Artenlisten brauchen Internet.'}
  L.laedt=false;zeigeListe();ersatzBilder([...L.it.values()],ab.signal,t=>{const b=$(`#lG .tk[data-id="${t.id}"] .bild`);if(b)b.outerHTML=bildH(t.p)});if(!L.ende&&!L.fehler&&lyL.scrollHeight<lyL.clientHeight*1.5&&(!(L.q||L.sort==='u')||--L.auto>0))nachladen()}
function gefiltert(){const q=normS(LI.q);let l=[...LI.it.values()];if(q)l=l.filter(t=>normS(t.n+' '+t.s).includes(q));if(LI.sort==='n')l.sort((a,b)=>ABC(a.n||'~'+a.s,b.n||'~'+b.s));if(LI.sort==='u')l=l.filter(t=>!S.items[t.id]);return l}
const bildH=(p,alt)=>p?`<span class="bild"><img src="${esc(p)}" alt="${esc(alt||'')}" loading="lazy" decoding="async"><span class="ph">${ic('pfote')}Kein Bild</span></span>`:`<span class="bild leer"><span class="ph">${ic('pfote')}Kein freies Bild</span></span>`;
const karte=t=>`<div class="tk" data-id="${t.id}"><button aria-label="Steckbrief ${esc(t.n||t.s)}">${bildH(t.p)}<span class="tx"><b>${esc(t.n||t.s)}</b>${t.n?`<i>${esc(t.s)}</i>`:'<i>kein deutscher Name</i>'}</span></button>${t.e?'<span class="bdg">Eingeschleppt</span>':''}<button class="chk ${S.items[t.id]?'on':''}" aria-pressed="${!!S.items[t.id]}" aria-label="Gesehen: ${esc(t.n||t.s)}">${ic('haken')}</button></div>`;
function zeigeListe(){const l=gefiltert(),G=$('#lG');if(!G)return;const da=[...G.children].map(x=>+x.dataset.id);
  if(da.length<=l.length&&da.every((id,i)=>l[i].id===id))G.insertAdjacentHTML('beforeend',l.slice(da.length).map(karte).join(''));else G.innerHTML=l.map(karte).join('');listenFuss(l.length)}
function listenFuss(n=gefiltert().length){const L=LI,m=$('#lM'),s=$('#lSum'),g=GN[L.g]||'';if(!m)return;const gn=gruppen(L.A).find(x=>x[0]===L.g)[1];
  s.textContent=!L.it.size?(L.laedt?`${gn} werden geladen …`:''):L.q||L.sort==='u'?`${zahl(n)} Treffer in ${zahl(L.it.size)} geladenen Arten`:L.ges!=null?L.it.size>=L.ges?`${zahl(L.ges)} ${L.ges===1?'Art':'Arten'}`:`${zahl(L.it.size)} von ${zahl(L.ges)} Arten geladen`:`${zahl(L.it.size)} Arten geladen${L.ende?'':', weitere beim Scrollen'}`;
  if(L.fehler)m.innerHTML=`<div class="empty" style="padding:20px"><b>Laden unterbrochen</b>${esc(L.fehler)}<br><button class="ib" id="lNoch">Noch einmal versuchen</button></div>`;
  else if(L.laedt)m.innerHTML=L.it.size?'<span class="spin" role="status" aria-label="Lädt"></span>':'';
  else if(!L.it.size)m.innerHTML=`<div class="empty">${ic('pfote')}<b>Keine Beobachtungen</b>${L.mon?'Für diesen Monat ist hier nichts gemeldet. Schalte oben auf „Ganzes Jahr“ um.':'In dieser Tiergruppe ist hier noch nichts gemeldet. Wähle oben eine andere Gruppe.'}</div>`;
  else if(!n)m.innerHTML=`<div class="empty"><b>Kein Treffer</b>Gesucht wird nur in den geladenen Arten.${L.ende?'':'<br><button class="ib" id="lMehr">Weitere Arten laden</button>'}</div>`;
  else m.innerHTML=L.ende?'':'<button class="ib" id="lMehr">Mehr laden</button>';
  if(L.laedt&&!L.it.size&&!$('#lG').children.length)$('#lG').innerHTML='<div class="tk" data-id="0"><span class="bild"></span><span class="tx"><b>&nbsp;</b><i>&nbsp;</i></span></div>'.repeat(6);
  const b=$('#lNoch')||$('#lMehr');if(b)b.onclick=()=>{L.auto=5;nachladen()}} // mit Filter höchstens fünf Seiten je Tipp
lyL.addEventListener('scroll',()=>{if(LI&&!LI.fehler&&lyL.scrollTop+lyL.clientHeight>lyL.scrollHeight-900)nachladen()},{passive:true});
lyL.addEventListener('click',e=>{const k=e.target.closest('.tk');if(!k||!LI)return;const t=LI.it.get(+k.dataset.id);if(!t)return;if(e.target.closest('.chk'))haken(t);else steckbrief(t,k,gefiltert())});

/* ---------- Gesehen abhaken ---------- */
function ortVon(){const o=LI&&!lyL.hidden?LI.A:A,l=landVon(o);return{c:o.id==='P'?(o.l||''):l?l.id:'',a:o.id==='P'?(o.geb||''):o.id==='W'?'':o.id}}
function haken(t){const id=String(t.id);if(S.items[id]){const alt=S.items[id];delete S.items[id];change(id);hakenUI(id);toastAct(`${t.n||t.s} nicht mehr abgehakt`,'Rückgängig',()=>{S.items[id]=alt;change(id);hakenUI(id)})}
  else{const o=ortVon();S.items[id]=cleanS({items:{[id]:{n:t.n,s:t.s,p:t.p,g:t.g,c:o.c,a:o.a,at:new Date().toLocaleDateString('sv')}}}).items[id];change(id);hakenUI(id);haptic(12)}}
function hakenUI(id){const an=!!S.items[id];$$(`.tk[data-id="${id}"] .chk`).forEach(b=>{b.classList.toggle('on',an);b.setAttribute('aria-pressed',an)});if(DT&&String(DT.id)===id)gesehenUI();if(!$('#pgGesehen').hidden)zeigeGesehen()}

/* ==================== Steckbrief ==================== */
let DT=null,DL=[],dAb=null;const ov=$('#ov'),sb=$('#sb');
let ovNr=0; // ein neu geöffneter Steckbrief darf vom Schließen des vorigen nicht mehr verschwinden
function steckbrief(t,el,liste){DL=liste&&liste.length?liste:[t];const neuAuf=ov.hidden||!ov.classList.contains('on');ovNr++;if(neuAuf)sb.getAnimations().forEach(a=>a.cancel());ov._von=el&&el.isConnected?el:null;ov.hidden=false;fuelle(t);
  if(neuAuf){requestAnimationFrame(()=>ov.classList.add('on'));$('#ovx').focus({preventScroll:true});if(ov._von&&!ruhig.matches){const r=ov._von.getBoundingClientRect(),b=ov.getBoundingClientRect(),w=Math.min(640,b.width),x0=(b.width-w)/2,k=r.width/w;sb.animate([{transform:`translate(${r.left-b.left-x0*k}px,${r.top-b.top}px) scale(${k})`,clipPath:`inset(0 0 ${Math.max(0,b.height-r.height/k)}px 0 round 40px)`},{transform:'none',clipPath:'inset(0 0 0 0 round 0)'}],{duration:450,easing:'cubic-bezier(.2,.8,.2,1)'})}}
  unten()}
function zuSteckbrief(){if(ov.hidden)return;if(dAb)dAb.abort();const von=zug&&zug.rand&&zug.x?`translateX(${zug.x}px)`:'none';zugWeg();ov.classList.remove('on');$('#ovT').classList.remove('on');const el=ov._von,nr=++ovNr;const fertig=()=>{if(nr!==ovNr)return;ov.hidden=true;sb.innerHTML='';DT=null;unten()};
  if(el&&el.isConnected&&!ruhig.matches){const r=el.getBoundingClientRect(),b=ov.getBoundingClientRect(),w=Math.min(640,b.width),x0=(b.width-w)/2,k=r.width/w;sb.animate([{transform:von,clipPath:'inset(0 0 0 0 round 0)'},{transform:`translate(${r.left-b.left-x0*k}px,${r.top-b.top}px) scale(${k})`,clipPath:`inset(0 0 ${Math.max(0,b.height-r.height/k)}px 0 round 40px)`}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish=fertig}else{if(von!=='none'&&!ruhig.matches)sb.animate([{transform:von},{transform:'translateX(100%)'}],{duration:220,easing:'ease-out'});setTimeout(fertig,ruhig.matches?0:200)}}
/* „(c) Name, some rights reserved (CC BY-NC), uploaded by Name“ → „© Name, CC BY-NC“ */
const fotoK=k=>{const m=k.match(/^(\(c\)\s*)?(.+?),\s*(?:some|no) rights reserved\s*\((CC[^)]*)\)/i);return m?(m[1]?'© ':'')+m[2]+', '+m[3]:k.replace(/^\(c\)\s*/i,'© ')};
const ABSCHNITT=[['Aussehen',/merkmal|beschreibung|aussehen|körperbau|kennzeichen|morphologie/i],['Verbreitung und Lebensraum',/verbreitung|vorkommen|lebensraum|habitat/i],['Lebensweise',/lebensweise|verhalten|ökologie|biologie/i],['Ernährung',/nahrung|ernährung/i],['Fortpflanzung',/fortpflanzung|vermehrung|brut|entwicklung|lebenszyklus|balz/i],['Gefährdung und Schutz',/gefährdung|bestand|schutz|bedrohung/i]];
function kuerze(s,n){s=s.replace(/\s*\n+\s*/g,' ').replace(/\s{2,}/g,' ').trim();if(s.length<=n)return s;const k=s.slice(0,n),m=[...k.matchAll(/[a-zäöüß)\]“"%]{2,}[.!?](?=\s+[A-ZÄÖÜ„])/g)].pop();return m&&m.index>n*.35?k.slice(0,m.index+m[0].length):k.replace(/\s+\S*$/,'')+' …'}
function zerlege(text){const teile=text.split(/^(={2,6})\s*(.+?)\s*\1\s*$/m),o={intro:kuerze(teile[0],700),ab:[]},roh=[];let ob='';for(let i=1;i<teile.length;i+=3){const e=teile[i].length,t=teile[i+1],x=(teile[i+2]||'').trim();if(e===2)ob=t;roh.push({ob,t,x,e})}
  for(const [n,re] of ABSCHNITT){let r=roh.filter(s=>re.test(s.t)&&!/weblink|literatur|einzelnachweis|systematik|quelle/i.test(s.ob));if(!r.length)continue;let x=r[0].x;if(x.length<80){const i=roh.indexOf(r[0]);for(let j=i+1;j<roh.length&&roh[j].e>r[0].e&&x.length<400;j++)x+=' '+roh[j].x}x=kuerze(x,520);if(x.length>40&&!o.ab.some(a=>a[1]===x))o.ab.push([n,x])}return o}
async function wiki(titel,sig){const d=await json('https://de.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=extracts|info&inprop=url&explaintext=1&exsectionformat=wiki&titles='+encodeURIComponent(titel),sig),p=d.query&&d.query.pages&&d.query.pages[0];return p&&!p.missing&&p.extract?{t:str(p.title,200),x:str(p.extract,200000),u:/^https:\/\/de\.wikipedia\.org\//.test(p.fullurl)?p.fullurl:''}:null}
async function wikidata(id,name,sig){const q=`SELECT ?i ?t ?st (MIN(?m) AS ?m0) (MAX(?m) AS ?m1) (MIN(?l) AS ?l0) (MAX(?l) AS ?l1) (MIN(?s) AS ?s0) (MAX(?s) AS ?s1) (MAX(?a) AS ?al) (MIN(?h) AS ?h0) (MAX(?h) AS ?h1) (MAX(?g) AS ?tz) WHERE{?i wdt:P3151 "${+id}". OPTIONAL{?w schema:about ?i;schema:isPartOf <https://de.wikipedia.org/>;schema:name ?t} OPTIONAL{?i wdt:P141/rdfs:label ?st.FILTER(LANG(?st)="de")} OPTIONAL{?i p:P2067/psn:P2067/wikibase:quantityAmount ?m} OPTIONAL{?i p:P2043/psn:P2043/wikibase:quantityAmount ?l} OPTIONAL{?i p:P2050/psn:P2050/wikibase:quantityAmount ?s} OPTIONAL{?i p:P2048/psn:P2048/wikibase:quantityAmount ?h} OPTIONAL{?i p:P4214/psn:P4214/wikibase:quantityAmount ?a} OPTIONAL{?i p:P3063/psn:P3063/wikibase:quantityAmount ?g}} GROUP BY ?i ?t ?st LIMIT 1`;
  const d=await json('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),sig),b=d.results.bindings[0];if(!b)return{};const o={};for(const k in b)o[k]=str(b[k].value,200);return o}
const eh=(v,l)=>{for(const [f,u] of l)if(v>=f)return nf.format(+(v/f).toPrecision(2))+' '+u;const[f,u]=l[l.length-1];return nf.format(+(v/f).toPrecision(2))+' '+u};
const spanne=(a,b,l)=>{a=+a;b=+b;if(!(b>0))return'';const x=eh(a,l),y=eh(b,l);if(x===y||!(a>0))return y;const[u,v]=[x.split(' '),y.split(' ')];return u[1]===v[1]?u[0]+'–'+y:x+' bis '+y};
const KG=[[1000,'t'],[1,'kg'],[.001,'g'],[1e-6,'mg']],MM=[[1,'m'],[.01,'cm'],[.001,'mm']];
function gesehenUI(){const b=$('#dGes');if(!b||!DT)return;const x=S.items[DT.id];b.className='ib'+(x?'':' acc');b.style.width='100%';b.innerHTML=x?ic('haken')+'Gesehen':'Als gesehen abhaken';b.querySelector('svg')&&(b.querySelector('svg').style.cssText='width:20px;color:var(--acc)');
  $('#dWo').innerHTML=x?`<label class="f" for="dLand">Gesehen in${x.at?' (abgehakt am '+df.format(new Date(x.at+'T12:00'))+')':''}</label><select id="dLand"><option value="">Kein Land angegeben</option>${[...GEO.l].sort((a,b)=>a.n.localeCompare(b.n,'de')).map(l=>`<option value="${l.id}"${l.id===x.c?' selected':''}>${esc(l.n)}</option>`).join('')}</select>`:'';
  if(x)$('#dLand').onchange=e=>{const i=S.items[DT.id];if(!i)return;i.c=e.target.value;const o=ORT[i.a];if(o&&(o.id[0]==='L'?o.id!==i.c:o.l&&o.l!==i.c))i.a=i.c;change(DT.id);toast('Land gespeichert')}}
const status=s=>{const l=normS(s);return/nicht gefahrdet|least|lc/.test(l)?'gut':/ausgestorben|stark|vom aussterben|gefahrdet/.test(l)&&!/potenziell|potentiell/.test(l)?'rot':'warn'};
const STAT={LC:'nicht gefährdet',NT:'potenziell gefährdet',VU:'gefährdet',EN:'stark gefährdet',CR:'vom Aussterben bedroht',EW:'in der Natur ausgestorben',EX:'ausgestorben'};
async function fuelle(t){if(dAb)dAb.abort();const ab=dAb=new AbortController(),sig=ab.signal,i=DL.findIndex(x=>x.id===t.id);DT=t;sb.scrollTop=0;$('#ovT').textContent=t.n||t.s;$('#ovT').classList.remove('on');const gross=t.p.replace(/\/medium\./,'/large.');
  sb.innerHTML=`<div class="in"><div class="bild" id="dB"${t.p?` style="animation:none;background:center/cover url('${esc(t.p)}')"`:''}>${t.p?`<img src="${esc(gross)}" alt="${esc(t.n||t.s)}">`:''}<span class="ph">${ic('pfote')}Kein freies Bild vorhanden</span>${t.p&&t.k?`<span class="kr">Foto: ${esc(fotoK(t.k))}</span>`:''}</div>
  <div class="bd lesen"><h2>${esc(t.n||t.s)}</h2><div class="sci">${t.n?esc(t.s):'Kein deutscher Name bekannt'}</div><div class="tags" id="dT"><span>${esc(GN[t.g]||'Tier')}</span>${t.e?`<span class="warn">Eingeschleppt</span>`:''}</div>
  <button id="dGes"></button><div id="dWo"></div><div id="dX"><div class="skl"></div><div class="skl"></div><div class="skl" style="width:60%"></div></div><dl class="kv" id="dK"></dl><div id="dA"></div><div id="dM"></div><div id="dQ"></div>
  ${DL.length>1?`<div class="blt"><button class="ib" id="dV" ${i<=0?'disabled':''}>${ic('zurueck')}Vorherige</button><button class="ib" id="dN" ${i>=DL.length-1?'disabled':''}>Nächste${ic('weiter')}</button></div>`:''}</div></div>`;
  if(!t.p)$('#dB').classList.add('leer');gesehenUI();$('#dGes').onclick=()=>haken(DT);if(DL.length>1){$('#dV').onclick=()=>blaettern(-1);$('#dN').onclick=()=>blaettern(1)}
  const ok=()=>DT===t&&!sig.aborted,kv={},zeigK=()=>{$('#dK').innerHTML=['Gewicht','Länge','Höhe','Spannweite','Höchstalter','Tragzeit','Ordnung','Familie'].filter(k=>kv[k]).map(k=>`<div><dt>${k}</dt><dd>${esc(kv[k]).replace('\n','<small>')}${kv[k].includes('\n')?'</small>':''}</dd></div>`).join('')};
  let stat='',wd={},w=null;const zeigS=s=>{if(stat||!s)return;stat=s;$('#dT').insertAdjacentHTML('beforeend',`<span class="${status(s)}">${esc(s[0].toUpperCase()+s.slice(1))}</span>`)};
  const o=LI&&!lyL.hidden?LI.A:A;
  const pI=json(`${INAT}taxa/${+t.id}?locale=de`,sig).then(d=>{if(!ok())return;const x=(d.results||[])[0]||{};if(t.p&&!t.k){const nr=t.p.match(/photos\/(\d+)/)[1],q=(x.taxon_photos||[]).map(y=>y.photo||{}).concat(x.default_photo||{}).find(y=>String(y.id)===nr);t.k=q&&str(q.attribution,200)||'Urheber bei iNaturalist, Link unter Quellen';$('#dB').insertAdjacentHTML('beforeend',`<span class="kr">Foto: ${esc(fotoK(t.k))}</span>`)}if(!t.p){const f=freiesFoto(x);if(f){[t.p,t.k]=f;const b=$('#dB');b.className='bild';b.innerHTML=`<img src="${esc(t.p.replace('/medium.','/large.'))}" alt="${esc(t.n||t.s)}"><span class="ph">${ic('pfote')}Kein Bild</span><span class="kr">Foto: ${esc(fotoK(t.k))}</span>`}}for(const a of x.ancestors||[]){const n=str(a.preferred_common_name,80),s=str(a.name,80);const w=n?n[0].toUpperCase()+n.slice(1)+'\n'+s:s;if(a.rank==='order')kv.Ordnung=s==='Artiodactyla'?'Paarhufer und Wale\n'+s:w;if(a.rank==='family')kv.Familie=w;if(a.id===152871&&!$('#dWal'))$('#dT').insertAdjacentHTML('beforeend','<span id="dWal">Wale</span>')}zeigK();const cs=x.conservation_status;if(cs&&!cs.place)zeigS(STAT[String(cs.status).toUpperCase()])}).catch(()=>{});
  const pD=wikidata(t.id,t.s,sig).then(d=>{if(!ok())return;wd=d;kv.Gewicht=spanne(d.m0,d.m1,KG);kv.Länge=spanne(d.l0,d.l1,MM);kv.Höhe=spanne(d.h0,d.h1,MM);kv.Spannweite=spanne(d.s0,d.s1,MM);if(+d.al>31e5)kv.Höchstalter=nf.format(Math.round(+d.al/31557600*10)/10)+' Jahre';if(+d.tz>0)kv.Tragzeit='rund '+Math.round(+d.tz/86400)+' Tage';zeigK();zeigS(d.st)}).catch(()=>{});
  let wf=false;const pW=wiki(t.s,sig).catch(e=>{wf=true}).then(async x=>{if(!x){await pD;if(wd.t&&ok())x=await wiki(wd.t,sig).then(y=>{wf=false;return y}).catch(()=>null)}if(!ok())return;w=x;
    if(!x){$('#dX').innerHTML=`<h3>Steckbrief</h3><p class="klein">${wf?'Wikipedia antwortet gerade nicht. Öffne den Steckbrief später noch einmal.':'Zu dieser Art gibt es in der deutschen Wikipedia noch keinen eigenen Artikel.'}</p>`;return}
    const z=zerlege(x.x);$('#dX').innerHTML=`<h3>Steckbrief</h3><p>${esc(z.intro)}</p>`;$('#dA').innerHTML=z.ab.map(([n,s])=>`<h3>${n}</h3><p>${esc(s)}</p>`).join('')});
  const pM=json(`${INAT}observations/histogram?interval=month_of_year&date_field=observed&quality_grade=research&captive=false&taxon_id=${+t.id}${genau(o)?orteQ(o)[0]:landVon(o)&&landVon(o).i?'&place_id='+landVon(o).i:''}`,sig).then(d=>{if(!ok())return;const m=(d.results&&d.results.month_of_year)||{},v=MONATE.map((_,i)=>int(m[i+1],0,1e9)),mx=Math.max(...v),su=v.reduce((a,b)=>a+b,0);if(su<5)return;const wo=genau(o)?(o.id==='W'?'weltweit':o.id==='P'?'an deinem Standort':'in der Auswahl „'+o.n+'“'):landVon(o)?'in der Auswahl „'+landVon(o).n+'“':'weltweit';
    $('#dM').innerHTML=`<h3>Wann beobachtet</h3><div class="mon" role="img" aria-label="Meiste Beobachtungen im ${MONATE[v.indexOf(mx)]}">${v.map((n,i)=>`<div class="${i+1===monat()?'jetzt':''}"><i style="height:${Math.round(n/mx*100)}%"></i>${MONATE[i][0]}</div>`).join('')}</div><p class="klein" style="margin-top:8px">${zahl(su)} Beobachtungen ${esc(wo)}. Grün ist der aktuelle Monat.</p>`}).catch(()=>{});
  await Promise.all([pI,pD,pW,pM]);if(!ok())return;
  $('#dQ').innerHTML=`<h3>Quellen</h3><div class="links">${w&&w.u?`<a href="${esc(w.u)}" target="_blank" rel="noopener">Wikipedia</a>`:''}<a href="https://www.inaturalist.org/taxa/${+t.id}?locale=de" target="_blank" rel="noopener">iNaturalist</a></div><p class="klein" style="margin-top:8px">${w?'Texte gekürzt aus der deutschen Wikipedia, Lizenz <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener">CC BY-SA 4.0</a>. ':''}Maße aus Wikidata, Fotos und Beobachtungen von iNaturalist.</p>`}
function blaettern(r,gezogen){if(!gezogen)zugWeg();const i=DL.findIndex(x=>x.id===DT.id)+r;if(i<0||i>=DL.length)return;const t=DL[i];ov._von=$(`#lyList .tk[data-id="${t.id}"]`);if(ov._von)ov._von.scrollIntoView({block:'nearest'});fuelle(t);if(!ruhig.matches&&!gezogen)sb.animate([{transform:`translateX(${r*60}px)`,opacity:.2},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});if(LI&&i>DL.length-8&&!lyL.hidden)nachladen().then(()=>{if(DT)DL=gefiltert()})}
/* Steckbrief ziehen: vom linken Rand aus zurück, sonst zum Nachbarn wie ein Karussell */
let zug=null; // laufende Bewegung {x,r,t,el,f} oder {x,rand,f}, lässt sich jederzeit greifen
const nachbar=r=>DL[DL.findIndex(x=>x.id===DT.id)+r];
function zugWeg(){if(!zug)return;if(zug.f)zug.f.halt();if(zug.el)zug.el.remove();zug=null;sb.style.transform='';ov.style.background='';namensleiste()}
function zugSetz(x){const w=ov.clientWidth,r=x<0?1:-1;if(!zug)zug={};$('#ovT').classList.remove('on');if(zug.rand){x=Math.max(0,x);zug.x=x;sb.style.transform=`translateX(${x}px)`;ov.style.background=`rgba(8,8,11,${.96*(1-x/w)})`;return}
  if(x&&zug.r!==r){if(zug.el)zug.el.remove();const t=nachbar(r);zug.r=r;zug.t=t;zug.el=null;if(t){const n=document.createElement('div');n.className='nb';n.innerHTML=`<div class="in">${bildH(t.p)}<div class="bd"><h2>${esc(t.n||t.s)}</h2><div class="sci">${t.n?esc(t.s):'Kein deutscher Name bekannt'}</div></div></div>`;ov.insertBefore(n,$('#ovx'));zug.el=n}}
  zug.x=x;const y=zug.t?x:zaeh(x,w);sb.style.transform=x?`translateX(${y}px)`:'';if(zug.el)zug.el.style.transform=`translateX(${y+r*w}px)`}
function zugLos(x,v,ok){const w=ov.clientWidth;if(!zug||!x)return zugWeg();if(zug.rand){if(ok&&x+auslauf(v)>w/2)return zuSteckbrief();zug.f=feder(x,v,0,zugSetz,zugWeg);return}
  const p=x+auslauf(v),r=zug.r,hin=ok&&zug.t&&Math.sign(p)===-r&&Math.abs(p)>w/2;
  zug.f=feder(x,v,hin?-r*w:0,zugSetz,()=>{const t=hin&&DT&&nachbar(r);zugWeg();if(t)blaettern(r,true)})}
ziehen(ov,e=>{if(!DT||sb.getAnimations().length)return null;const x0=zug?(zug.f?zug.f.halt():zug.x||0):0;if(!zug&&e.clientX<22)zug={rand:1};if(!zug&&DL.length<2)return null;return{x0,setz:zugSetz,los:zugLos}});
$('#ovx').onclick=zuSteckbrief;
/* Ist der Name aus dem Bild gescrollt, steht er in einer Leiste neben dem × */
function namensleiste(){const h=sb.querySelector('h2');$('#ovT').classList.toggle('on',!zug&&ov.classList.contains('on')&&!!h&&h.getBoundingClientRect().bottom<ov.getBoundingClientRect().top+54)}
sb.addEventListener('scroll',namensleiste,{passive:true});

/* ==================== Reiter Arten ==================== */
let artOrt='W',artAb=null;
function zeigeArten(){const p=$('#pgArten');if(!p.dataset.da){p.dataset.da=1;p.innerHTML=`<div class="stk"><div class="zeile"><input type="search" id="aQ" maxlength="60" autocomplete="off" placeholder="Suchen" aria-label="Tier suchen"><select id="aO" aria-label="Erdteil oder Ozean"></select></div></div><div class="spalten" id="aE"></div>`;
    let t;$('#aQ').oninput=e=>{clearTimeout(t);t=setTimeout(()=>tierSuche(e.target.value),350)};
    geoDa.then(()=>{$('#aO').innerHTML=`<option value="W">Ganze Erde</option><optgroup label="Kontinente">${GEO.k.map(k=>`<option value="${k.id}">${esc(k.n)}</option>`).join('')}</optgroup><optgroup label="Ozeane">${GEO.o.map(k=>`<option value="${k.id}">${esc(k.n)}</option>`).join('')}</optgroup>`;$('#aO').value=artOrt});
    $('#aO').onchange=e=>{artOrt=e.target.value;$('#aQ').value='';uebersicht()};
    $('#aE').onclick=e=>{const b=e.target.closest('.li');if(!b)return;const r=b.getBoundingClientRect(),v={x:r.left+40,y:r.top+30};if(b.dataset.g)oeffneListe(ORT[artOrt],v,b.dataset.g);else if(b.dataset.id){const t=suchT.find(x=>x.id===+b.dataset.id);if(t)steckbrief(t,b,suchT)}}}
  if(!normS($('#aQ').value))uebersicht()}
async function uebersicht(){const o=ORT[artOrt]||ERDE;if(artAb)artAb.abort();const ab=artAb=new AbortController(),z=zahlen(o)||{},bi=z.bild||{},n=z.n||{},gs=gruppen(o);setzeOrt(o);
  $('#aE').innerHTML=gs.map(g=>`<button class="li" data-g="${g[0]}"><span class="vb" id="ab-${g[0]}">${bi[g[0]]&&okImg(bi[g[0]])?`<img src="${esc(bi[g[0]])}" alt="">`:ic('pfote')}</span><span class="t"><b>${esc(g[1])}</b><span id="an-${g[0]}">${n[g[0]]!=null&&genau(o)?zahl(n[g[0]])+' Arten':genau(o)?'wird gezählt …':'Liste öffnen'}</span></span><svg class="ic pf" viewBox="0 0 24 24">${IC.weiter}</svg></button>`).join('')+`<p class="klein" style="margin-top:14px">Gezählt werden Arten mit mindestens einer bestätigten Beobachtung. Wirklich leben dort meist mehr, vor allem bei Insekten und Meerestieren.</p>`;
  const q=orteQ(o)[0];
  for(const g of gs){if(n[g[0]]!=null&&bi[g[0]])continue;if(!genau(o)&&bi[g[0]])continue;
    json(url(o,g,'&per_page=5',q),ab.signal).then(d=>{if(ab.signal.aborted)return;const t=(d.results||[]).map(x=>cleanT(x.taxon,x.count)).find(t=>t&&t.p),c=int(d.total_results,0,1e7),zz=zahlen(o)||{},p=t?t.p.replace('/medium.','/square.'):'';merkZahl(o,{n:genau(o)?{...(zz.n||{}),[g[0]]:c}:{},bild:{...(zz.bild||{}),...(p?{[g[0]]:p}:{})}});
      const a=$('#an-'+g[0]),b=$('#ab-'+g[0]);if(a&&genau(o))a.textContent=zahl(c)+' Arten';if(b&&p&&okImg(p))b.innerHTML=`<img src="${esc(p)}" alt="">`}).catch(e=>{const a=$('#an-'+g[0]);if(a&&e.name!=='AbortError')a.textContent=navigator.onLine?'Anzahl gerade nicht abrufbar':'Offline, Anzahl nicht abrufbar'})}}
let suchT=[],suchAb=null;
async function tierSuche(q){q=q.trim();if(suchAb)suchAb.abort();if(normS(q).length<2)return uebersicht();if(artAb)artAb.abort();const ab=suchAb=new AbortController();$('#aE').innerHTML='<div class="mehr"><span class="spin"></span></div>';
  try{const d=await json(`${INAT}taxa/autocomplete?locale=de&taxon_id=1&is_active=true&rank=species&per_page=30&q=${encodeURIComponent(q)}`,ab.signal);if(ab.signal.aborted)return;suchT=(d.results||[]).filter(t=>(t.ancestor_ids||[]).includes(1)).map(t=>cleanT(t,t.observations_count)).filter(Boolean);
    $('#aE').innerHTML=suchT.length?`<div class="sum">${suchT.length} ${suchT.length===1?'Art':'Arten'} gefunden</div>`+suchT.map(zeileT).join(''):`<div class="empty">${ic('pfote')}<b>Kein Tier gefunden</b>Prüfe die Schreibweise oder suche mit dem wissenschaftlichen Namen.</div>`}
  catch(e){if(e.name!=='AbortError')$('#aE').innerHTML=`<div class="empty">${ic('netz')}<b>Suche nicht möglich</b>${navigator.onLine?'Die Artendatenbank antwortet gerade nicht. Versuch es gleich noch einmal.':'Du bist offline. Die Suche braucht Internet.'}</div>`}}
const zeileT=t=>`<button class="li" data-id="${t.id}"><span class="vb">${t.p&&okImg(t.p)?`<img src="${esc(t.p.replace('/medium.','/square.'))}" alt="" loading="lazy">`:ic('pfote')}</span><span class="t"><b>${esc(t.n||t.s)}</b><i>${esc(t.n?t.s:'kein deutscher Name')}</i></span>${S.items[t.id]?`<svg class="ic pf" viewBox="0 0 24 24" style="color:var(--acc);width:20px;height:20px">${IC.haken}</svg>`:`<svg class="ic pf" viewBox="0 0 24 24">${IC.weiter}</svg>`}</button>`;

/* ==================== Reiter Gesehen ==================== */
let gesAnsicht='tiere';
function zeigeGesehen(){const p=$('#pgGesehen'),I=S.items,ids=Object.keys(I),y=p.scrollTop;
  let h=`<div class="stk"><div class="seg" id="gS" role="group" aria-label="Ansicht"><button data-v="tiere" class="${gesAnsicht==='tiere'?'on':''}">Tiere</button><button data-v="laender" class="${gesAnsicht==='laender'?'on':''}">Länder</button></div></div><div class="spalten">`;
  if(!ids.length)h+=`<div class="empty">${ic('haken')}<b>Noch kein Tier abgehakt</b>Tippe in einer Artenliste auf den Kreis oben rechts im Bild, wenn du ein Tier selbst gesehen hast.<br><button class="ib acc" id="gLos">Tiere in meiner Nähe</button></div>`;
  else if(gesAnsicht==='tiere'){for(const g of [...new Set([...LAND,...MEER].map(g=>g[0]))]){const l=ids.filter(i=>I[i].g===g).sort((a,b)=>ABC(I[a].n||I[a].s,I[b].n||I[b].s));if(!l.length)continue;h+=`<h2 class="sec">${esc(GN[g])} <span class="klein">${l.length}</span></h2>`+l.map(i=>{const x=I[i],o=ORT[x.a]||ORT[x.c],l=ORT[x.c],wo=o&&l&&o!==l?o.n+', '+l.n:(l||o||{}).n;return`<button class="li" data-id="${i}"><span class="vb">${x.p?`<img src="${esc(x.p.replace('/medium.','/square.'))}" alt="" loading="lazy">`:ic('pfote')}</span><span class="t"><b>${esc(x.n||x.s)}</b><span>${esc([wo,x.at&&tagText(x.at)].filter(Boolean).join(' · ')||x.s)}</span></span><svg class="ic pf" viewBox="0 0 24 24">${IC.weiter}</svg></button>`}).join('')}}
  else{const c={};ids.forEach(i=>{const k=I[i].c;if(ORT[k])c[k]=(c[k]||0)+1});const l=Object.keys(c).sort((a,b)=>c[b]-c[a]),ohne=ids.filter(i=>!ORT[I[i].c]).length;
    h+=l.map(k=>{const z=zahlen(ORT[k]),g=z&&z.ges;return`<button class="li" data-l="${k}"><span class="vb">${ic('welt')}</span><span class="t"><b>${esc(ORT[k].n)}</b><span>${g?`${zahl(c[k])} von ${zahl(g)} Arten`:`${zahl(c[k])} gesehen`}</span>${g?`<span class="pbx"><i style="width:${Math.max(1.5,Math.min(100,c[k]/g*100))}%"></i></span>`:''}</span><span class="w">${g?prozent(c[k],g):''}</span></button>`}).join('');if(ohne)h+=`<p class="klein" style="margin-top:12px">${ohne} ${ohne===1?'Tier hat':'Tiere haben'} noch kein Land. Du kannst es im Steckbrief eintragen.</p>`;
    l.filter(k=>!(zahlen(ORT[k])||{}).ges).slice(0,8).forEach(k=>ladeZahlen(ORT[k]).then(()=>{if(!p.hidden&&gesAnsicht==='laender'&&(zahlen(ORT[k])||{}).ges)zeigeGesehen()}).catch(()=>{}))}
  p.innerHTML=h+'</div>';p.scrollTop=y;$('#gS').onclick=e=>{const b=e.target.closest('button');if(b){gesAnsicht=b.dataset.v;p.scrollTop=0;zeigeGesehen();kopf()}};if($('#gLos'))$('#gLos').onclick=()=>tab('hier')}
$('#pgGesehen').addEventListener('click',e=>{const b=e.target.closest('.li');if(!b)return;if(b.dataset.l){const r=b.getBoundingClientRect();return oeffneListe(ORT[b.dataset.l],{x:r.left+30,y:r.top+30})}
  const I=S.items,al=$$('#pgGesehen .li[data-id]').map(x=>x.dataset.id).filter(i=>I[i]).map(i=>({id:+i,n:I[i].n,s:I[i].s,p:I[i].p,g:I[i].g,k:'',e:0,z:0}));steckbrief(al.find(x=>x.id===+b.dataset.id),b,al)});

/* ==================== Reiter Hier ==================== */
async function punktOrt(la,lo,name){await geoDa;await gebieteDa.catch(()=>{});const l=finde(GEO.l,lo,la),m=l?null:finde(GEO.m,lo,la)||finde(GEO.o,lo,la),g=finde(GEO.r,lo,la)||m;PUNKT={id:'P',n:name||(g?g.n:l?l.n:'Mein Standort'),la,lo,c:[lo,la],l:l?l.id:'',geb:g?g.id:l?l.id:''};LS.set('punkt',{la:+la.toFixed(2),lo:+lo.toFixed(2),n:name||''});return PUNKT}
function zeigeHier(){const p=$('#pgHier');p.innerHTML=`<div class="empty">${ic('ort')}<b>Welche Tiere leben hier?</b>Dafür braucht die App einmal deinen Standort. Er wird auf etwa einen Kilometer gerundet und nur für die Suche im Umkreis von 25 km an iNaturalist geschickt.<br><button class="ib acc" id="hGo">Standort verwenden</button><br><button class="ib" id="hOrt">Ort von Hand wählen</button><p class="err" id="hE"></p></div>`;$('#hGo').onclick=standort;$('#hOrt').onclick=ortSuche}
function standort(){const b=$('#hGo');if(!navigator.geolocation){$('#hE').textContent='Dieses Gerät gibt keinen Standort her. Wähle den Ort von Hand.';return}b.disabled=true;b.innerHTML='<span class="spin"></span>Standort wird bestimmt';
  navigator.geolocation.getCurrentPosition(async q=>{const o=await punktOrt(q.coords.latitude,q.coords.longitude);LS.set('gps',1);if(TAB==='hier')oeffneListe(o)},e=>{if(!$('#hE'))return;b.disabled=false;b.textContent='Standort verwenden';$('#hE').textContent=e.code===1?/iPhone|iPad/.test(navigator.userAgent)?'Der Zugriff ist gesperrt. Erlaube ihn in den Settings unter Privacy & Security, Location Services, Safari Websites. Oder wähle den Ort von Hand.':'Der Zugriff ist gesperrt. Erlaube den Standort in den Einstellungen deines Browsers oder wähle den Ort von Hand.':'Der Standort ließ sich nicht bestimmen. Versuch es draußen noch einmal oder wähle den Ort von Hand.'},{maximumAge:6e5,timeout:15000})}
async function oeffneHier(){const s=LS.get('punkt',null);if(s&&Number.isFinite(s.la)&&Number.isFinite(s.lo)&&Math.abs(s.la)<=90&&Math.abs(s.lo)<=180){const o=await punktOrt(s.la,s.lo,str(s.n,80));if(TAB!=='hier')return;oeffneListe(o);
    if(LS.get('gps',0)&&!s.n&&navigator.geolocation)navigator.geolocation.getCurrentPosition(async q=>{const w=Math.hypot(q.coords.latitude-s.la,(q.coords.longitude-s.lo)*Math.cos(s.la*RAD))*111;if(w<5)return;const n=await punktOrt(q.coords.latitude,q.coords.longitude);if(TAB==='hier'&&ov.hidden){oeffneListe(n);toast('Neuer Standort: '+n.n)}},()=>{},{maximumAge:6e5,timeout:10000})}
  else{$('#pgHier').hidden=false;zeigeHier();unten()}}
function ortSuche(){let t,ab;dialog('Ort wählen','Stadt oder Region',q=>{clearTimeout(t);if(ab)ab.abort();const E=$('#dlgE');if(normS(q).length<2){E.innerHTML='<button class="li" data-gps="1"><span class="vb">'+ic('ort')+'</span><span class="t"><b>Mein Standort</b><span>Per Ortung bestimmen</span></span></button>';return}
    t=setTimeout(async()=>{ab=new AbortController();E.innerHTML='<div class="mehr"><span class="spin"></span></div>';try{const d=await json(`${INAT}places/autocomplete?per_page=20&q=${encodeURIComponent(q)}`,ab.signal);const l=(d.results||[]).filter(x=>/^-?[\d.]+,-?[\d.]+$/.test(x.location||''));E.innerHTML=l.length?l.map(x=>`<button class="li" data-ll="${esc(x.location)}" data-n="${esc(str(x.name,60))}"><span class="vb">${ic('ort')}</span><span class="t"><b>${esc(x.name)}</b><span>${esc(x.display_name||'')}</span></span></button>`).join(''):'<div class="empty"><b>Kein Ort gefunden</b>Versuch es mit der nächsten größeren Stadt.</div>'}catch(e){if(e.name!=='AbortError')E.innerHTML='<div class="empty"><b>Suche nicht möglich</b>Prüfe deine Internetverbindung.</div>'}},350)},
  async b=>{zuDialog();if(b.dataset.gps){LS.del('punkt');lyL.hidden=true;$('#pgHier').hidden=false;zeigeHier();unten();standort();return}const[la,lo]=b.dataset.ll.split(',').map(Number);oeffneListe(await punktOrt(la,lo,b.dataset.n))})}

/* ==================== Dialog mit Suche ==================== */
let dlgVon=null;
function dialog(titel,ph,suche,wahl){dlgVon=document.activeElement;$('#dlgT').textContent=titel;const q=$('#dlgQ');q.value='';q.placeholder=ph;q.setAttribute('aria-label',ph);q.oninput=()=>suche(q.value);$('#dlgE').onclick=e=>{const b=e.target.closest('.li');if(b)wahl(b)};$('#dlg').hidden=false;$('#dlgE').scrollTop=0;suche('');if(matchMedia('(pointer:fine)').matches)q.focus()}
function zuDialog(){$('#dlg').hidden=true;if(dlgVon&&dlgVon.isConnected)dlgVon.focus({preventScroll:true})}
$('#dlg').addEventListener('click',e=>{if(e.target===$('#dlg')||e.target.closest('[data-close]'))zuDialog()});
$('#bOrt').onclick=async()=>{await geoDa;if(TAB==='hier')return ortSuche();const art={k:'Kontinent',l:'Land',o:'Ozean',r:'Naturgebiet',m:'Meer'};const zeile=f=>`<button class="li" data-id="${f.id}"><span class="vb">${ic('welt')}</span><span class="t"><b>${esc(f.n)}</b><span>${f.art?art[f.art]+(f.l&&ORT[f.l]?' in '+esc(ORT[f.l].n):''):'Alle Tiere der Welt'}</span></span></button>`;
  dialog('Ort wählen','Land, Naturgebiet oder Meer',q=>{q=normS(q);let l;if(!q){const z=[].concat(LS.get('zuletzt',[])).map(i=>ORT[i]).filter(Boolean);l=[...z,ERDE,...GEO.k,...GEO.o].filter((x,i,a)=>a.indexOf(x)===i)}else l=[...GEO.k,...GEO.l,...GEO.o,...nachGroesse('r'),...nachGroesse('m')].filter(f=>normS(f.n).includes(q)).sort((a,b)=>normS(b.n).startsWith(q)-normS(a.n).startsWith(q)).slice(0,60);
    $('#dlgE').innerHTML=l.length?l.map(zeile).join(''):'<div class="empty"><b>Kein Ort gefunden</b>Städte und Ballungsräume sind nicht eingezeichnet, nur Länder, Naturgebiete und Meere.</div>'},
  b=>{const f=ORT[b.dataset.id];if(!f)return;zuDialog();LS.set('zuletzt',[f.id,...[].concat(LS.get('zuletzt',[])).filter(i=>i!==f.id)].slice(0,5));tab('kugel',true);setzeOrt(f);fliegeZu(f)})};

/* ==================== Ebenen und Leiste ==================== */
let TAB='kugel';const SEITE={arten:$('#pgArten'),gesehen:$('#pgGesehen'),hier:$('#pgHier'),opt:$('#pgOpt')};
function oben(){if(!$('#dlg').hidden)return'dialog';if(!ov.hidden)return'steckbrief';if(!lyL.hidden)return'liste';for(const k in SEITE)if(!SEITE[k].hidden)return k;return null}
function zeigeEbene(el,von){el.hidden=false;if(von){const r=$('#top').offsetHeight;el.style.setProperty('--ox',von.x+'px');el.style.setProperty('--oy',(von.y-r)+'px');el.classList.remove('auf');void el.offsetWidth;el.classList.add('auf');setTimeout(()=>el.classList.remove('auf'),450)}unten()}
function unten(){$$('.tb').forEach(b=>{const an=b.dataset.t===TAB;b.classList.toggle('on',an);an?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});const on=$('.tb.on:not(.kugel)'),i=$('.tbi');if(!on)i.style.opacity=0;else{const a=$('.tabbar').getBoundingClientRect(),r=on.getBoundingClientRect();i.style.opacity=1;i.style.setProperty('--l',r.left-a.left+2+'px');i.style.setProperty('--r',a.right-r.right+2+'px')}kopf();topKnopf()}
function zuListe(){if(LI&&LI.ab)LI.ab.abort();LI=null;lyL.hidden=true;lyL.innerHTML=''}
function tab(t,still){if(t===TAB&&!still){if(t==='kugel'){if(oben())zuListe();else{auswahl=null;setzeOrt(ERDE);fliege(V.lon,Math.max(-35,Math.min(40,V.lat)),fitR())}unten();return}return zurueck()}
  if(!ov.hidden){zugWeg();ov.hidden=true;sb.innerHTML='';DT=null}zuListe();for(const k in SEITE)SEITE[k].hidden=k!==t||k==='hier';TAB=t;
  if(t==='kugel'){if(A.id==='P'){const o=ORT[A.geb]||ERDE;setzeOrt(ERDE);fliege(PUNKT.lo,PUNKT.la,33/RAD)}malen()}if(t==='arten'){if(A.id==='W'||'KO'.includes(A.id[0]))artOrt=A.id;zeigeArten();if($('#aO').options.length)$('#aO').value=artOrt}if(t==='gesehen')zeigeGesehen();if(t==='opt')zeigeOpt();if(t==='hier')oeffneHier();unten()}
function zurueck(){const t=oben();if(!t)return;haptic(8);if(t==='dialog')zuDialog();else if(t==='steckbrief')zuSteckbrief();else if(t==='liste'){zuListe();if(TAB==='hier')tab('kugel',true);else{if(TAB==='arten')setzeOrt(ORT[artOrt]);if(TAB==='gesehen')zeigeGesehen();unten()}}else tab('kugel',true);malen()}
$('.tabbar').onclick=e=>{const b=e.target.closest('.tb');if(b)tab(b.dataset.t)};
$('#kArt').onclick=()=>{if(oben()==='liste')return zurueck();const r=$('#kArt').getBoundingClientRect();oeffneListe(kopfOrt(),{x:r.left+40,y:r.bottom})};
const zuGesehen=v=>{if(TAB==='gesehen'&&gesAnsicht===v&&oben()==='gesehen')return zurueck();gesAnsicht=v;tab('gesehen',true)};$('#kGes').onclick=()=>zuGesehen('tiere');$('#kLand').onclick=()=>zuGesehen('laender');
addEventListener('keydown',e=>{if(e.key==='Escape')zurueck();else if(oben()==='steckbrief'&&e.target.tagName!=='SELECT'){if(e.key==='ArrowRight')blaettern(1);if(e.key==='ArrowLeft')blaettern(-1)}
  if(e.key==='Tab'){const m=!$('#dlg').hidden?$('#dlg'):!ov.hidden?ov:null;if(!m)return;const f=[...m.querySelectorAll('button:not(:disabled),input,select,a[href]')].filter(x=>x.offsetParent);if(!f.length)return;const i=f.indexOf(document.activeElement);if(i<0||(e.shiftKey&&i===0)||(!e.shiftKey&&i===f.length-1)){e.preventDefault();f[e.shiftKey?f.length-1:0].focus()}}});
/* Vom linken Rand ziehen geht eine Ebene zurück, die Ebene folgt dem Finger */
$$('.ly').forEach(l=>{let f=null,x=0;const setz=n=>{x=Math.max(0,n);l.style.transform=x?`translateX(${x}px)`:'';l.style.boxShadow=x?'-12px 0 30px #0009':''},ruhe=()=>{f=null;setz(0)};
  ziehen(l,e=>{if(f){f.halt();f=null}else if(e.clientX>=22)return null;return{x0:x,setz,los(a,v,ok){if(!a)return ruhe();const w=l.clientWidth;if(ok&&a+auslauf(v)>w/2)f=feder(a,v,w,setz,()=>{ruhe();if(!l.hidden&&ebene()===l&&ov.hidden&&$('#dlg').hidden)zurueck()});else f=feder(a,v,0,setz,ruhe)}}})});
{const d=$('#dlg'),bx=d.querySelector('.bx'),setz=x=>bx.style.transform=x>0?`translateX(${x}px)`:'';ziehen(d,e=>e.clientX<22?{x0:0,setz,los(a,v,ok){if(ok&&a+auslauf(v)>d.clientWidth/2){setz(0);zuDialog()}else feder(a,v,0,setz)}}:null)}
const ebene=()=>!lyL.hidden?lyL:Object.values(SEITE).find(x=>!x.hidden);
function topKnopf(){const e=ebene();$('#totop').classList.toggle('on',!!e&&ov.hidden&&e.scrollTop>700)}
$$('.ly').forEach(l=>l.addEventListener('scroll',topKnopf,{passive:true}));$('#totop').onclick=()=>{const e=ebene();if(e)e.scrollTo({top:0,behavior:ruhig.matches?'auto':'smooth'})};
['gesturestart','gesturechange'].forEach(ev=>document.addEventListener(ev,e=>e.preventDefault(),{passive:false}));

/* ==================== Sync über GitHub (Zweig "sync", Datei state.json) ==================== */
const BR='sync',okUser=u=>/^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(u||''),okRepo=r=>/^[\w.-]{1,100}$/.test(r||''),okTok=t=>/^github_pat_[A-Za-z0-9_]{20,250}$/.test(t||'');
const verbunden=()=>okUser(CFG.user)&&okRepo(CFG.repo)&&okTok(CFG.tok);
let syncS=['','Nicht verbunden. Deine Liste liegt nur auf diesem Gerät.'];
function syncUI(c,t){if(!verbunden())return;syncS=[c,t];const e=$('#oStat');if(e){e.className='stat '+c;e.lastElementChild.textContent=t}}
const ghErr=s=>s===401?'Schlüssel ungültig oder abgelaufen. Erstelle einen neuen.':s===403?'Dem Schlüssel fehlt das Recht „Contents: Read and write“.':s===404?'Repository nicht gefunden. Prüfe Name und Schlüssel.':'GitHub-Fehler '+s;
const wirf=s=>{throw Object.assign(new Error(ghErr(s)),{status:s})};
async function gh(p,o={}){const r=await hole(`https://api.github.com/repos/${CFG.user}/${CFG.repo}${p}`,{cache:'no-store',...o,headers:{Authorization:'Bearer '+CFG.tok,Accept:'application/vnd.github+json'}});let j=null;try{j=await r.json()}catch(e){}return{ok:r.ok,status:r.status,j}}
const b64e=s=>{let o='';for(const b of new TextEncoder().encode(s))o+=String.fromCharCode(b);return btoa(o)},b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g,'')),c=>c.charCodeAt(0)));
async function zweig(){const b=await gh('/branches/'+BR);if(b.ok)return;if(b.status!==404)wirf(b.status);const r=await gh('');if(!r.ok)wirf(r.status);const f=await gh('/git/ref/heads/'+encodeURIComponent(r.j.default_branch));if(!f.ok)wirf(f.status);const n=await gh('/git/refs',{method:'POST',body:JSON.stringify({ref:'refs/heads/'+BR,sha:f.j.object.sha})});if(!n.ok&&n.status!==422)wirf(n.status)}
async function lies(){const r=await gh(`/contents/state.json?ref=${BR}`);if(r.status===404)return null;if(!r.ok)wirf(r.status);let c=r.j.content;if(!c){const b=await gh('/git/blobs/'+r.j.sha);if(!b.ok)wirf(b.status);c=b.j.content}let d=null;try{d=JSON.parse(b64d(c))}catch(e){}
  if(!d||typeof d!=='object'||!d.items||typeof d.items!=='object'||Array.isArray(d.items))throw Object.assign(new Error('Die Liste bei GitHub ist beschädigt. Deine Liste auf diesem Gerät ist unverändert.'),{kaputt:true});return{sha:r.j.sha,data:d}}
async function schreib(){const r=await gh('/contents/state.json',{method:'PUT',body:JSON.stringify({message:'Gesehene Tiere aktualisiert',branch:BR,content:b64e(JSON.stringify(S)),...(sha?{sha}:{})})});if(!r.ok)wirf(r.status);sha=r.j.content.sha}
function merge(rem,eigene){const m=cleanS(rem);for(const id of eigene){if(S.items[id])m.items[id]=S.items[id];else delete m.items[id]}S=m}
/* Laden und Speichern laufen immer nacheinander, sonst überschreibt ein alter Stand einen frischen Haken */
let pushT,kette=Promise.resolve(),pullWartet=false,pushWartet=false,kaputt=false;
const nacheinander=f=>kette=kette.then(f).catch(()=>{});
function schedulePush(){if(!verbunden())return;syncUI('busy','Änderung wird gleich gespeichert …');clearTimeout(pushT);pushT=setTimeout(pushState,1500)}
const neuZeichnen=()=>{kopf();if(!$('#pgGesehen').hidden)zeigeGesehen();$$('.tk').forEach(k=>{const an=!!S.items[k.dataset.id],b=k.querySelector('.chk');if(b){b.classList.toggle('on',an);b.setAttribute('aria-pressed',an)}})};
function pullState(erst){if(!verbunden())return;if(erst)Object.keys(S.items).forEach(i=>dirty.add(i));if(pullWartet)return;pullWartet=true;return nacheinander(()=>{pullWartet=false;return laden()})}
function pushState(){if(!verbunden()||pushWartet)return;pushWartet=true;return nacheinander(()=>{pushWartet=false;return dirty.size?senden():null})}
function syncFehler(e,vor=''){const neu=e.kaputt&&!kaputt;kaputt=!!e.kaputt;syncUI('err',e.status||e.kaputt?vor+e.message:'Keine Verbindung zu GitHub. Änderungen bleiben auf diesem Gerät.');if(neu){toast('Abgleich angehalten, siehe Optionen. Deine Liste auf diesem Gerät ist unverändert.',7000);if(!$('#pgOpt').hidden)zeigeOpt()}}
async function laden(){if(!verbunden())return;syncUI('busy','Wird geladen …');try{await zweig();const f=await lies();kaputt=false;if(f){sha=f.sha;merge(f.data,dirty);saveLocal();neuZeichnen()}else{sha=null;Object.keys(S.items).forEach(i=>dirty.add(i))}if(dirty.size||!f)await senden();else syncUI('ok','Synchronisiert')}catch(e){syncFehler(e)}}
async function senden(){if(!verbunden())return;unterwegs=new Set(dirty);dirty.clear();syncUI('busy','Wird gespeichert …');
  try{for(let t=0;;t++){try{await schreib();unterwegs=new Set();kaputt=false;syncUI('ok','Synchronisiert');saveLocal();break}catch(e){if((e.status!==409&&e.status!==422)||t>=2)throw e;const f=await lies();sha=f?f.sha:null;if(f){merge(f.data,new Set([...unterwegs,...dirty]));neuZeichnen()}}}}
  catch(e){unterwegs.forEach(i=>dirty.add(i));unterwegs=new Set();saveLocal();syncFehler(e,'Nicht gespeichert: ')}}
/* Nur auf ausdrücklichen Wunsch: beschädigte Datei bei GitHub durch die Liste dieses Geräts ersetzen */
const ersetzeKaputt=()=>nacheinander(async()=>{try{const r=await gh(`/contents/state.json?ref=${BR}`);if(!r.ok)wirf(r.status);sha=r.j.sha;Object.keys(S.items).forEach(i=>dirty.add(i));await senden();if(!$('#pgOpt').hidden)zeigeOpt()}catch(e){syncFehler(e)}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;groesse();if(verbunden())pullState();if(navigator.serviceWorker)navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});

/* ==================== Optionen ==================== */
function zeigeOpt(){const p=$('#pgOpt'),v=verbunden();p.innerHTML=`<div class="lh"><h2>Optionen</h2><button class="xb" id="oX" aria-label="Schließen">${ic('x')}</button></div>
<h3 class="glab">Abgleich zwischen Handy und PC</h3><div class="grp"><div class="stat ${syncS[0]}" id="oStat"><i></i><span>${esc(syncS[1])}</span></div>${v&&kaputt?'<div class="btns"><button class="ib danger" id="oKap"><span>Halten: Mit dieser Liste ersetzen</span></button></div><p class="klein" style="margin-top:8px">Speichert die Liste dieses Geräts bei GitHub. Nimm dafür das Gerät mit der vollständigsten Liste.</p>':''}
<details><summary>${v?'Verbindung ändern':'Einrichten'}</summary><ol><li>Öffne <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub: neuer Schlüssel</a>.</li><li>Repository access: „Only select repositories“ und dort <b>tierwelt-daten</b> wählen.</li><li>Permissions: „Contents“ auf „Read and write“ stellen.</li><li>„Generate token“ antippen, kopieren und hier einfügen.</li></ol>
<label class="f" for="ghUser">GitHub-Benutzer</label><input id="ghUser" maxlength="39" autocomplete="off" autocapitalize="off" value="${esc(CFG.user||'BenediktCohaupt')}"><label class="f" for="ghRepo">Repository</label><input id="ghRepo" maxlength="100" autocomplete="off" autocapitalize="off" value="${esc(CFG.repo||'tierwelt-daten')}"><label class="f" for="ghTok">Zugangsschlüssel (beginnt mit github_pat_)</label><input id="ghTok" type="password" maxlength="255" autocomplete="off" placeholder="${v?'gespeichert, zum Ändern neu einfügen':'github_pat_…'}"><p class="err" id="ghE" role="alert"></p><div class="btns"><button class="ib acc" id="oVerb">Verbinden</button></div></details>${v?'<div class="btns"><button class="ib danger" id="oTrenn"><span>Halten: Trennen</span></button></div><p class="klein" style="margin-top:8px">Deine Liste bleibt auf diesem Gerät und bei GitHub erhalten.</p>':''}</div>
<h3 class="glab">Weltkugel</h3><div class="grp"><label class="sw"><span>Scharfe Satellitenbilder<small>Lädt beim Heranzoomen Bilder der NASA nach. Aus spart mobile Daten.</small></span><input type="checkbox" id="oHd" ${OPT.hd?'checked':''}></label></div>
<h3 class="glab">Deine Daten</h3><div class="grp">${voll?'<p class="err" role="alert">Der Speicher dieses Browsers ist voll. Neue Haken sind auf diesem Gerät nicht dauerhaft gespeichert.</p>':''}<details><summary>Datensicherung</summary><div class="btns" style="margin-top:0"><button class="ib" id="oKop">Kopieren</button><button class="ib" id="oEin">Einfügen</button></div><div id="oSi" hidden><label class="f" for="oTx">Sicherung hier einfügen</label><textarea id="oTx" rows="4" maxlength="5000000"></textarea><p class="err" id="oTe" role="alert"></p><div class="btns"><button class="ib danger" id="oUeb"><span>Halten: Übernehmen</span></button></div><p class="klein" style="margin-top:8px">Ersetzt deine jetzige Liste.</p></div></details>
<details><summary>Quellen und Technik</summary><p class="klein lesen"><b>Arten, Fotos, Beobachtungen:</b> iNaturalist, nur bestätigte Beobachtungen wild lebender Tiere. Die Fotografen stehen am Bild.<br><b>Steckbriefe:</b> deutsche Wikipedia (CC BY-SA 4.0), Maße und Schutzstatus aus Wikidata.<br><b>Satellitenbild:</b> NASA Blue Marble über NASA GIBS.<br><b>Länder, Meere, Naturgebiete:</b> Natural Earth.<br><b>Naturräume in Deutschland:</b> Waldökologische Naturräume 2020, © Thünen-Institut 2026, Datenlizenz Deutschland Namensnennung 2.0, vereinfacht.</p><p class="klein">Naturgebiete und Meere fragt die App über mehrere Rechtecke ab, die den Umriss annähern. Am Rand können deshalb einzelne Arten fehlen oder zu viel sein.</p><p class="klein">Version ${VERSION}</p></details></div>
<h3 class="glab">Löschen</h3><div class="grp"><button class="ib danger" id="oLoe" style="width:100%"><span>Halten: Alle gesehenen Tiere löschen</span></button><p class="klein" style="margin:8px 0 0">Leert deine Liste${v?' auch im Abgleich':''}. Direkt danach kannst du es noch rückgängig machen.</p></div>`;
  $('#oX').onclick=()=>zurueck();$('#oHd').onchange=e=>{OPT.hd=e.target.checked?1:0;LS.set('opt',OPT);malen()};
  $('#oVerb').onclick=()=>{const u=$('#ghUser').value.trim(),r=$('#ghRepo').value.trim(),t=$('#ghTok').value.trim()||CFG.tok||'',f=!okUser(u)?'Prüfe den GitHub-Benutzernamen.':!okRepo(r)?'Prüfe den Namen des Repositorys.':!okTok(t)?'Füge den Schlüssel vollständig ein. Er beginnt mit github_pat_.':'';$('#ghE').textContent=f;if(f)return;CFG={user:u,repo:r,tok:t};LS.set('cfg',CFG);sha=null;zeigeOpt();pullState(true)};
  if($('#oKap'))holdBtn($('#oKap'),'Zum Ersetzen eine Sekunde gedrückt halten',ersetzeKaputt);
  if($('#oTrenn'))holdBtn($('#oTrenn'),'Zum Trennen eine Sekunde gedrückt halten',()=>{CFG={};LS.del('cfg');sha=null;kaputt=false;syncS=['','Nicht verbunden. Deine Liste liegt nur auf diesem Gerät.'];zeigeOpt();toast('Verbindung getrennt')});
  $('#oKop').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(S));toast('Sicherung kopiert. Füge sie zum Beispiel in eine Notiz ein.')}catch(e){$('#oSi').hidden=false;$('#oTx').value=JSON.stringify(S);$('#oTx').select();toast('Bitte den markierten Text kopieren')}};
  $('#oEin').onclick=()=>{$('#oSi').hidden=false;$('#oTx').focus()};
  holdBtn($('#oUeb'),'Zum Übernehmen eine Sekunde gedrückt halten',()=>{let n;try{n=JSON.parse($('#oTx').value)}catch(e){}if(!n||typeof n.items!=='object'||!n.items){$('#oTe').textContent='Das ist keine Tierwelt-Sicherung. Kopiere den ganzen Text, von { bis }.';return}const alt=S;ersetze(cleanS(n));zeigeOpt();toastAct(`${zahl(Object.keys(S.items).length)} Tiere übernommen`,'Rückgängig',()=>ersetze(alt))});
  holdBtn($('#oLoe'),'Zum Löschen eine Sekunde gedrückt halten',()=>{const alt=S;ersetze(cleanS({}));toastAct('Alle gesehenen Tiere gelöscht','Rückgängig',()=>ersetze(alt))})}
function ersetze(n){Object.keys(S.items).concat(Object.keys(n.items)).forEach(i=>dirty.add(i));S=n;saveLocal();neuZeichnen();schedulePush()}

/* ==================== Start ==================== */
function fixH(){document.documentElement.style.setProperty('--app-h',(document.documentElement.clientHeight||innerHeight)+'px');document.documentElement.style.setProperty('--hdr',$('#top').offsetHeight+'px');groesse();unten()}
let glDa=false;try{glDa=glStart()}catch(e){gl=null}
kopf();fixH();addEventListener('resize',fixH);addEventListener('orientationchange',()=>setTimeout(fixH,300));setTimeout(fixH,400);
addEventListener('online',()=>{malen();detailsBald();if(verbunden())pullState()});
geoDa.then(()=>{malen();const o=ORT[LS.get('ort','W')];if(o&&o!==ERDE&&A===ERDE&&!oben()){setzeOrt(o);fliegeZu(o)}else ladeZahlen(A).then(kopf).catch(()=>{});kopf()}).catch(()=>toast('Die Kartendaten konnten nicht geladen werden. Prüfe deine Verbindung und öffne die App neu.',7000));
if(verbunden()){syncUI('busy','Wird geladen …');pullState()}
if('serviceWorker' in navigator)addEventListener('load',()=>{const war=!!navigator.serviceWorker.controller;let neuG=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(war&&!neuG&&!oben()){neuG=true;location.reload()}});navigator.serviceWorker.register('sw.js').catch(()=>{})});
}
