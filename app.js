{
const $=s=>document.querySelector(s), raiz=document.documentElement;
const traer=u=>fetch(u,{cache:'no-cache'}); // pregunta siempre si el archivo cambió, para no mezclar fichas viejas y nuevas
const quieto=matchMedia('(prefers-reduced-motion:reduce)');
let T; // textos del portal en el idioma elegido (textos.js)
let idioma='es',nombres='en',familias={},sitio=null,indice=[],esp=null,paso=0,reloj=0,trazos=[],ramas=[],activa=null,enLista=false,enPortada=false,abierto=false; // abierto: el panel muestra todo. enPortada: se ve la bienvenida. enLista: se ve "Todas las especies" y no una ficha. activa: {i: rama elegida, hoy: si está en su nombre actual}

// Los datos entran siempre como texto; *así* se pone en cursiva.
const el=(t,c,...h)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...h.filter(x=>x!=null));return e};
const rico=s=>s.split('*').map((x,i)=>i%2?el('i','',x):x);
// Un texto de la ficha es una cadena (español) o {es,en,pt}; si falta la traducción, queda el español.
const tr=v=>v&&typeof v==='object'?v[idioma]??v.es:v;
const fecha=a=>/^antes de /.test(a)?T.antesDe+' '+a.slice(9):T.siglo(a);
const svg=(t,a,txt)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);if(txt)e.textContent=txt;return e};

/* ---------- Nombre: las letras compartidas viajan, el resto entra o sale ---------- */
function comunes(a,b){ // subsecuencia común más larga
  const m=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
  for(let i=a.length;i--;)for(let j=b.length;j--;)m[i][j]=a[i].toLowerCase()===b[j].toLowerCase()?m[i+1][j+1]+1:Math.max(m[i+1][j],m[i][j+1]);
  const r=new Map();let i=0,j=0;
  while(i<a.length&&j<b.length)if(a[i].toLowerCase()===b[j].toLowerCase())r.set(j++,i++);else m[i+1][j]>=m[i][j+1]?i++:j++;
  return r}
function ponerNombre(nombre,animar,h=$('#nombre')){
  h.classList.add('letras');if(h.dataset.n===nombre)return;
  h.dataset.n=nombre;h.setAttribute('aria-label',nombre);
  const pal=nombre.split(' ');
  pal.forEach((p,f)=>{
    let fila=h.children[f];if(!fila){fila=el('span','fila');fila.setAttribute('aria-hidden','true');h.append(fila)}
    fila.querySelectorAll('.sale').forEach(x=>x.remove());
    const viejas=[...fila.children],previo=viejas.map(x=>x.textContent).join('');
    if(previo===p)return;
    const x0=viejas.map(x=>x.offsetLeft),nuevas=[...p].map(c=>el('b','',c));
    if(!animar||!previo){fila.replaceChildren(...nuevas);return}
    const par=comunes(previo,p),usadas=new Set(par.values());
    fila.replaceChildren(...nuevas);
    const curva='cubic-bezier(.6,0,.2,1)';
    viejas.forEach((v,i)=>{if(usadas.has(i))return;v.className='sale';v.style.left=x0[i]+'px';fila.append(v);
      v.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-.45em)'}],{duration:320,delay:i*14,fill:'both',easing:'ease-in'}).onfinish=()=>v.remove()});
    nuevas.forEach((n,j)=>{par.has(j)
      ?n.animate([{transform:`translateX(${x0[par.get(j)]-n.offsetLeft}px)`},{transform:'none'}],{duration:760,delay:120,fill:'backwards',easing:curva})
      :n.animate([{opacity:0,transform:'translateY(.5em)'},{opacity:1,transform:'none'}],{duration:440,delay:380+j*24,fill:'backwards',easing:'ease-out'})});
  })}
/* ---------- Línea de tiempo: cada nombre es un carril ----------
   Trazo grueso: la especie de la ficha. Trazos finos: las otras especies de un split o un lump (campo "hermanas"). */
const corto=n=>{const p=n.split(' ');return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):n};
const raizDe=n=>n.split(' ').pop().replace(/(us|a|um|is|e)$/,'');
const mismaEspecie=(a,b)=>raizDe(a)===raizDe(b); // mismo epíteto, aunque cambie el género y la terminación
function armarRamas(C){ // a cada hermana, un tramo: nace en un split y termina en el borde o en un lump
  const ramas=[],abiertas=new Map();let previo=C[0].nombre;
  C.forEach((c,i)=>{
    if(c.hermanas&&c.tipo==='split'){
      const hoy=Object.fromEntries(Object.entries(c.hermanasHoy||{}).map(([a,b])=>[corto(a),b]));
      let n=c.hermanas.filter(x=>corto(x)!==corto(c.nombre));const sobran=n.length>8?n.length-7:0;
      if(sobran)n=[...n.slice(0,7),T.mas(sobran)];
      n.forEach((x,k)=>{const grupo=sobran>0&&k===7,r={n:grupo?x:corto(x),nombre:x,desde:i,hasta:null,hoy:hoy[corto(x)],antes:previo,grupo};ramas.push(r);abiertas.set(r.n,r)})}
    if(c.hermanas&&c.tipo==='lump') // c.nombre es otra especie solo si no es la propia, que en el mismo paso cambió de género
      new Map([...c.hermanas,...mismaEspecie(c.nombre,previo)?[]:[c.nombre]].filter(x=>corto(x)!==corto(previo)).map(x=>[corto(x),x])).forEach((nombre,x)=>{
        // la misma rama, aunque haya cambiado de género desde el split
        const [clave,r]=[...abiertas].find(([k])=>k===x)??[...abiertas].find(([k])=>raizDe(k)===raizDe(x))??[];if(r){r.hasta=i;abiertas.delete(clave)}else ramas.push({n:x,nombre,desde:null,hasta:i})});
    if(!c.paralelo)previo=c.nombre});
  return ramas}
// Un trazo tenue con todo el recorrido y otro encima que avanza; hitos = largo visible en cada paso
function trazar(s,d,clase,hitos,...marcas){const av=svg('path',{d,class:clase+' avance'}),f=svg('path',{d,class:clase+' fondo'}),total=svg('path',{d}).getTotalLength();
  s.append(f,av,...marcas);av.style.strokeDasharray=`${total} ${total+20}`;
  trazos.push({av,total,hitos:hitos(total),marcas});return[f,av]}
// Zona sensible de una rama: la línea y, encima, un botón que cubre su nombre
function tocable(s,ri,linea,d,caja){const r=ramas[ri],C=esp.cambios,toca=svg('path',{d,class:'toca'}),t=el('button','toque');
  t.type='button';t.dataset.rama=ri;t.style.cssText=caja;
  t.setAttribute('aria-label',r.grupo?T.verOtras(fecha(C[r.desde].anio)):(fichaDe(r)?T.irA:T.seguir)(r.nombre)+(r.hoy?`, ${T.hoy} ${r.hoy}`:''));
  toca.onclick=t.onclick=()=>tocarRama(ri);toca.onpointerenter=t.onpointerenter=()=>linea.classList.add('cerca');toca.onpointerleave=t.onpointerleave=()=>linea.classList.remove('cerca');
  s.append(toca);return t}
// Rama cuyo origen no está en la ficha: la línea entra esfumada, sin sugerir una fecha de inicio
function esfumar(s,lineas,id,x1,x2){const g=svg('linearGradient',{id,gradientUnits:'userSpaceOnUse',x1,x2,y1:0,y2:0});
  g.append(svg('stop',{offset:0,'stop-color':'currentColor','stop-opacity':0}),svg('stop',{offset:1,'stop-color':'currentColor'}));
  s.append(g);lineas.forEach(l=>l.style.stroke=`url(#${id})`)}
// Un cambio con respaldo se rotula según qué tan directa es la evidencia (campo "evidencia"); los demás, por su estado
const rotuloEstado=c=>c.estado==='respaldo'&&T.evidencia[c.evidencia]||T.estado[c.estado];
const claseEstado=c=>c.estado+(porOtras(c)?' posteriores':'');
const porOtras=c=>c.estado==='respaldo'&&c.evidencia==='posteriores';
// Punto de un cambio; yAnio: altura del año, igual para todos
function nodo(c,i,x,y,yAnio){const b=el('button','nodo '+claseEstado(c)),t=el('span','',...(/^antes de /.test(c.anio)?[el('small','',T.antesDe),c.anio.slice(9)]:[fecha(c.anio)]));b.type='button';
  b.style.left=x+'px';b.style.top=y+'px';t.style.top=(yAnio-y)+'px';
  b.setAttribute('aria-label',`${fecha(c.anio)}, ${c.nombre}. ${T.tipo[c.tipo]}. ${rotuloEstado(c)}`+(c.hermanas?`. ${T.hermanas[c.tipo]}: ${c.hermanas.map(n=>n+(c.hermanasHoy?.[n]?`, ${T.hoy} ${c.hermanasHoy[n]}`:'')).join(', ')}`:''));
  b.onclick=()=>{parar();ir(i)};b.append(t);return b}
// Los pasos son parejos, salvo donde el nombre de una rama no entra antes de su curva: ese tramo se ensancha y los demás ceden lugar
function repartir(dx,fin,izq){
  const n=Array(fin).fill(0),pide=g=>ramas.filter(r=>r.desde!=null&&r.hasta!=null).map(r=>[r.desde,r.hasta,anchoDe(r.n,true)*1.07+20+g]);
  let giro=Math.min(dx*.72,120);
  if(pide(giro).some(([a,b,p])=>p>(b-a)*dx)){giro=Math.min(giro,48);
    for(const [a,b,p] of pide(giro))if(p>(b-a)*dx)for(let i=a;i<b;i++)n[i]=Math.max(n[i],p/(b-a))}
  const libres=n.filter(x=>!x).length,resto=libres?Math.max(46,(dx*fin-n.reduce((s,x)=>s+x,0))/libres):0;
  if(libres&&resto<dx)giro=Math.min(giro,resto*.72);
  const w=n.map(x=>x||resto),k=dx*fin/(w.reduce((s,x)=>s+x,0)||1),xs=[izq];w.forEach(x=>xs.push(xs.at(-1)+x*k));
  return{giro,xs}}
const baja=matchMedia('(max-height:800px)');baja.addEventListener('change',()=>dibujarMapa()); // notebooks: carriles más juntos, para que entre todo
function dibujarMapa(){
  if(!esp)return;
  if(angosto.matches)return dibujarAngosto();
  centrar=$('#mapa').onscroll=null;$('#mapa svg').style.width='';
  const s=$('#mapa svg'),W=$('#mapa').clientWidth,C=esp.cambios,L=esp.carriles,fin=C.length-1,alto=W<620?46:abierto?(baja.matches?40:45):baja.matches?41:58,fino=W<620?34:29;
  // Las ramas sin carril propio van debajo. Las más breves quedan más cerca del tronco, así ninguna cruza a otra;
  // dos ramas que no coinciden en el tiempo comparten renglón, si hay lugar para sus nombres.
  const extra=[],tramoDe=r=>[r.desde??r.hasta-1,r.hasta??fin+1],aire=r=>r.desde==null&&W<620?2:1;
  ramas.filter(r=>!L.includes(r.n)).map(r=>({r,t:tramoDe(r)})).sort((a,b)=>(a.t[1]-a.t[0])-(b.t[1]-b.t[0])).forEach(({r,t:[ini,ter]})=>{
    let k=extra.findIndex(e=>e.usos.every(u=>u.ter<=ini-aire(r)||ter<=u.ini-aire(u.r)));if(k<0)k=extra.push({usos:[]})-1;
    extra[k].usos.push({ini,ter,r});if(r.hoy&&r.hasta==null)extra[k].hoy=true;r.renglon=k});
  const base0=34+(L.length-1)*alto,yExtra=[];let y0=base0+18;
  extra.forEach((e,k)=>{yExtra[k]=y0+=fino;if(e.hoy)y0+=20}); // lugar para el nombre actual, debajo de la línea
  const H=(extra.length?y0:base0)+62;
  const Y=k=>34+L.indexOf(k)*alto,yRama=r=>L.includes(r.n)?Y(r.n):yExtra[r.renglon];
  const izq=24,der=C[fin].tipo==='split'?136:54,dx=(W-izq-der)/(fin||1),borde=W-6,{giro,xs}=repartir(dx,fin,izq),X=i=>xs[i],lado=i=>Math.min(...[i-1,i].filter(j=>j>=0&&j<fin).map(j=>X(j+1)-X(j)))*.62;
  let base=C[0].carril;const via=C.map(c=>c.paralelo?base:(base=c.carril));
  const tramo=(x1,y1,x2,y2)=>y1===y2?`L${x2} ${y2}`:`C${(x1+x2)/2} ${y1} ${(x1+x2)/2} ${y2} ${x2} ${y2}`;
  const largo=d=>svg('path',{d}).getTotalLength();
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.style.height=H+'px';s.replaceChildren();trazos=[];

  const toques=[]; // zona sensible de cada rama: la línea y su nombre
  ramas.forEach((r,ri)=>{const y=yRama(r),a=r.desde,b=r.hasta;let d,x0;
    if(a!=null){x0=X(a)-giro;const y0=Y(via[a-1]??via[a]);d=`M${x0} ${y0}`+tramo(x0,y0,X(a),y)}
    else{x0=X(b-1);d=`M${x0} ${y}`}
    if(b!=null)d+=`L${X(b)-giro} ${y}`+tramo(X(b)-giro,y,X(b),Y(via[b]));else d+=`L${borde} ${y}`;
    const clave=a??b,curva=a!=null?largo(`M${x0} ${Y(via[a-1]??via[a])}`+tramo(x0,Y(via[a-1]??via[a]),X(a),y)):0;
    const marcas=[],holgado=x0>84;
    if(a!=null)marcas.push(svg('circle',{cx:X(a),cy:y,r:5}),svg('text',{x:X(a)+12,y:y-7,class:'rama'},r.n));
    else marcas.push(svg('text',{...(ramas.some(o=>o.desde===b-1&&!L.includes(o.n))?{x:x0+6,y:y+19}:holgado?{x:x0-4,y:y+5,'text-anchor':'end'}:X(b)-giro>94?{x:X(b)-giro+2,y:y+19,'text-anchor':'end'}:L.includes(r.n)?{x:x0-10,y:y-12}:{x:-12,y:y+19}),class:'rama'},r.n)); // a la izquierda o, si no hay lugar, debajo (encima, si tiene carril propio): nunca sobre las curvas
    if(a==null)marcas.push(svg('circle',{cx:Math.min(x0+(X(b)-x0)*.42,X(b)-giro),cy:y,r:5}));
    marcas.forEach(m=>m.dataset.i=clave);
    const punto=marcas.find(m=>m.tagName==='circle');let puntoHoy=null;
    if(r.hoy&&b==null){const t=svg('text',{x:borde,y:y+20,'text-anchor':'end',class:'rama'},T.hoy+' '+corto(r.hoy));puntoHoy=svg('circle',{cx:borde,cy:y,r:5});for(const m of[t,puntoHoy]){m.dataset.i=fin;marcas.push(m)}}
    const lineas=trazar(s,d,'hermana',t=>C.map((_,k)=>k<clave?0:(b!=null&&k>=b)||k===fin?t:curva+X(k)-X(a)),...marcas);
    Object.assign(trazos.at(-1),{rama:ri,punto,puntoHoy});
    const izqT=a!=null?X(a)-14:Math.max(0,x0-100),arriba=a!=null?fino-6:holgado?fino/2:9;
    toques.push(tocable(s,ri,lineas[1],d,`left:${izqT}px;top:${y-arriba}px;width:${(b!=null?X(b)-16:borde+6)-izqT}px;height:${a!=null?fino-1+(r.hoy?20:0):fino-1}px`));
    if(a==null)esfumar(s,lineas,'entra'+b,x0,x0+giro*.6)});

  let d=`M${X(0)} ${Y(via[0])}`;const partes=[d];
  for(let i=1;i<=fin;i++){const y1=Y(via[i-1]),y2=Y(via[i]);let x1=X(i-1);
    if(C[i].tipo==='split'&&y1!==y2){x1=X(i)-giro;d+=`L${x1} ${y1}`} // se abre en el mismo punto que sus hermanas
    d+=tramo(x1,y1,X(i),y2);partes.push(d)}
  d+=`L${borde} ${Y(via[fin])}`;
  C.forEach((c,i)=>{if(!c.paralelo)return;const y=Y(via[i]),a=X(i)-lado(i),b=X(i)+lado(i);
    s.append(svg('path',{class:'par',d:`M${a} ${y}`+tramo(a,y,X(i),Y(c.carril))+(i<fin?tramo(X(i),Y(c.carril),b,y):'')}))}); // si es el último paso, termina en su punto
  trazar(s,d,'propia',t=>partes.map((p,i)=>i===fin?t:i?largo(p):0));

  L.forEach(k=>{const i=C.findIndex(c=>c.carril===k);if(i<0)return;
    const entra=ramas.find(r=>r.desde==null&&r.n===k);
    if(entra)return; // el nombre ya está junto a la línea que entra
    const baja=i>0&&!C[i].paralelo&&Y(k)>Y(via[i-1]);
    s.append(svg('text',{x:i?X(i):X(0)-10,y:Y(k)+(baja?28:-18),'text-anchor':i===0?'start':i===fin?'end':'middle'},k))});
  $('#nodos').replaceChildren(...toques,...C.map((c,i)=>nodo(c,i,X(i),Y(c.carril),H+2)));
  marcar()}
function marcar(){
  trazos.forEach(({av,total,hitos,marcas,rama,punto,puntoHoy})=>{const elegida=activa!=null&&rama===activa.i,v=elegida&&(activa.hoy||!puntoHoy)?total:hitos[paso]; // sin más pasos, la rama elegida se ve entera
    av.style.strokeDashoffset=v?total-v:total+8;av.classList.toggle('elegida',elegida);
    marcas.forEach(m=>m.classList.toggle('on',paso>=+m.dataset.i));
    punto?.classList.toggle('aqui',elegida&&!activa.hoy);puntoHoy?.classList.toggle('aqui',elegida&&activa.hoy);
    [punto,puntoHoy].forEach(p=>p?.setAttribute('r',p.classList.contains('aqui')?(p===puntoHoy?8:10):5))});
  $('#escena').classList.toggle('en-rama',!!activa);
  document.querySelectorAll('#nodos .toque').forEach(b=>+b.dataset.rama===activa?.i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  document.querySelectorAll('#nodos .nodo').forEach((b,i)=>{b.classList.toggle('pasado',i<paso||(i===paso&&!!activa));i===paso&&!activa?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current')});centrar?.()}

/* Pantallas angostas: la misma línea, tan ancha como pidan los rótulos. El desplazamiento es solo del mapa y centrar() deja a la vista el punto activo. */
const angosto=matchMedia('(max-width:619.98px)'),lapiz=document.createElement('canvas').getContext('2d');
let centrar=null; // solo existe con el mapa angosto
const anchoDe=(t,rama)=>{lapiz.font=`italic 500 ${rama?15:16}px Alegreya,Georgia,serif`;return Math.ceil(lapiz.measureText(t).width)}; // los tamaños de #mapa text en estilo.css
// Un trazo es una lista de tramos [x1,y1,x2,y2]: recto si no cambia de altura, curvo si cambia
const enPath=t=>t.map(([a,b,c,d],i)=>(i?'':`M${a} ${b}`)+(b===d?`L${c} ${d}`:`C${(a+c)/2} ${b} ${(a+c)/2} ${d} ${c} ${d}`)).join('');
const enPuntos=t=>t.flatMap(([a,b,c,d])=>{const n=Math.ceil(Math.hypot(c-a,d-b)/3)+1;
  return Array.from({length:n+1},(_,i)=>{const u=i/n,w=1-u;return b===d?[a+(c-a)*u,b]:[w*w*w*a+1.5*w*u*(a+c)+u*u*u*c,w*w*b*(w+3*u)+u*u*d*(u+3*w)]})});
function dibujarAngosto(){
  const m=$('#mapa'),s=$('#mapa svg'),W=m.clientWidth,C=esp.cambios,L=esp.carriles,fin=C.length-1,alto=48,fino=44,giro=38,paralela=70;
  const conRama=i=>ramas.some(r=>r.desde===i||r.hasta===i),abierta=r=>r.hoy&&r.hasta==null;
  // Renglones: como en escritorio, las ramas más breves van más cerca del tronco. Una que entra sin origen conocido puede ocupar dos pasos.
  const extra=[],usos=ramas.map((r,ri)=>({r,ri,n:anchoDe(r.n,true),ini:r.desde??(r.hasta>1&&!conRama(r.hasta-1)?r.hasta-2:r.hasta-1),ter:r.hasta??fin+1}));
  usos.filter(u=>!L.includes(u.r.n)).sort((a,b)=>(a.ter-a.ini)-(b.ter-b.ini)).forEach(u=>{
    let k=extra.findIndex(e=>e.usos.every(o=>o.ter<=u.ini||u.ter<=o.ini));if(k<0)k=extra.push({usos:[]})-1;
    extra[k].usos.push(u);if(abierta(u.r))extra[k].hoy=true;u.renglon=k});
  const Y=k=>40+L.indexOf(k)*alto,yExtra=[];let y0=Y(L.at(-1))+4;
  extra.forEach((e,k)=>{yExtra[k]=y0+=fino;if(e.hoy)y0+=20}); // lugar para el nombre actual, debajo de la línea
  const H=(extra.length?y0:y0-4)+70;
  usos.forEach(u=>u.y=L.includes(u.r.n)?Y(u.r.n):yExtra[u.renglon]);
  let base=C[0].carril;const via=C.map(c=>c.paralelo?base:(base=c.carril));

  // Distancias mínimas: 62 px entre puntos vecinos, para que no se pisen las zonas táctiles de 44, y lo que mida el nombre de cada rama
  const pide=[],paso1=Array(fin+1).fill(62);let cola=36;
  usos.forEach(u=>{const {r,n}=u;
    if(r.desde!=null){let c=r.desde+1;while(c<=fin&&!conRama(c))c++;
      if(c<=fin)pide.push([r.desde,c,26+n+giro]);else cola=Math.max(cola,28+n);
      if(abierta(r))cola=Math.max(cola,anchoDe(T.hoy+' '+corto(r.hoy),true)+18)}
    else{pide.push([u.ini,r.hasta,n+24+giro+(conRama(u.ini)?22:0)]);
      u.nodo=C.findLastIndex((c,i)=>i<r.hasta&&c.carril===r.n);if(u.nodo>=0)pide.push([u.nodo,r.hasta,n+70+giro])}}); // no empieza sobre un punto de su mismo carril

  // Cada rótulo toma el primer lugar libre de líneas, puntos y otros rótulos. Si no encuentra, se ensancha ese paso y se vuelve a empezar.
  let xs,ancho,borde,tronco,pares,rotulos;const X=i=>xs[i];
  for(let vuelta=0,falla=0;falla!=null;vuelta++){
    falla=null;xs=[30];for(let j=1;j<=fin;j++)xs[j]=Math.max(xs[j-1]+paso1[j],...pide.filter(p=>p[1]===j).map(p=>xs[p[0]]+p[2]));
    ancho=xs[fin]+cola;if(ancho<W){const mas=fin?(W-ancho)/fin:0;xs=xs.map((x,j)=>x+mas*j);ancho=W}
    borde=ancho-6;
    tronco=C.map((c,i)=>{if(!i)return[];const y1=Y(via[i-1]),y2=Y(via[i]),x=X(i)-(c.tipo==='split'?giro:62);
      return y1!==y2&&x>X(i-1)?[[X(i-1),y1,x,y1],[x,y1,X(i),y2]]:[[X(i-1),y1,X(i),y2]]}); // en un split se abre en el mismo punto que sus hermanas
    tronco.push([[X(fin),Y(via[fin]),borde,Y(via[fin])]]);
    pares=C.flatMap((c,i)=>{if(!c.paralelo)return[];const y=Y(via[i]),yc=Y(c.carril),lado=j=>Math.min(Math.abs(X(j)-X(i)),paralela)*.62;
      return[[...i?[[X(i)-lado(i-1),y,X(i),yc]]:[],...i<fin?[[X(i),yc,X(i)+lado(i+1),y]]:[]]]});
    usos.forEach(u=>{const {r,y}=u,a=r.desde,b=r.hasta;u.trazo=[];
      if(a!=null){u.x=u.x0=X(a);u.trazo.push([X(a)-giro,Y(via[a-1]??via[a]),X(a),y])}
      else{u.x=Math.max(X(b)-giro-u.n-20,8);u.x0=Math.max(u.x-26,u.nodo>=0?X(u.nodo)+18:0)}
      u.trazo.push([u.x0,y,b!=null?X(b)-giro:borde,y]);if(b!=null)u.trazo.push([X(b)-giro,y,X(b),Y(via[b])])});
    const puntos=enPuntos([...tronco,...pares,...usos.map(u=>u.trazo)].flat());
    const discos=[...C.map((c,i)=>[X(i),Y(c.carril),16]),...usos.flatMap(u=>[[u.x,u.y,12],...abierta(u.r)?[[borde,u.y,10]]:[]])];
    rotulos=[];const cajas=[];
    const poner=(txt,rama,clave,i,lugares)=>{const n=anchoDe(txt,rama),caja=([x,y,ancla])=>{const l=ancla==='middle'?x-n/2:ancla==='end'?x-n:x;return[l-3,y-13,l+n+3,y+6]};
      const libre=lugares.find(p=>{const [l,t,r,b]=caja(p);return l>=0&&r<=ancho&&t>=0&&!puntos.some(([x,y])=>x>l-2&&x<r+2&&y>t-2&&y<b+2)
        &&!discos.some(([x,y,d])=>x+d>l&&x-d<r&&y+d>t&&y-d<b)&&!cajas.some(c=>c[0]<r&&c[2]>l&&c[1]<b&&c[3]>t)});
      if(!libre)falla??=i;const p=libre??lugares[0];cajas.push(caja(p));
      rotulos.push({clave,e:svg('text',{x:p[0],y:p[1],'text-anchor':p[2],...rama?{class:'rama'}:{}},txt)})};
    usos.forEach(({r,ri,x,y})=>{poner(r.n,true,ri,r.desde!=null?Math.min(r.desde+1,fin):r.hasta,[[x+16,y-10,'start'],[x+16,y+21,'start']]);
      if(abierta(r))poner(T.hoy+' '+corto(r.hoy),true,'hoy'+ri,fin,[[borde,y+23,'end']])});
    L.forEach(k=>{const i=C.findIndex(c=>c.carril===k);if(i<0||ramas.some(r=>r.n===k))return; // si es una rama, el nombre ya está junto a su línea
      const x=X(i),y=Y(k),op=[y-23,y+30].flatMap(v=>[[x,v,'middle'],[x-12,v,'start'],[x+12,v,'end'],[x-24,v,'start'],[x+2,v,'start'],[x-2,v,'end']]);
      poner(k,false,'carril',Math.max(1,i),[...op,...[5,-2].flatMap(v=>[[x+20,y+v,'start'],[x-20,y+v,'end']])])});
    if(vuelta>60)break; // no debería pasar: queda el primer lugar de la lista
    if(falla!=null){if(falla<=fin)paso1[falla]+=8;if(falla<fin)paso1[falla+1]+=8;else cola+=8;pide.forEach(p=>{if(p[1]===falla)p[2]+=6})}}

  s.setAttribute('viewBox',`0 0 ${ancho} ${H}`);s.style.width=ancho+'px';s.style.height=H+'px';s.replaceChildren();trazos=[];
  const largo=d=>svg('path',{d}).getTotalLength(),toques=[];
  usos.forEach(({r,ri,n,x,x0,y,trazo})=>{const a=r.desde,b=r.hasta,clave=a??b,d=enPath(trazo),curva=a!=null?largo(enPath(trazo.slice(0,1))):0;
    const punto=svg('circle',{cx:x,cy:y,r:5}),marcas=[punto,rotulos.find(t=>t.clave===ri).e];marcas.forEach(e=>e.dataset.i=clave);let puntoHoy=null;
    if(abierta(r)){puntoHoy=svg('circle',{cx:borde,cy:y,r:5});for(const e of[rotulos.find(t=>t.clave==='hoy'+ri).e,puntoHoy]){e.dataset.i=fin;marcas.push(e)}}
    const lineas=trazar(s,d,'hermana',t=>C.map((_,k)=>k<clave?0:(b!=null&&k>=b)||k===fin?t:curva+X(k)-X(a)),...marcas);
    Object.assign(trazos.at(-1),{rama:ri,punto,puntoHoy});
    if(a==null)esfumar(s,lineas,'entra'+ri,x0,x);
    const hasta=puntoHoy?ancho:Math.min(x+22+n,b!=null?X(b)-22:ancho);
    toques.push(tocable(s,ri,lineas[1],d,`left:${x-14}px;top:${y-22}px;width:${Math.max(44,hasta-x+14)}px;height:${puntoHoy?64:44}px`))});
  pares.forEach(t=>s.append(svg('path',{class:'par',d:enPath(t)})));
  trazar(s,enPath(tronco.flat()),'propia',t=>C.map((_,i)=>i===fin?t:i?largo(enPath(tronco.slice(0,i+1).flat())):0));
  s.append(...rotulos.filter(t=>t.clave==='carril').map(t=>t.e));
  $('#nodos').replaceChildren(...toques,...C.map((c,i)=>nodo(c,i,X(i),Y(c.carril),H-6)));
  const bordes=()=>{m.classList.toggle('mas-izq',m.scrollLeft>4);m.classList.toggle('mas-der',m.scrollLeft+m.clientWidth<ancho-4)};
  m.onscroll=bordes;bordes();
  centrar=()=>{const u=activa&&usos[activa.i],x=!u?X(paso):activa.hoy?ancho:u.x+u.n/2;m.scrollTo({left:x-m.clientWidth/2,behavior:quieto.matches?'auto':'smooth'})};
  marcar()}
document.fonts?.addEventListener('loadingdone',()=>{if(angosto.matches)dibujarMapa()}); // los anchos dependen de la tipografía

/* ---------- Recorrido ---------- */
function ir(i,animar=!quieto.matches){
  activa=null;presentar();$('#hoy').hidden=false;
  paso=Math.max(0,Math.min(i,esp.cambios.length-1));const c=esp.cambios[paso];
  ponerAnio(fecha(c.anio));$('#tipo').textContent=T.tipo[c.tipo];
  $('#resumen').replaceChildren(...rico(tr(c.resumen)));
  ponerNombre(c.nombre,animar);
  c.nombre===esp.nombre&&paso>=vigente()?ponerHoy():ponerHoy(esp.nombre,()=>ir(vigente()));
  marcar();detallar();
  $('#anterior').disabled=paso===0;$('#siguiente').disabled=paso===esp.cambios.length-1}
// Paso en el que queda el nombre vigente. No siempre es el último: puede haber después un nombre paralelo o una propuesta que no lo cambió
const vigente=()=>{const i=esp.cambios.findLastIndex(c=>c.nombre===esp.nombre);return i<0?esp.cambios.length-1:i};
// Debajo del nombre: "Nombre actual" o, si en pantalla hay otro, cuál es el de hoy, con enlace a ese paso. Sin nombre ni enlace: ya es el actual
function ponerHoy(nombre,alTocar){
  const p=$('#hoy'),a=p.firstElementChild,foco=document.activeElement===a;
  p.classList.toggle('es-actual',!nombre);a.replaceChildren(...nombre?rico(T.nombreHoy(nombre)):[T.actual]);
  if(nombre)a.href='#'+esp.slug;else a.removeAttribute('href');
  a.onclick=nombre?e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();parar();alTocar()}:null;
  if(foco&&!nombre)requestAnimationFrame(()=>$('#nodos [aria-current]')?.focus({preventScroll:true}))} // el enlace dejó de serlo: el foco pasa al punto actual
// "antes de 1940" → "antes de" chico, 1940 grande
function ponerAnio(t){const m=t.match(/^(.+) (\d{4})$/);$('#anio').replaceChildren(...(m?[el('small','',m[1]+' '),m[2]]:[t]));$('#anio').classList.toggle('largo',!m&&t.length>5)}
// Encabezado: la especie de la ficha o, en una rama, de dónde sale
function presentar(rama){$('#comun').replaceChildren(...(rama?[T.otra,el('span','',T.enHistoria(esp.nombre))]:[comunDe(esp),esp.familia?el('span','',T.familia(esp.familia)):'']))}
// Nombre común en el idioma elegido; si la especie no tiene, en inglés. "lang" es para los lectores de pantalla.
function comunDe(x){const k=x.comunes?.[nombres]?nombres:'en',n=x.comunes?.[k]??'',e=el('bdi','',n.charAt(0).toUpperCase()+n.slice(1));e.lang=k.replace('_','-');return e}
function irRama(i,hoy=false,animar=!quieto.matches){
  const r=ramas[i],C=esp.cambios,sale=r.desde!=null,c=C[r.desde??r.hasta],nombre=hoy?r.hoy:r.nombre;
  activa={i,hoy};paso=hoy?C.length-1:r.desde??r.hasta;presentar(true);
  ponerAnio(hoy?T.Hoy:sale||/^antes/.test(c.anio)?fecha(c.anio):T.hasta(fecha(c.anio)));
  $('#tipo').textContent=sale?T.surge:T.entra;
  const ficha=fichaDe(r);
  const texto=hoy?T.fueSplit(r.nombre,fecha(c.anio))
    :!sale?T.eraAparte(C[r.hasta-1].nombre)
    :corto(r.antes)===r.n?T.conserva(fecha(c.anio),c.hermanas.length+1)
    :T.formaba(fecha(c.anio),r.antes);
  $('#resumen').replaceChildren(...rico(texto+(ficha?'':' '+T.sinFicha)));
  ponerNombre(nombre,animar);
  $('#hoy').hidden=false; // sin dato de su nombre actual, no se dice nada: puede haber cambiado
  if(hoy)ponerHoy();else if(r.hasta!=null)ponerHoy(esp.nombre,()=>ir(vigente()));else if(r.hoy)ponerHoy(r.hoy,()=>irRama(i,true));else $('#hoy').hidden=true;
  marcar();detallar();
  $('#anterior').disabled=!sale;$('#siguiente').disabled=r.hasta==null&&(hoy||!r.hoy)}
const fichaDe=r=>indice.find(x=>x.slug!==esp.slug&&(x.nombre===r.nombre||x.nombre===r.hoy));
// Si la especie de la rama tiene ficha, se va directo a su historia; si no, se la muestra acá
function tocarRama(i){parar();const r=ramas[i],ficha=r.grupo?null:fichaDe(r);
  if(ficha){location.hash=ficha.slug;scrollTo({top:0,behavior:quieto.matches?'auto':'smooth'})}
  else if(r.grupo){ir(r.desde);verDetalle()}else irRama(i)}
function mover(d){ // avanza o retrocede por la línea en la que se está
  if(!esp)return;parar();if(!activa)return ir(paso+d);
  const r=ramas[activa.i];
  if(d>0){if(r.hoy&&!activa.hoy&&r.hasta==null)irRama(activa.i,true);else if(r.hasta!=null)ir(r.hasta)}
  else if(activa.hoy)irRama(activa.i);
  else if(r.desde!=null){let i=r.desde-1;while(i>0&&esp.cambios[i].paralelo)i--;ir(i)}}
// El botón es un ícono: el texto queda para los lectores de pantalla y al pasar el mouse
function rotularPlay(b,sonando,texto){b.classList.toggle('sonando',sonando);b.setAttribute('aria-label',texto);b.title=texto}
function parar(){clearTimeout(reloj);reloj=0;rotularPlay($('#play'),false,T.reproducir);$('#resumen').ariaLive='polite'}
function reproducir(){
  if(esp.cambios.length<2)return; // con un solo paso no hay nada que recorrer
  if(activa||paso>=vigente())ir(0);
  rotularPlay($('#play'),true,T.pausar);clearTimeout(reloj);$('#resumen').ariaLive='off'; // un lector de pantalla no llegaría a leer cada paso
  // Una sola vez: pasa por todos los cambios y se detiene en el nombre vigente
  const seguir=()=>{reloj=setTimeout(()=>{
    const final=paso===esp.cambios.length-1;ir(final?vigente():paso+1);
    final||(paso===esp.cambios.length-1&&paso===vigente())?parar():seguir()},5000)};
  seguir()}
$('#play').onclick=()=>reloj?parar():reproducir();
$('#anterior').onclick=()=>mover(-1);
$('#siguiente').onclick=()=>mover(1);
$('#escena').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(!d||e.target.closest('#lectura'))return;e.preventDefault();mover(d);if(e.target.closest('#nodos')){$('#nodos [aria-current]')?.focus();centrar?.()}}); // el foco corta el desplazamiento del mapa: se retoma
// Quien se pone a leer el panel detiene la reproducción, así no le cambia el texto
const lectura=$('#lectura');for(const e of['focusin','pointerdown','wheel','touchstart'])lectura.addEventListener(e,()=>{if(reloj)parar()},{passive:true});
const hayMas=()=>{const queda=lectura.scrollHeight-lectura.clientHeight;lectura.parentNode.classList.toggle('hay-mas',queda-lectura.scrollTop>6);
  queda>2?lectura.tabIndex=0:lectura.removeAttribute('tabindex')}; // con el teclado solo hace falta llegar si hay algo para desplazar
lectura.addEventListener('scroll',hayMas,{passive:true});new ResizeObserver(hayMas).observe(lectura);
// Plegado, el panel muestra qué pasó; abierto, también por qué y con qué documentos. Queda como lo dejó quien lee, aunque cambie de paso o de especie
const unaColumna=matchMedia('(max-width:1139.98px)'); // el panel flota sobre el borde de abajo
function abrirPanel(si,alTerminar){
  if(si===abierto)return alTerminar?.();if(reloj)parar();
  const cambiar=()=>{abierto=si;$('#escena').classList.toggle('abierta',si);rotularPanel();lectura.scrollTop=0;dibujarMapa();hayMas();if(si&&unaColumna.matches)$('#mapa').scrollIntoView({block:'end',behavior:'instant'});alTerminar?.()};
  if(!document.startViewTransition||quieto.matches)return cambiar();
  raiz.classList.add('cambia');document.startViewTransition(cambiar).finished.finally(()=>raiz.classList.remove('cambia'))}
// En una sola columna los controles van arriba del panel, que siempre está a la vista; si no, debajo de los años
function moverMandos(){const m=$('.mandos');unaColumna.matches?$('.hoja').prepend(m):$('#panel').before(m)}
moverMandos();unaColumna.addEventListener('change',moverMandos);
function rotularPanel(){const b=$('#abrir-panel');b.textContent=abierto?T.verMenos:T.verMas;b.setAttribute('aria-expanded',abierto)}
$('.hoja').addEventListener('click',e=>{if(e.target.closest('#abrir-panel'))abrirPanel(!abierto);else if(esp&&!abierto&&!e.target.closest('button,a,.mandos'))abrirPanel(true)});

/* ---------- Panel: qué pasó, por qué y con qué documentos, siempre del cambio en el que está la línea de tiempo.
   Lo más técnico va plegado; si alguien lo abre, sigue abierto en los pasos siguientes. ---------- */
let tecnico=false,mostrado='';
function detallar(){
  const C=esp.cambios,c=C[paso];let k=paso-1;while(k>0&&C[k].paralelo)k--;const antes=C[k]?.nombre;
  const estado=$('#estado');estado.className='estado '+claseEstado(c);estado.textContent=rotuloEstado(c);estado.hidden=!!activa?.hoy;
  $('#cuenta').textContent=activa?'':T.de(paso+1,C.length);
  // se nota que el texto cambió junto con la línea
  const clave=esp.slug+paso+(activa?activa.i+'-'+activa.hoy:'');
  if(clave!==mostrado){lectura.scrollTop=0;if(!quieto.matches)lectura.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'});mostrado=clave}
  if(activa?.hoy){$('#detalle').replaceChildren();avisoDe();return hayMas()} // el nombre actual de otra especie: acá no hay un cambio que explicar
  const bloque=(t,...h)=>el('section','',el('h3','',t),...h);
  const fila=(t,...h)=>el('div','',el('dt','',t),el('dd','nom',...h));
  const nombresDe=el('dl','nombres'); // qué nombre había, cuál quedó y qué palabra cambió
  if(!antes||antes===c.nombre)nombresDe.append(fila(antes?T.igual:T.nombreSolo,c.nombre));
  else{const viejas=antes.split(' ');nombresDe.append(fila(T.nombreAntes,antes),fila(T.nombreDespues,...c.nombre.split(' ').flatMap((p,i)=>[i?' ':'',p===viejas[i]?p:el('mark','',p)])))}
  const partes=[];
  if(c.motivo)partes.push(bloque(T.porque,el('p','',...rico(tr(c.motivo)))));
  if(c.sinMotivo)partes.push(bloque(T.porqueSin,el('p','',...rico(tr(c.sinMotivo)))));
  if(c.versiones)partes.push(bloque(T.versiones,el('div','versiones',...c.versiones.map(v=>el('div','',el('b','',...rico(tr(v.q))),el('p','',...rico(tr(v.t))))))));
  partes.push(bloque(T.documentos,el('ul','',...c.docs.map(d=>{let t=tr(d.t);if(d.u){t=el('a','',t);t.href=d.u;t.target='_blank';t.rel='noopener'}
    return el('li','',t,d.v?null:el('small','',T.citado))}))));
  const mas=el('details','',el('summary','',T.tecnico),nombresDe,bloque(T.que,el('p','',...rico(tr(c.detalle)))));mas.open=tecnico;mas.ontoggle=()=>{if(mas.isConnected)tecnico=mas.open;hayMas()};
  if(c.hermanas)mas.append(bloque(T.hermanas[c.tipo],el('p','',...c.hermanas.flatMap((n,i)=>[i?', ':'',el('i','',n),...(c.hermanasHoy?.[n]?[` (${T.hoy} `,el('i','',c.hermanasHoy[n]),')']:[])]))));
  const datos=el('dl','datos');[[T.quien,tr(c.autoridad)],[T.fecha,tr(c.decision)||T.sinref],[T.entrada,tr(c.entrada)]] // si no hay dato de entrada, la fila no aparece
    .forEach(([k,v])=>v&&datos.append(el('div','',el('dt','',k),el('dd','',...rico(v)))));
  mas.append(datos);$('#detalle').replaceChildren(...partes,mas);
  avisoDe();hayMas()}
function verDetalle(){abrirPanel(true,()=>{const d=$('#detalle details');if(d)d.open=true;$('#tipo').focus({preventScroll:true})})}

/* ---------- Leyenda: los símbolos que aparecen en esta historia ---------- */
const raya=c=>{const s=svg('svg',{class:'raya '+c,viewBox:'0 0 44 12','aria-hidden':'true'});s.append(svg('path',{d:'M4 6h36'}));return s};
function leyenda(){
  const l=[...new Map(esp.cambios.map(c=>[claseEstado(c),rotuloEstado(c)]))].map(([k,t])=>el('li','',el('span','estado '+k,t)));
  if(ramas.length)l.push(el('li','',raya('fina'),T.leeRama));
  if(esp.cambios.some(c=>c.paralelo))l.push(el('li','',raya('punteada'),T.leeParalelo));
  $('#leyenda ul').replaceChildren(...l)}

/* ---------- Guía "Cómo leer": todas las referencias en un solo lugar ---------- */
const guia=$('#glosario');
function abrirGuia(){if(guia.open)return;if(reloj)parar();demoParar();guia.showModal();$('#titulo-guia').focus();guia.querySelector('.guia-cuerpo').scrollTop=0}
$('#abrir-guia').onclick=$('#leyenda button').onclick=abrirGuia;$('#cerrar-guia').onclick=()=>guia.close();
guia.addEventListener('click',e=>{if(e.target===guia)guia.close()}); // tocar afuera

/* ---------- Portada: una historia real, resumida en cuatro pasos (textos en T.pasos) ---------- */
const DEMO=[['1805','Fringilla','magellanica',22,46],['1968','Carduelis','magellanica',200,96],['2009','Spinus','magellanicus',350,146]];
let demoPaso=0,demoReloj=0,demoLargos=[];
function demoDibujar(){
  const s=$('#demo>svg'),d=DEMO.map(([,,,x,y],i)=>{if(!i)return`M${x} ${y}`;const [,,,a,b]=DEMO[i-1],m=x-a-90;return`L${a+m} ${b}C${a+m+45} ${b} ${x-45} ${y} ${x} ${y}`}),largo=p=>svg('path',{d:p}).getTotalLength();
  const entero=d.join('')+'L412 146',av=svg('path',{d:entero,class:'avance'}),total=largo(entero);demoLargos=[0,largo(d.slice(0,2).join('')),total,total];
  av.style.strokeDasharray=`${total} ${total+20}`;
  s.replaceChildren(svg('path',{d:entero,class:'fondo'}),av,...DEMO.flatMap(([a,g,,x,y],i)=>[svg('circle',{cx:x,cy:y,r:7}),svg('text',{x:i?x:12,y:y-20,'text-anchor':i?'middle':'start'},g),svg('text',{x,y:y+32,'text-anchor':'middle',class:'a'},a)]));
  $('#demo-pasos').replaceChildren(...T.pasos.map((p,i)=>{const b=el('button','',String(i+1));b.type='button';b.setAttribute('aria-label',T.paso(i+1,T.pasos.length)+': '+p.t);b.onclick=()=>{demoParar();demoIr(i)};return b}));
  demoIr(demoPaso,false)}
function demoIr(i,animar=!quieto.matches){
  demoPaso=i;const k=Math.min(i,2),av=$('#demo .avance'),total=demoLargos[3],v=demoLargos[i];
  av.style.strokeDashoffset=v?total-v:total+8;
  document.querySelectorAll('#demo circle').forEach((c,j)=>{c.classList.toggle('pasado',j<k);c.classList.toggle('aqui',j===k);c.setAttribute('r',j===k?(i===3?13:10):7)});
  document.querySelectorAll('#demo>svg text').forEach((t,j)=>t.classList.toggle('on',(j>>1)<=k));
  document.querySelectorAll('#demo-pasos button').forEach((b,j)=>j===i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  ponerNombre(DEMO[k].slice(1,3).join(' '),animar,$('#demo-nombre'));
  $('#demo-t').textContent=T.pasos[i].t;$('#demo-d').replaceChildren(...rico(T.pasos[i].d))}
function demoRotulo(){rotularPlay($('#demo-play'),!!demoReloj,demoReloj?T.pausar:demoPaso===3?T.repetir:T.reproducir)}
function demoParar(){clearTimeout(demoReloj);demoReloj=0;$('#demo-d').ariaLive='polite';demoRotulo()}
function demoSeguir(){ // una sola vez: al llegar al último paso se detiene
  $('#demo-d').ariaLive='off';clearTimeout(demoReloj);demoReloj=setTimeout(()=>{demoIr(demoPaso+1);demoPaso===3?demoParar():demoSeguir()},5000);demoRotulo()}
$('#demo-play').onclick=()=>{if(demoReloj)return demoParar();demoIr(demoPaso===3?0:demoPaso);demoSeguir()};
function moverBusqueda(){$(enPortada?'#lugar-portada':'#lugar-busqueda').append($('#form-busqueda'))} // hay un solo buscador: cambia de lugar
function abrirPortada(mover){
  if(enPortada&&!mover)return otras(); // terminó de cargar el listado: la animación sigue como estaba
  pedido++;parar();salirDeLista();esp=activa=falta=fallo=null;ramas=[];trazos=[];enPortada=true;titular();$('main').classList.add('portada');raiz.classList.add('en-portada');listo();moverBusqueda();
  pintarFondo({color:'#f5cf24'});casos();otras();demoPaso=0;demoDibujar();
  if(!quieto.matches)demoSeguir();else demoParar();
  if(mover){scrollTo({top:0,behavior:'instant'});$('#titulo-portada').focus({preventScroll:true})}}
function salirDePortada(){if(!enPortada)return;demoParar();enPortada=false;$('main').classList.remove('portada');raiz.classList.remove('en-portada');moverBusqueda()}

/* ---------- Glosario: cada término lleva a los pasos de esta historia donde ocurre ---------- */
function casos(){document.querySelectorAll('.casos').forEach(p=>{
  const l=(esp?.cambios??[]).map((c,i)=>({c,i})).filter(({c})=>c.tipo===p.dataset.tipo);p.hidden=!l.length;
  p.replaceChildren(T.casos+' ',...l.map(({c,i})=>{const b=el('button','',fecha(c.anio));b.type='button';b.onclick=()=>{guia.close();parar();ir(i);scrollTo({top:0,behavior:quieto.matches?'auto':'smooth'})};return b}))})}
const ojo=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visto');ojo.unobserve(e.target)}}),{threshold:.6});
document.querySelectorAll('.terminos svg').forEach(s=>ojo.observe(s));

/* ---------- Otras historias: primero las de la misma familia ---------- */
function otras(){
  if(enPortada)contar();
  $('#titulo-otras').textContent=enPortada?T.algunas:T.fijo?.otras??T.otras;
  const vistas=new Set();
  const l=enPortada?indice.filter(x=>x.dibujo&&x.slug!=='spinus-magellanicus'&&!vistas.has(x.familia)&&vistas.add(x.familia)).slice(0,6) // en la portada, una por familia
    :indice.filter(x=>x.slug!==esp?.slug).sort((a,b)=>(b.familia===esp?.familia)-(a.familia===esp?.familia)).slice(0,5);
  $('#otras').hidden=!l.length;
  $('#otras div').replaceChildren(...l.map(x=>{const a=el('a','',el('span','nom',x.nombre),comunDe(x)),i=el('img');a.href='#'+x.slug;pintarFondo(x,a.style);
    if(x.dibujo){i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src='img/'+dibujoDe(x);a.append(i)}return a}))}

/* ---------- Imagen: el dibujo de la especie; si no tiene, la silueta de su familia; si tampoco, la genérica ----------
   "dibujo" en data/indice.json dice si el archivo existe: así no se pide uno que falta. Las otras quedan de reserva por si una carga falla. */
const GENERICA='generica.webp',foto=$('#ave img');let reservas=[];
const siluetaDe=f=>familias[f]?.silueta?`silueta-${familias[f].silueta}.svg`:GENERICA;
const dibujoDe=(x,archivo)=>x?.dibujo?archivo||x.slug+'.webp':null;
function ponerImagen(...archivos){foto.hidden=true;reservas=[...new Set(archivos.filter(Boolean))];foto.src='img/'+encodeURIComponent(reservas.shift())}
foto.onerror=()=>{if(reservas.length)ponerImagen(...reservas)};
foto.onload=()=>{foto.hidden=false;
  if(!quieto.matches)foto.animate([{transform:'translateX(60px)',opacity:0},{transform:'none',opacity:1}],{duration:700,easing:'cubic-bezier(.2,.7,.2,1)'})};

/* ---------- Color: el de la ficha, si no el de la familia, si no uno calculado con el nombre de la familia ---------- */
// Una familia es "#rrggbb" o {color, silueta}, con los dos opcionales
const colorDe=f=>hex(familias[f]?.color??familias[f]);
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:null;
function oscuro(c){const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),l=.2126*r+.7152*g+.0722*b;
  return 1.05/(l+.05)>=(l+.05)/.06} // ¿se lee mejor el texto claro que el oscuro?
function calculado(familia){ // mismo nombre, mismo color; siempre oscuro para que el texto claro se lea
  let n=0;for(const l of familia||'')n=(n*31+l.charCodeAt(0))>>>0;
  return familia?`hsl(${n%360} 42% 27%)`:'#45463b'}
function pintarFondo(e,s=raiz.style){
  const c=hex(e.color)||colorDe(e.familia),noche=!c||oscuro(c);
  s.setProperty('--campo',c||calculado(e.familia));s.setProperty('--tinta',noche?'#fff':'#1b1c12');s.setProperty('--punto',noche?'#ffc67e':'#fff');s.setProperty('--contra',noche?'#000':'#fff')}

/* ---------- Cita: autor, versión y dirección salen de data/sitio.json ----------
   Sin "direccion", usa la de la página abierta. Solo las fichas aprobadas tienen cita propia. */
function armarCita(e){ // e: la ficha; sin ella, la cita es del sitio completo
  const base=sitio.direccion||location.href.split('#')[0],dia=new Date().toLocaleDateString(LOCAL[idioma],{day:'numeric',month:'long',year:'numeric'});
  const obra=`Sinonimia: historia de un nombre, ${sitio.version}. `,doi=sitio.doi?`https://doi.org/${sitio.doi}. `:'';
  return [`${sitio.autor} ${sitio.anio}. `,...(e?[el('i','',e.nombre),`. ${T.enObra}: `]:[]),`${obra}${doi}${base}${e?'#'+e.slug:''}. ${T.consultado} ${dia}.`]}
function bloqueCita(e){
  const texto=el('p','referencia',...armarCita(e));return [texto,el('div','copia',...botonCopiar(texto,T.copiar,T.copiada))]}
function botonCopiar(texto,rotulo,hecho){ // texto: el elemento que se copia
  const b=el('button','',rotulo),aviso=el('span','');b.type='button';aviso.setAttribute('role','status');
  b.onclick=async()=>{try{await navigator.clipboard.writeText(texto.textContent);aviso.textContent=hecho}
    catch{getSelection().selectAllChildren(texto);aviso.textContent=T.noCopiada}};
  return [b,aviso]}
function citar(){
  if(!sitio)return;
  $('#cita-sitio').replaceChildren(...bloqueCita());
  $('#titulo-cita').textContent=$('#abrir-cita span').textContent=T.citarFicha;if(!esp)return;
  const alSitio=el('a','',T.fijo?.citaSitio??$('[data-t=citaSitio]').textContent);alSitio.href='#citar';alSitio.onclick=()=>cita.close(); // un borrador no tiene cita: se ofrece la del sitio
  $('.cuerpo-cita').replaceChildren(...esp.aprobada===true?[...bloqueCita(esp),el('p','',T.fijo?.dCitaQue??$('[data-t=dCitaQue]').textContent)]:[el('p','',T.citaBorrador),alSitio])}
const cita=$('#cita-ficha');
$('#abrir-cita').onclick=()=>{if(reloj)parar();citar();cita.showModal()};$('#cerrar-cita').onclick=()=>cita.close();
cita.addEventListener('click',e=>{if(e.target===cita)cita.close()}); // tocar afuera

/* ---------- Avisar de un error: un formulario de Google, en otra pestaña ----------
   La dirección es "formulario" en data/sitio.json. Puede ser un enlace prellenado: ESPECIE, CAMBIO y ENLACE se reemplazan por lo que se está viendo.
   Sin formulario, abre un correo a "correo"; sin ninguno de los dos, el botón no aparece. */
function avisoDe(){ // en cada paso
  const b=$('#avisar'),form=sitio?.formulario?.trim(),correo=sitio?.correo?.trim();b.hidden=!(form||correo)||!esp;$('#avisar-nota').hidden=b.hidden||!form;if(b.hidden)return; // la nota habla del formulario: con el correo no va
  const base=sitio.direccion||location.href.split('#')[0],pone={ESPECIE:esp.nombre,CAMBIO:`${fecha(esp.cambios[paso].anio)}, ${esp.cambios[paso].nombre}`,ENLACE:base+'#'+esp.slug};
  b.href=form?form.replace(/=(ESPECIE|CAMBIO|ENLACE)(?=&|$)/g,(_,k)=>'='+encodeURIComponent(pone[k])):`mailto:${encodeURIComponent(correo).replace('%40','@')}?subject=${encodeURIComponent(esp.nombre)}`}

/* ---------- Título de la pestaña: dice qué se está viendo, para reconocerlo en el historial y los favoritos ---------- */
function titular(){
  const comun=esp&&comunDe(esp).textContent,que=esp?esp.nombre+(comun?` (${comun})`:''):falta!=null?T.sinPagina:enLista?$('#titulo-especies').textContent:'';
  document.title=(que?que+' · ':'')+'Sinonimia'}

/* ---------- Carga y rutas ---------- */
const fichas=new Map(); // cada ficha se pide una sola vez
function pedir(slug){
  if(!fichas.has(slug))fichas.set(slug,traer(`data/${slug}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{fichas.delete(slug);throw e}));
  return fichas.get(slug)}
// Las tipografías se piden junto con los datos, para dibujar la escena una sola vez, ya con sus medidas. Si tardan, no se las espera.
const letras=Promise.race([Promise.allSettled(['400 18px "Alegreya Sans"','500 18px "Alegreya Sans"','700 18px "Alegreya Sans"','italic 500 18px Alegreya'].map(f=>document.fonts?.load(f))),new Promise(r=>setTimeout(r,1500))]);
let pedido=0; // número del último pedido: una respuesta anterior, buena o mala, se descarta
async function abrir(slug,uso,sola){ // sola: con una al azar, la historia arranca sin que la pidan
  const este=++pedido,deLista=enLista||enPortada;let ficha;parar();
  if(deLista){salirDeLista();salirDePortada();$('main').classList.add('cargando')}
  try{ficha=await pedir(slug);await letras}
  catch{if(este===pedido)fallar('errorFicha');return}
  if(este!==pedido)return;
  parar();esp=ficha;falta=fallo=null;vaciar(false);listo();
  pintarFondo(esp);ponerImagen(dibujoDe(indice.find(x=>x.slug===slug),esp.imagen),siluetaDe(esp.familia),GENERICA);
  $('#borrador').hidden=$('#aviso-borrador').hidden=esp.aprobada===true;
  $('#nombre').replaceChildren();delete $('#nombre').dataset.n;mostrado='';
  // el nombre más largo de toda la historia fija el tamaño del nombre, para que no salte de un paso a otro
  $('#nombre').style.setProperty('--largo',Math.max(...esp.cambios.flatMap(c=>[c.nombre,...c.hermanas??[],...Object.values(c.hermanasHoy??{})]).map(n=>n.length)));
  paso=0;activa=null;$('#play').disabled=$('#escala').hidden=esp.cambios.length<2;textosFicha();dibujarMapa();
  if(deLista)$('#nombre').focus({preventScroll:true}); // el enlace que tenía el foco ya no se ve
  if(uso&&irUso(uso))return;
  if(sola&&!quieto.matches&&esp.cambios.length>1){ir(0,false);reproducir()}else ir(vigente(),false)}
function listo(){$('main').classList.remove('cargando')} // hasta acá, estilo.css reserva el espacio de la escena
// Dirección sin ficha: la escena queda con el aviso y la búsqueda, sin línea de tiempo ni detalle
let falta=null; // el nombre pedido, mientras se muestra el aviso
function vaciar(si){for(const s of['#anio','#estado','#hoy','.mandos','#mapa','#escala','#leyenda','#detalle','#abrir-panel','#cambios'])$(s).hidden=si;$('#a-buscar').hidden=!si||!!fallo;$('#reintentar').hidden=!fallo}
function faltar(h){
  fallo=null;
  try{h=decodeURIComponent(h)}catch{}
  falta=h.replace(/[-*\s]+/g,' ').trim().slice(0,60);
  sinHistoria();avisarFalta()}
// Lo que comparten el aviso de que no hay ficha y el de que algo no cargó
function sinHistoria(){
  pedido++;parar();salirDeLista();salirDePortada();esp=activa=null;ramas=[];trazos=[];
  vaciar(true);listo();$('#escena').classList.remove('en-rama');$('#aviso-borrador').hidden=true;$('#comun').replaceChildren();$('#tipo').textContent='';
  $('#nombre').replaceChildren();delete $('#nombre').dataset.n;$('#nombre').style.removeProperty('--largo');
  pintarFondo({});ponerImagen(GENERICA)}
// Un archivo de datos que no cargó no quiere decir que la especie no esté: se avisa y se ofrece volver a pedirlo
let fallo=null; // 'errorFicha' o 'errorLista', mientras se muestra el aviso
function fallar(cual){falta=null;fallo=cual;sinHistoria();avisarFallo()}
function avisarFallo(){titular();$('#nombre').style.setProperty('--largo',Math.max(20,T.sinCargar.length+2));ponerNombre(T.sinCargar,false);$('#resumen').textContent=T[fallo];casos();otras()}
let sinLista=false,pidiendo=null; // sinLista: indice.json no cargó
function pedirLista(){return pidiendo??=traer('data/indice.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(l=>{indice=l;sinLista=false;nombres=nombresIniciales();listarNombres();if(enPortada)otras();return true},()=>{sinLista=true;return false}).finally(()=>{pidiendo=null})}
async function reintentar(){
  if(!indice.length&&!await pedirLista())return['','#inicio'].includes(location.hash)?abrirPortada(true):fallar('errorLista');
  await irRuta(true)}
$('#reintentar').onclick=async()=>{$('#resumen').textContent='';await reintentar();if(!fallo&&document.activeElement===document.body)$('#nombre').focus({preventScroll:true})}; // el botón desaparece: el foco pasa al nombre
function avisarFalta(){titular();ponerNombre(T.sinPagina,false);$('#resumen').textContent=T.noExiste(falta);casos();otras()}
$('#a-buscar').onclick=e=>{e.preventDefault();inp.value=falta;inp.focus();inp.select();sugerir()}; // con lo que se escribió, por si es un error de tipeo o un nombre anterior
// #especie/nombre-anterior: abre la historia en el momento en que llevaba ese nombre
const enRuta=n=>n.toLowerCase().replace(/ /g,'-');
function irUso(uso){
  const C=esp.cambios,es=c=>enRuta(c.nombre)===uso;let i=C.findIndex(c=>es(c)&&!c.paralelo);if(i<0)i=C.findIndex(es);
  if(i>=0){parar();ir(i,false);return true}
  i=ramas.findIndex(r=>r.desde==null&&enRuta(r.nombre)===uso);if(i>=0){parar();irRama(i,false,false);return true} // especie que se unió en un lump
  return false}
function textosFicha(){
  ponerFalta(); // lo que depende de la ficha y del idioma del portal
  $('#vigencia').textContent=T.vigente(esp.vigencia);
  $('#sin-traducir').textContent=T.sinTraducir;$('#sin-traducir').hidden=idioma==='es'||esp.cambios.every(c=>c.resumen?.[idioma]);
  $('#sin-revisar').textContent=T.sinRevisar;$('#sin-revisar').hidden=idioma==='es'||!esp.cambios.some(c=>c.resumen?.[idioma]);
  ramas=armarRamas(esp.cambios);titular();leyenda();casos();otras();citar()}
function azar(){const l=indice.filter(x=>x.slug!==esp?.slug);return(l[Math.floor(Math.random()*l.length)]??indice[0]).slug}
const SECCIONES=['cambios','glosario','citar'],hayVista=()=>!!esp||falta!=null||!!fallo||enLista||enPortada;
function ruta(){ // la especie de la dirección; null si es una sección de esta página; 'inicio' para la portada; '' si no hay ficha con ese nombre
  const h=location.hash.slice(1).split('/')[0];if(indice.some(x=>x.slug===h))return h;
  if(SECCIONES.includes(h))return hayVista()?null:'inicio';
  return h&&h!=='inicio'?'':'inicio'}
// #azar: elige una especie y deja su dirección en lugar de esta, así se puede compartir y volver atrás
let alAzar=false;const sortear=()=>{if(location.hash==='#azar'){try{history.replaceState(null,'','#'+azar());alAzar=true}catch{}}};
const usoRuta=()=>location.hash.split('/')[1];
const irRuta=mover=>{sortear();const sola=alAzar;alAzar=false;if(rutaDeLista())return abrirLista();const r=ruta();if(r==='inicio')return abrirPortada(mover);if(r==='')return faltar(location.hash.slice(1).split('/')[0]);return abrir(r,usoRuta(),sola)};
addEventListener('hashchange',()=>{
  if(!indice.length){ // todavía no cargó el listado: al terminar se lee la dirección. Si falló, se lo vuelve a pedir
    if(sinLista&&location.hash==='#glosario')abrirGuia();else if(sinLista&&!SECCIONES.includes(location.hash.slice(1)))reintentar();return}
  if(rutaDeLista())return abrirLista(true);
  if(location.hash==='#glosario')return abrirGuia();
  sortear();const r=ruta(),u=usoRuta();if(r===null)return;
  if(!r||r!==esp?.slug)irRuta(true);else{pedido++;if(!u||!irUso(u)){parar();ir(vigente())}} // sigue en la misma: lo que estuviera en camino ya no va
  scrollTo({top:0,behavior:'instant'})});

/* ---------- Qué falta revisar en un borrador ----------
   El nivel es "falta" en la ficha; los documentos que faltan se cuentan de sus cambios. Las disputas y propuestas no cuentan: tienen su propio estado. */
function ponerFalta(){
  const s=$('#falta'),nivel=esp.aprobada!==true&&T.falta[esp.falta];s.hidden=!nivel;if(!nivel)return;
  const n=esp.cambios.filter(c=>c.evidencia==='posteriores'||c.estado==='sinref').length;
  s.replaceChildren(el('b','',T.queFalta),' ',nivel,' ',T.sinOriginal(n,esp.cambios.length))}

/* ---------- Cuántas fichas hay ----------
   Sale del índice; el total de AviList, de "avilist" en data/sitio.json, que se actualiza a mano con cada versión. */
function contar(){
  const n=indice.length,ok=indice.filter(x=>x.aprobada).length,num=k=>k.toLocaleString(LOCAL[idioma]),av=sitio?.avilist,p=$('#total-portada');
  p.hidden=$('#estadistica').hidden=!n;if(!n)return;
  const a=el('a','',T.totalPortada(num(n),num(ok)));a.href='#especies';p.replaceChildren(a);
  $('#estadistica dl').replaceChildren(...[[n,T.conFicha],[ok,T.aprobadas],[n-ok,T.enBorrador],...av?.especies?[[av.especies,T.enAvilist(av.version)]]:[]].map(([k,q])=>el('div','',el('dt','',q),el('dd','',num(k)))))}

/* ---------- Todas las especies ----------
   #especies, #especies/Anatidae, #especies/split, #especies/Anatidae/split o con el estado al final: #especies/aprobadas, #especies/borradores. Los renglones se arman una vez por idioma;
   filtrar solo los oculta, y estilo.css evita dibujar los grupos que no están en pantalla: así aguanta miles. */
const TIPOS=['split','lump','genero'],lista=$('#lista'),selFamilia=$('#filtro-familia'),radios=[...document.querySelectorAll('[name=tipo]')],estados=[...document.querySelectorAll('[name=estado]')];
let grupos=[],hecha=''; // hecha: con qué idiomas se armó
const rutaDeLista=()=>location.hash.slice(1).split('/')[0]==='especies';
const porNombre=(a,b)=>a<b?-1:a>b?1:0;
// La descripción original es el punto de partida, no un cambio. Sin el dato en el índice, null
const cuantos=x=>x.cambios?Object.entries(x.cambios).reduce((n,[t,k])=>t==='original'?n:n+k,0):null;
function armarLista(){
  contar();
  if(hecha===idioma+nombres)return;hecha=idioma+nombres;
  const por=new Map();for(const x of indice)por.set(x.familia,[...por.get(x.familia)??[],x]);
  grupos=[...por].sort(([a],[b])=>porNombre(a,b)).map(([familia,l],k)=>{
    const total=el('span',''),h=el('h2','',el('span','',familia),total),ul=el('ul','');h.id='familia-'+k;ul.setAttribute('aria-labelledby',h.id);
    const filas=l.sort((a,b)=>porNombre(a.nombre,b.nombre)).map(x=>{const n=cuantos(x),a=el('a','',el('span','nom',x.nombre),' ',comunDe(x),' ',el('span','cuantos',n==null?'':T.cambios(n)));
      a.href='#'+x.slug;a.dataset.slug=x.slug;const li=el('li','',a);ul.append(li);return{x,li}});
    const e=el('section','grupo-familia',h,ul);pintarFondo({familia},h.style);return{familia,filas,e,total}});
  lista.replaceChildren(...grupos.map(g=>g.e));
  llenar(selFamilia,[['',T.todasFamilias],...grupos.map(g=>[g.familia,`${g.familia} (${g.filas.length})`])],selFamilia.value)}
function filtrar(){
  const f=selFamilia.value,t=radios.find(r=>r.checked).value,e=estados.find(r=>r.checked).value;let especies=0,familiasVistas=0;
  for(const g of grupos){let n=0;
    if(!f||g.familia===f)for(const {x,li} of g.filas){const si=(!t||x.cambios?.[t]>0)&&(!e||!!x.aprobada===(e==='aprobadas'));li.hidden=!si;n+=si}
    g.e.hidden=!n;g.e.style.setProperty('--n',n);g.total.textContent=T.especies(n);especies+=n;familiasVistas+=n>0}
  $('#cuantas').textContent=especies?T.enFamilias(especies,familiasVistas):T.ninguna;$('#quitar').hidden=!f&&!t&&!e;
  return['#especies',f,t,e].filter(Boolean).join('/')}
function abrirLista(mover){ // mover: se llegó desde otra parte del sitio, así que el foco va a la lista
  pedido++;parar();salirDePortada();esp=activa=falta=fallo=null;ramas=[];trazos=[];enLista=true;titular();$('main').classList.add('listado');listo();
  pintarFondo({color:'#f5cf24'});casos();armarLista();
  const partes=location.hash.split('/').slice(1).map(p=>{try{return decodeURIComponent(p)}catch{return p}});
  selFamilia.value=grupos.find(g=>partes.some(p=>p.toLowerCase()===g.familia.toLowerCase()))?.familia??'';
  const t=TIPOS.find(t=>partes.includes(t))??'';radios.forEach(r=>r.checked=r.value===t);const e=estados.find(r=>r.value&&partes.includes(r.value))??estados[0];e.checked=true;filtrar();
  // al volver con el botón Atrás, se retoma en la especie que se había abierto
  const previo=history.state?.vista&&lista.querySelector(`[data-slug="${CSS.escape(history.state.vista)}"]`);
  if(previo&&mover){previo.scrollIntoView({block:'center',behavior:'instant'});previo.focus({preventScroll:true})}
  else if(mover){scrollTo({top:0,behavior:'instant'});$('#titulo-especies').focus({preventScroll:true})}}
function salirDeLista(){enLista=false;$('main').classList.remove('listado')}
const alFiltrar=()=>{const u=filtrar();try{history.replaceState(null,'',u)}catch{}};
selFamilia.onchange=alFiltrar;[...radios,...estados].forEach(r=>r.onchange=alFiltrar);
$('#quitar').onclick=()=>{selFamilia.value='';radios[0].checked=estados[0].checked=true;alFiltrar();selFamilia.focus()}; // el botón desaparece: el foco pasa al filtro
lista.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)try{history.replaceState({vista:a.dataset.slug},'')}catch{}});
// Con el teclado: Tab como en cualquier lista de enlaces y, además, flechas, Inicio y Fin
lista.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
  const l=[...lista.querySelectorAll('section:not([hidden]) li:not([hidden]) a')],i=l.indexOf(document.activeElement);if(i<0)return;e.preventDefault();
  l[e.key==='Home'?0:e.key==='End'?l.length-1:Math.max(0,Math.min(l.length-1,i+(e.key==='ArrowDown'?1:-1)))].focus()});

/* ---------- Búsqueda ----------
   Un mismo nombre puede ser el actual de una especie y el anterior de otras. Primero van las que se llaman así hoy
   y después, agrupados por nombre, sus otros usos, con los años que duró cada uno. */
const inp=$('#busqueda'),ul=$('#sugerencias');let op=[],sel=-1;
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function periodo(x,nombre){ // qué relación tuvo la especie con ese nombre. El dato lo calcula scripts/indice.mjs a partir de la ficha
  const p=x.periodos?.[nombre];if(!p)return[]; // falta correr indice.mjs: no se afirma nada
  if(p.tramos)return p.tramos.map(([a,b])=>`${fecha(a)}–${b?fecha(b):T.hoy}`);
  if(p.paralelo)return[T.alternativo,fecha(p.paralelo)];
  if(p.lump)return[T.unida,fecha(p.lump)];
  return[T.sinonimo]}
// "T. aedon", "T aedon" o "Tr. aedon": inicial del género y comienzo de la especie. Solo para nombres científicos.
const abreviado=q=>q.match(/^([a-z]{1,3})\. ?(.*)$/)??q.match(/^([a-z]) (.+)$/);
function coincide(q,n,cientifico){
  n=llano(n);if(n.includes(q))return true;
  const a=cientifico&&abreviado(q),e=n.indexOf(' ');return!!a&&n.startsWith(a[1])&&n.startsWith(a[2],e+1)}
// ¿n empieza con q, con una letra cambiada, de más, de menos o invertida con la de al lado?
function casi(q,n){let i=0;while(i<q.length&&q[i]===n[i])i++;const r=q.slice(i+1);
  return n.startsWith(r,i+1)||n.startsWith(r,i)||n.startsWith(q.slice(i),i+1)||(q[i]===n[i+1]&&q[i+1]===n[i]&&n.startsWith(q.slice(i+2),i+2))}
function parecido(q,n,cientifico){ // desde el comienzo de cualquier palabra; con textos muy cortos casi todo se parecería
  n=llano(n);const a=cientifico&&abreviado(q);
  if(a&&a[2].length>3&&n.startsWith(a[1])&&casi(a[2],n.slice(n.indexOf(' ')+1)))return true;
  return q.length>4&&[...n.matchAll(/[^\s()\-'’]+/g)].some(m=>casi(q,n.slice(m.index)))}
function buscar(q,va){ // va: cómo se compara, exacto o con un error
  const grupos=new Map(),actuales=indice.filter(x=>!q||va(q,x.nombre,true)||Object.values(x.comunes).some(n=>va(q,n)));
  if(q)for(const x of indice){if(va(q,x.nombre,true))continue;
    for(const n of x.anteriores)if(va(q,n,true))grupos.set(n,[...grupos.get(n)??[],x])}
  return{actuales,grupos}}
// Orden de las especies actuales: primero las que coinciden en lo que se ve. 0: el nombre empieza así; 1: empieza así otra de sus palabras; 2: está en otra parte; 3: solo en un nombre común que no se ve
function rango(q,x,va){const a=llano(x.nombre),b=llano(comunDe(x).textContent);
  return a.startsWith(q)||b.startsWith(q)?0:a.includes(' '+q)||b.includes(' '+q)?1:va(q,a,true)||va(q,b)?2:3}
const TOPE=8;
function sugerir(){
  if(!indice.length){ // sin el listado no se puede decir si un ave está o no
    op=[];sel=-1;ul.replaceChildren(el('li','nada',sinLista?T.errorLista:T.cargando));ul.hidden=false;inp.setAttribute('aria-expanded','true');pintar();
    if(sinLista)pedirLista().then(si=>{if(si&&!ul.hidden)sugerir()});return}
  const q=llano(inp.value);let va=coincide,{actuales,grupos}=buscar(q,va);
  const cerca=!actuales.length&&!grupos.size;if(cerca)({actuales,grupos}=buscar(q,va=parecido));
  if(q)actuales=actuales.map(x=>[rango(q,x,va),x]).sort((a,b)=>a[0]-b[0]).map(p=>p[1]); // a igual rango, queda el orden del índice
  op=[];const filas=[],nota=(clase,...h)=>{const t=el('li',clase,...h);t.setAttribute('role','presentation');filas.push(t)};
  const fila=(x,uso)=>{const i=op.push({slug:x.slug,uso})-1,cuando=el('span','cuando',...(uso?periodo(x,uso).map(t=>el('span','',t)):grupos.size?[T.actual]:[]));
    // si solo coincide un nombre común de otro idioma, se lo muestra al lado
    const otro=!uso&&q&&!va(q,x.nombre,true)&&!va(q,comunDe(x).textContent)&&Object.values(x.comunes).find(n=>va(q,n));
    const li=el('li','',el('span','',el('span','nom',x.nombre),el('small','',comunDe(x),otro?` (${otro})`:null)),cuando);
    li.id='op'+i;li.setAttribute('role','option');li.onpointerdown=e=>e.preventDefault();li.onclick=()=>elegir(i);filas.push(li)};
  if(cerca)nota('grupo',T.quizas);
  actuales.slice(0,TOPE).forEach(x=>fila(x));
  if(actuales.length>TOPE)nota('nada',T.faltan(actuales.length-TOPE));
  // primero el nombre que se escribió completo
  [...grupos].sort(([a],[b])=>(llano(b)===q)-(llano(a)===q)).forEach(([n,l])=>{
    nota('grupo',...rico((indice.some(x=>x.nombre===n)?T.otrosUsos:T.nombreViejo)(n)));
    l.forEach(x=>fila(x,n))});
  sel=q&&op.length?0:-1;
  ul.replaceChildren(...(op.length?filas:[el('li','nada',T.noHay(indice.slice(0,4).map(x=>x.nombre).join(', ')))]));
  ul.hidden=false;ul.scrollTop=0;inp.setAttribute('aria-expanded','true');pintar()}
function pintar(){ul.querySelectorAll('[role=option]').forEach((l,i)=>{l.setAttribute('aria-selected',i===sel);if(i===sel&&i)l.scrollIntoView({block:'nearest',behavior:'instant'})});sel>=0?inp.setAttribute('aria-activedescendant','op'+sel):inp.removeAttribute('aria-activedescendant')}
function cerrar(){ul.hidden=true;inp.setAttribute('aria-expanded','false')}
function elegir(i){const x=op[i];if(!x)return;inp.value='';cerrar();inp.blur();const h='#'+x.slug+(x.uso?'/'+enRuta(x.uso):'');if(h===location.hash)dispatchEvent(new Event('hashchange'));else location.hash=h}
inp.oninput=inp.onfocus=sugerir;inp.onblur=cerrar;
inp.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(ul.hidden)return sugerir();if(op.length){sel=(sel+(e.key==='ArrowDown'?1:-1)+op.length)%op.length;pintar()}}else if(e.key==='Escape')cerrar()};
$('#form-busqueda').onsubmit=e=>{e.preventDefault();if(ul.hidden)sugerir();else elegir(Math.max(sel,0))};

/* ---------- Idiomas: el del portal y el de los nombres comunes se eligen por separado ---------- */
const LOCAL={es:'es-AR',en:'en',pt:'pt-BR'},fijos=[...document.querySelectorAll('[data-t]')],enEspanol=fijos.map(e=>e.innerHTML);
const guardado=k=>{try{return localStorage.getItem('sinonimia-'+k)}catch{}},guardar=(k,v)=>{try{localStorage.setItem('sinonimia-'+k,v)}catch{}};
const preferidos=navigator.languages?.length?navigator.languages:[navigator.language||'en'];
function llenar(sel,opciones,valor){sel.replaceChildren(...opciones.map(([v,t])=>{const o=el('option','',t);o.value=v;return o}));sel.value=valor}
function idiomaInicial(){const g=guardado('portal');return TEXTOS[g]?g:preferidos.map(l=>l.slice(0,2)).find(l=>TEXTOS[l])??'en'}
/* Los nombres comunes arrancan con el conjunto más cercano al lugar. El lugar sale de la zona horaria del equipo:
   no pide permiso ni consulta a nadie. Donde no hay conjunto propio va el del país vecino más cercano. */
const ZONAS={
  es_AR:'Argentina Buenos_Aires Cordoba Rosario Jujuy Catamarca Mendoza',es_BO:'La_Paz',es_CL:'Santiago Coyhaique Punta_Arenas Easter Chile',es_CR:'Costa_Rica',es_CU:'Havana Cuba',es_DO:'Santo_Domingo',
  es_EC:'Guayaquil Galapagos Bogota',es_ES:'Madrid Ceuta Canary',es_HN:'Tegucigalpa Guatemala El_Salvador Managua',
  es_MX:'Mexico_City Cancun Merida Monterrey Matamoros Chihuahua Ciudad_Juarez Ojinaga Mazatlan Bahia_Banderas Hermosillo Tijuana Ensenada Santa_Isabel Mexico',
  es_PA:'Panama',es_PE:'Lima',es_PR:'Puerto_Rico',es_PY:'Asuncion',es_UY:'Montevideo',es_VE:'Caracas',
  pt_BR:'Noronha Belem Fortaleza Recife Araguaina Maceio Bahia Sao_Paulo Campo_Grande Cuiaba Santarem Porto_Velho Boa_Vista Manaus Eirunepe Rio_Branco Porto_Acre Brazil',
  pt_PT:'Lisbon Madeira Azores Portugal',fr:'Paris Monaco Brussels Luxembourg',de:'Berlin Busingen Vienna Zurich Vaduz',it:'Rome San_Marino Vatican'};
function nombresDelLugar(){let z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone??''}catch{}
  const partes=z.split('/').slice(0,3);return Object.keys(ZONAS).find(k=>ZONAS[k].split(' ').some(c=>partes.includes(c)))}
function nombresIniciales(){ // lo elegido a mano; si no, el lugar; si no, el idioma del navegador; si tampoco, inglés
  const hay=codigos(),g=guardado('nombres');if(hay.includes(g))return g;
  const lugar=nombresDelLugar();if(hay.includes(lugar))return lugar;
  for(const l of preferidos){const [a,b]=l.split('-'),k=[`${a}_${b}`,a,a==='pt'?'pt_BR':''].find(x=>hay.includes(x));if(k)return k}
  return'en'}
const codigos=()=>[...new Set(indice.flatMap(x=>Object.keys(x.comunes)))];
function listarNombres(){
  let dn;try{dn=new Intl.DisplayNames(LOCAL[idioma],{type:'language',languageDisplay:'standard'})}catch{}
  const rotulo=k=>{const n=dn?.of(k.replace('_','-'))??k;return n[0].toUpperCase()+n.slice(1)};
  llenar($('#idioma-nombres'),codigos().map(k=>[k,rotulo(k)]).sort((a,b)=>a[1].localeCompare(b[1],idioma)),nombres)}
function ponerIdioma(k){
  idioma=k;T=TEXTOS[k];raiz.lang=LOCAL[k];
  fijos.forEach((e,i)=>e.innerHTML=T.fijo?.[e.dataset.t]??enEspanol[i]); // textos propios, no entra nada de afuera
  inp.placeholder=T.ejemplo;for(const [id,t] of[['#escena',T.evolucion],['.filtros',T.filtros],['#mapa',T.linea],['#anterior',T.anterior],['#siguiente',T.siguiente]])$(id).setAttribute('aria-label',t);
  rotularPlay($('#play'),!!reloj,reloj?T.pausar:T.reproducir);
  rotularPanel();if(indice.length)listarNombres();
  citar();avisoDe();
  if(enPortada){otras();demoDibujar();demoRotulo()}
  if(enLista){titular();armarLista();filtrar()}
  if(!esp){if(falta!=null)avisarFalta();else if(fallo)avisarFallo();return}
  const a=activa;textosFicha();
  dibujarMapa();a?irRama(a.i,a.hoy,false):ir(paso,false)}
llenar($('#idioma-portal'),Object.entries(TEXTOS).map(([k,t])=>[k,t.idioma]),idiomaInicial());
$('#idioma-portal').onchange=e=>{ponerIdioma(e.target.value);guardar('portal',idioma)};
$('#idioma-nombres').onchange=e=>{nombres=e.target.value;guardar('nombres',nombres);if(enLista){armarLista();filtrar()}if(esp){titular();presentar(!!activa)}if(esp||falta!=null||enPortada)otras()};
const menu=$('.idiomas'); // se cierra al tocar afuera o con Escape
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false});
menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.firstElementChild.focus()}});
ponerIdioma(idiomaInicial());

/* ---------- Secciones que se pliegan: arrancan abiertas en pantallas grandes y cerradas en el celular. Después queda como la deje quien lee ---------- */
function plegar(){const celular=matchMedia('(max-width:700px)').matches;document.querySelectorAll('.pliegue').forEach(d=>d.open=!celular)}
const desplegar=h=>{const d=h==='#citar'&&$(h+' .pliegue');if(d)d.open=true}; // un enlace a la sección la abre
plegar();desplegar(location.hash);
document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(a)desplegar(a.getAttribute('href'))}); // también si la dirección ya era esa
addEventListener('hashchange',()=>desplegar(location.hash));

const ro=new ResizeObserver(dibujarMapa);ro.observe($('#mapa'));
if(rutaDeLista())$('main').classList.add('listado');else if(['','#inicio'].includes(location.hash))abrirPortada(); // sin mostrar antes la escena vacía
(async()=>{
  // Los tres se piden a la vez y se aplican siempre en el mismo orden. Si uno falla, los otros siguen
  const [f,s,x]=await Promise.allSettled(['familias','sitio','indice'].map(async n=>(await traer(`data/${n}.json`)).json()));
  if(f.value)familias=f.value; // sin este archivo, los colores se calculan
  try{if(!s.value)throw 0;sitio=s.value;contar();citar();avisoDe()}catch{$('#cita-sitio').hidden=true} // sin este archivo no hay cita
  if(x.value)indice=x.value;else{sinLista=true;if(!enPortada)SECCIONES.includes(location.hash.slice(1))?abrirPortada():fallar('errorLista');return}
  nombres=nombresIniciales();listarNombres();await irRuta();if(!ul.hidden)sugerir();
  if(location.hash==='#citar')$('#citar').scrollIntoView({behavior:'instant'});if(location.hash==='#glosario')abrirGuia()})(); // la escena recién ahora tiene su altura
}
