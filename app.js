{
const $=s=>document.querySelector(s), raiz=document.documentElement;
const quieto=matchMedia('(prefers-reduced-motion:reduce)');
let T; // textos del portal en el idioma elegido (textos.js)
let idioma='es',nombres='en',familias={},sitio=null,indice=[],esp=null,paso=0,reloj=0,trazos=[],ramas=[],activa=null; // activa: {i: rama elegida, hoy: si está en su nombre actual}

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
function ponerNombre(nombre,animar){
  const h=$('#nombre');if(h.dataset.n===nombre)return;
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
function armarRamas(C){ // a cada hermana, un tramo: nace en un split y termina en el borde o en un lump
  const ramas=[],abiertas=new Map();let previo=C[0].nombre;
  C.forEach((c,i)=>{
    if(c.hermanas&&c.tipo==='split'){
      const hoy=Object.fromEntries(Object.entries(c.hermanasHoy||{}).map(([a,b])=>[corto(a),b]));
      let n=c.hermanas.filter(x=>corto(x)!==corto(c.nombre));const sobran=n.length>8?n.length-7:0;
      if(sobran)n=[...n.slice(0,7),T.mas(sobran)];
      n.forEach((x,k)=>{const grupo=sobran>0&&k===7,r={n:grupo?x:corto(x),nombre:x,desde:i,hasta:null,hoy:hoy[corto(x)],antes:previo,grupo};ramas.push(r);abiertas.set(r.n,r)})}
    if(c.hermanas&&c.tipo==='lump')
      new Map([...c.hermanas,c.nombre].filter(x=>corto(x)!==corto(previo)).map(x=>[corto(x),x])).forEach((nombre,x)=>{
        // la misma rama, aunque haya cambiado de género desde el split
        const [clave,r]=[...abiertas].find(([k])=>k===x)??[...abiertas].find(([k])=>raizDe(k)===raizDe(x))??[];if(r){r.hasta=i;abiertas.delete(clave)}else ramas.push({n:x,nombre,desde:null,hasta:i})});
    if(!c.paralelo)previo=c.nombre});
  return ramas}
function dibujarMapa(){
  if(!esp)return;
  const s=$('#mapa svg'),W=$('#mapa').clientWidth,C=esp.cambios,L=esp.carriles,fin=C.length-1,alto=W<620?46:52,fino=W<620?34:29;
  // Las ramas sin carril propio van debajo. Las más breves quedan más cerca del tronco, así ninguna cruza a otra;
  // dos ramas que no coinciden en el tiempo comparten renglón, si hay lugar para sus nombres.
  const extra=[],tramoDe=r=>[r.desde??r.hasta-1,r.hasta??fin+1],aire=r=>r.desde==null&&W<620?2:1;
  ramas.filter(r=>!L.includes(r.n)).map(r=>({r,t:tramoDe(r)})).sort((a,b)=>(a.t[1]-a.t[0])-(b.t[1]-b.t[0])).forEach(({r,t:[ini,ter]})=>{
    let k=extra.findIndex(e=>e.usos.every(u=>u.ter<=ini-aire(r)||ter<=u.ini-aire(u.r)));if(k<0)k=extra.push({usos:[]})-1;
    extra[k].usos.push({ini,ter,r});if(r.hoy&&r.hasta==null)extra[k].hoy=true;r.renglon=k});
  const base0=34+(L.length-1)*alto,yExtra=[];let y0=base0+10;
  extra.forEach((e,k)=>{yExtra[k]=y0+=fino;if(e.hoy)y0+=20}); // lugar para el nombre actual, debajo de la línea
  const H=(extra.length?y0:base0)+62;
  const Y=k=>34+L.indexOf(k)*alto,yRama=r=>L.includes(r.n)?Y(r.n):yExtra[r.renglon];
  const izq=24,der=C[fin].tipo==='split'?136:54,dx=(W-izq-der)/fin,X=i=>izq+i*dx,borde=W-6,giro=Math.min(dx*.72,120);
  let base=C[0].carril;const via=C.map(c=>c.paralelo?base:(base=c.carril));
  const tramo=(x1,y1,x2,y2)=>y1===y2?`L${x2} ${y2}`:`C${(x1+x2)/2} ${y1} ${(x1+x2)/2} ${y2} ${x2} ${y2}`;
  const largo=d=>svg('path',{d}).getTotalLength();
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.style.height=H+'px';s.replaceChildren();trazos=[];
  // Un trazo tenue con todo el recorrido y otro encima que avanza; hitos = largo visible en cada paso
  const trazar=(d,clase,hitos,...marcas)=>{const total=largo(d),av=svg('path',{d,class:clase+' avance'});
    const f=svg('path',{d,class:clase+' fondo'});s.append(f,av,...marcas);av.style.strokeDasharray=`${total} ${total+20}`;
    trazos.push({av,total,hitos:hitos(total),marcas});return[f,av]};

  const toques=[]; // zona sensible de cada rama: la línea y su nombre
  ramas.forEach((r,ri)=>{const y=yRama(r),a=r.desde,b=r.hasta;let d,x0;
    if(a!=null){x0=X(a)-giro;const y0=Y(via[a-1]??via[a]);d=`M${x0} ${y0}`+tramo(x0,y0,X(a),y)}
    else{x0=X(b-1);d=`M${x0} ${y}`}
    if(b!=null)d+=`L${X(b)-giro} ${y}`+tramo(X(b)-giro,y,X(b),Y(via[b]));else d+=`L${borde} ${y}`;
    const clave=a??b,curva=a!=null?largo(`M${x0} ${Y(via[a-1]??via[a])}`+tramo(x0,Y(via[a-1]??via[a]),X(a),y)):0;
    const marcas=[],holgado=x0>84;
    if(a!=null)marcas.push(svg('circle',{cx:X(a),cy:y,r:5}),svg('text',{x:X(a)+12,y:y-7,class:'rama'},r.n));
    else marcas.push(svg('text',{...(ramas.some(o=>o.desde===b-1&&!L.includes(o.n))?{x:x0+6,y:y+19}:holgado?{x:x0-4,y:y+5,'text-anchor':'end'}:X(b)-giro>94?{x:X(b)-giro+2,y:y+19,'text-anchor':'end'}:{x:-12,y:y+19}),class:'rama'},r.n)); // a la izquierda o, si no hay lugar, debajo: nunca sobre las curvas
    if(a==null)marcas.push(svg('circle',{cx:Math.min(x0+(X(b)-x0)*.42,X(b)-giro),cy:y,r:5}));
    marcas.forEach(m=>m.dataset.i=clave);
    const punto=marcas.find(m=>m.tagName==='circle');let puntoHoy=null;
    if(r.hoy&&b==null){const t=svg('text',{x:borde,y:y+20,'text-anchor':'end',class:'rama'},T.hoy+' '+corto(r.hoy));puntoHoy=svg('circle',{cx:borde,cy:y,r:5});for(const m of[t,puntoHoy]){m.dataset.i=fin;marcas.push(m)}}
    const lineas=trazar(d,'hermana',t=>C.map((_,k)=>k<clave?0:(b!=null&&k>=b)||k===fin?t:curva+X(k)-X(a)),...marcas);
    Object.assign(trazos.at(-1),{rama:ri,punto,puntoHoy});
    const toca=svg('path',{d,class:'toca'});toca.onclick=()=>tocarRama(ri);
    toca.onpointerenter=()=>lineas[1].classList.add('cerca');toca.onpointerleave=()=>lineas[1].classList.remove('cerca');s.append(toca);
    const t=el('button','toque');t.type='button';t.dataset.rama=ri;
    const izqT=a!=null?X(a)-14:Math.max(0,x0-100),arriba=a!=null?fino-6:holgado?fino/2:9;
    t.style.cssText=`left:${izqT}px;top:${y-arriba}px;width:${(b!=null?X(b)-16:borde+6)-izqT}px;height:${a!=null?fino-1+(r.hoy?20:0):fino-1}px`;
    t.setAttribute('aria-label',r.grupo?T.verOtras(fecha(C[a].anio)):(vieneDe(r)?T.irA:T.seguir)(r.nombre)+(r.hoy?`, ${T.hoy} ${r.hoy}`:''));
    t.onclick=()=>tocarRama(ri);t.onpointerenter=toca.onpointerenter;t.onpointerleave=toca.onpointerleave;toques.push(t);
    if(a==null){ // su origen no está en la ficha: la línea entra esfumada, sin sugerir una fecha de inicio
      const g=svg('linearGradient',{id:'entra'+b,gradientUnits:'userSpaceOnUse',x1:x0,x2:x0+giro*.6,y1:0,y2:0});
      g.append(svg('stop',{offset:0,'stop-color':'currentColor','stop-opacity':0}),svg('stop',{offset:1,'stop-color':'currentColor'}));
      s.append(g);lineas.forEach(l=>l.style.stroke=`url(#entra${b})`)}});

  let d=`M${X(0)} ${Y(via[0])}`;const partes=[d];
  for(let i=1;i<=fin;i++){const y1=Y(via[i-1]),y2=Y(via[i]);let x1=X(i-1);
    if(C[i].tipo==='split'&&y1!==y2){x1=X(i)-giro;d+=`L${x1} ${y1}`} // se abre en el mismo punto que sus hermanas
    d+=tramo(x1,y1,X(i),y2);partes.push(d)}
  d+=`L${borde} ${Y(via[fin])}`;
  C.forEach((c,i)=>{if(!c.paralelo)return;const y=Y(via[i]),a=X(i)-dx*.62,b=X(i)+dx*.62;
    s.append(svg('path',{class:'par',d:`M${a} ${y}`+tramo(a,y,X(i),Y(c.carril))+(i<fin?tramo(X(i),Y(c.carril),b,y):'')}))}); // si es el último paso, termina en su punto
  trazar(d,'propia',t=>partes.map((p,i)=>i===fin?t:i?largo(p):0));

  L.forEach(k=>{const i=C.findIndex(c=>c.carril===k);if(i<0)return;
    const entra=ramas.find(r=>r.desde==null&&r.n===k);
    if(entra)return; // el nombre ya está junto a la línea que entra
    const baja=i>0&&!C[i].paralelo&&Y(k)>Y(via[i-1]);
    s.append(svg('text',{x:i?X(i):X(0)-10,y:Y(k)+(baja?28:-18),'text-anchor':i===0?'start':i===fin?'end':'middle'},k))});
  $('#nodos').replaceChildren(...toques,...C.map((c,i)=>{
    const b=el('button','nodo '+c.estado),t=el('span','',...(/^antes de /.test(c.anio)?[el('small','',T.antesDe),c.anio.slice(9)]:[fecha(c.anio)])),y=Y(c.carril);b.type='button';
    b.style.left=X(i)+'px';b.style.top=y+'px';t.style.top=(H-y+2)+'px';
    b.setAttribute('aria-label',`${fecha(c.anio)}, ${c.nombre}. ${T.tipo[c.tipo]}. ${T.estado[c.estado]}`+(c.hermanas?`. ${T.hermanas[c.tipo]}: ${c.hermanas.map(n=>n+(c.hermanasHoy?.[n]?`, ${T.hoy} ${c.hermanasHoy[n]}`:'')).join(', ')}`:''));
    b.onclick=()=>{parar();ir(i)};b.append(t);return b}));
  marcar()}
function marcar(){
  trazos.forEach(({av,total,hitos,marcas,rama,punto,puntoHoy})=>{const elegida=activa!=null&&rama===activa.i,v=elegida&&(activa.hoy||!puntoHoy)?total:hitos[paso]; // sin más pasos, la rama elegida se ve entera
    av.style.strokeDashoffset=v?total-v:total+8;av.classList.toggle('elegida',elegida);
    marcas.forEach(m=>m.classList.toggle('on',paso>=+m.dataset.i));
    punto?.classList.toggle('aqui',elegida&&!activa.hoy);puntoHoy?.classList.toggle('aqui',elegida&&activa.hoy);
    [punto,puntoHoy].forEach(p=>p?.setAttribute('r',p.classList.contains('aqui')?(p===puntoHoy?8:10):5))});
  $('#escena').classList.toggle('en-rama',!!activa);
  document.querySelectorAll('#nodos .toque').forEach(b=>+b.dataset.rama===activa?.i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  document.querySelectorAll('#nodos .nodo').forEach((b,i)=>{b.classList.toggle('pasado',i<paso||(i===paso&&!!activa));i===paso&&!activa?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current')})}

/* ---------- Recorrido ---------- */
function ir(i,animar=!quieto.matches){
  activa=null;presentar();$('#ficha').hidden=true;
  paso=Math.max(0,Math.min(i,esp.cambios.length-1));const c=esp.cambios[paso];
  ponerAnio(fecha(c.anio));$('#tipo').textContent=T.tipo[c.tipo]+(c.estado==='respaldo'?'':'. '+T.estado[c.estado]);
  $('#resumen').replaceChildren(...rico(tr(c.resumen)));
  ponerNombre(c.nombre,animar);marcar();detallar();
  $('#anterior').disabled=paso===0;$('#siguiente').disabled=paso===esp.cambios.length-1}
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
  $('#tipo').textContent=(hoy?T.actual:sale?T.surge:T.entra)+(hoy||c.estado==='respaldo'?'':'. '+T.estado[c.estado]);
  const ficha=fichaDe(r);
  const texto=hoy?T.fueSplit(r.nombre,fecha(c.anio))
    :!sale?T.eraAparte(C[r.hasta-1].nombre)
    :corto(r.antes)===r.n?T.conserva(fecha(c.anio),c.hermanas.length+1)
    :T.formaba(fecha(c.anio),r.antes);
  $('#resumen').replaceChildren(...rico(texto+(ficha?'':' '+T.sinFicha)));
  const a=$('#ficha');a.hidden=!ficha;if(ficha){a.href='#'+ficha.slug;a.textContent=T.abrir}
  ponerNombre(nombre,animar);marcar();detallar();
  $('#anterior').disabled=!sale;$('#siguiente').disabled=r.hasta==null&&(hoy||!r.hoy)}
const fichaDe=r=>indice.find(x=>x.slug!==esp.slug&&(x.nombre===r.nombre||x.nombre===r.hoy));
const vieneDe=r=>r.desde==null?fichaDe(r):null; // especie que entra en un lump y tiene ficha: se abre su historia
function tocarRama(i){parar();const r=ramas[i],previa=vieneDe(r);
  if(previa){location.hash=previa.slug;scrollTo({top:0,behavior:quieto.matches?'auto':'smooth'})}
  else if(r.grupo){ir(r.desde);$('#ver').click()}else irRama(i)}
function mover(d){ // avanza o retrocede por la línea en la que se está
  parar();if(!activa)return ir(paso+d);
  const r=ramas[activa.i];
  if(d>0){if(r.hoy&&!activa.hoy&&r.hasta==null)irRama(activa.i,true);else if(r.hasta!=null)ir(r.hasta)}
  else if(activa.hoy)irRama(activa.i);
  else if(r.desde!=null){let i=r.desde-1;while(i>0&&esp.cambios[i].paralelo)i--;ir(i)}}
function parar(){clearTimeout(reloj);reloj=0;$('#play').textContent=T.reproducir;$('#resumen').ariaLive='polite'}
function reproducir(){
  if(esp.cambios.length<2)return; // con un solo paso no hay nada que recorrer
  if(activa||paso===esp.cambios.length-1)ir(0);
  $('#play').textContent=T.pausar;clearTimeout(reloj);$('#resumen').ariaLive='off'; // en bucle, un lector de pantalla no terminaría nunca
  const seguir=()=>{const final=paso===esp.cambios.length-1; // al llegar al nombre actual espera un poco más y vuelve a empezar
    reloj=setTimeout(()=>{ir(final?0:paso+1);seguir()},final?5500:3200)};
  seguir()}
$('#play').onclick=()=>reloj?parar():reproducir();
$('#anterior').onclick=()=>mover(-1);
$('#siguiente').onclick=()=>mover(1);
$('#escena').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(!d)return;e.preventDefault();mover(d);if(e.target.closest('#nodos'))$('#nodos [aria-current]')?.focus()});
$('#cambios').addEventListener('focusin',()=>{if(reloj)parar()}); // quien entra al detalle con el teclado no lo pierde
$('#ver').onclick=e=>{e.preventDefault();parar();verDetalle()};

/* ---------- Detalle: siempre el del cambio en el que está la línea de tiempo ---------- */
function detallar(){
  const C=esp.cambios,c=C[paso];let k=paso-1;while(k>0&&C[k].paralelo)k--;const antes=C[k]?.nombre;
  const bloque=(t,...h)=>el('section','',el('h3','',t),...h);
  const fila=(t,...h)=>el('div','',el('dt','',t),el('dd','nom',...h));
  const nombresDe=el('dl','nombres'); // qué nombre había, cuál quedó y qué palabra cambió
  if(!antes||antes===c.nombre)nombresDe.append(fila(antes?T.igual:T.nombreSolo,c.nombre));
  else{const viejas=antes.split(' ');nombresDe.append(fila(T.nombreAntes,antes),fila(T.nombreDespues,...c.nombre.split(' ').flatMap((p,i)=>[i?' ':'',p===viejas[i]?p:el('mark','',p)])))}
  const h=el('h2','',fecha(c.anio).replace(/^./,l=>l.toUpperCase()),el('span','',T.tipo[c.tipo]));h.tabIndex=-1;
  const izq=el('div','',bloque(T.que,el('p','',...rico(tr(c.detalle)))));
  if(c.hermanas)izq.append(bloque(T.hermanas[c.tipo],el('p','',...c.hermanas.flatMap((n,i)=>[i?', ':'',el('i','',n),...(c.hermanasHoy?.[n]?[` (${T.hoy} `,el('i','',c.hermanasHoy[n]),')']:[])]))));
  if(c.motivo)izq.append(bloque(T.porque,el('p','',...rico(tr(c.motivo)))));
  if(c.sinMotivo)izq.append(bloque(T.porqueSin,el('p','',...rico(tr(c.sinMotivo)))));
  if(c.versiones)izq.append(bloque(T.versiones,el('div','versiones',...c.versiones.map(v=>el('div','',el('b','',...rico(tr(v.q))),el('p','',...rico(tr(v.t))))))));
  const datos=el('dl','datos');[[T.quien,tr(c.autoridad)],[T.fecha,tr(c.decision)||T.sinref],[T.entrada,tr(c.entrada)]] // si no hay dato de entrada, la fila no aparece
    .forEach(([k,v])=>v&&datos.append(el('div','',el('dt','',k),el('dd','',...rico(v)))));
  const der=el('div','',datos,bloque(T.documentos,el('ul','',...c.docs.map(d=>{let t=tr(d.t);if(d.u){t=el('a','',t);t.href=d.u;t.target='_blank';t.rel='noopener'}
    return el('li','',t,d.v?null:el('small','',T.citado))}))));
  const pasar=(i,t,clase)=>{if(!C[i])return el('span');const b=el('button',clase,el('small','',t),`${fecha(C[i].anio)}, `,el('span','nom',C[i].nombre));b.type='button';
    b.onclick=()=>{parar();ir(i);verDetalle()};return b};
  $('#detalle').replaceChildren(el('div','titular',h,el('span','estado '+c.estado,T.estado[c.estado])),nombresDe,el('div','ficha',izq,der),
    el('div','pasar',pasar(paso-1,T.anterior,''),pasar(paso+1,T.siguiente,'sigue')))}
function verDetalle(){$('#cambios').scrollIntoView({behavior:quieto.matches?'auto':'smooth',block:'start'});$('#detalle h2').focus({preventScroll:true})}
// Si alguien baja a leer, la reproducción se detiene para no cambiarle el texto
new IntersectionObserver(([e])=>{if(e.isIntersecting&&reloj)parar()},{rootMargin:'0px 0px -55% 0px'}).observe($('#cambios'));

/* ---------- Glosario: cada término lleva a los pasos de esta historia donde ocurre ---------- */
function casos(){document.querySelectorAll('.casos').forEach(p=>{
  const l=esp.cambios.map((c,i)=>({c,i})).filter(({c})=>c.tipo===p.dataset.tipo);p.hidden=!l.length;
  p.replaceChildren(T.casos+' ',...l.map(({c,i})=>{const b=el('button','',fecha(c.anio));b.type='button';b.onclick=()=>{parar();ir(i);scrollTo({top:0,behavior:quieto.matches?'auto':'smooth'})};return b}))})}
const ojo=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visto');ojo.unobserve(e.target)}}),{threshold:.6});
document.querySelectorAll('.terminos svg').forEach(s=>ojo.observe(s));

/* ---------- Otras historias: primero las de la misma familia ---------- */
function otras(){
  const l=indice.filter(x=>x.slug!==esp.slug).sort((a,b)=>(b.familia===esp.familia)-(a.familia===esp.familia)).slice(0,5);
  $('#otras').hidden=!l.length;
  $('#otras div').replaceChildren(...l.map(x=>{const a=el('a','',el('span','nom',x.nombre),comunDe(x)),i=el('img');a.href='#'+x.slug;pintarFondo(x,a.style);
    i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src=`img/${x.slug}.webp`;a.append(i);return a}))}

/* ---------- Imagen: img/<archivo de la ficha>; si no existe, la silueta genérica ---------- */
const GENERICA='generica.webp',foto=$('#ave img');
function ponerImagen(archivo){foto.hidden=true;foto.dataset.archivo=archivo;foto.src='img/'+encodeURIComponent(archivo)}
foto.onerror=()=>{if(foto.dataset.archivo!==GENERICA)ponerImagen(GENERICA)};
foto.onload=()=>{foto.hidden=false;
  if(!quieto.matches)foto.animate([{transform:'translateX(60px)',opacity:0},{transform:'none',opacity:1}],{duration:700,easing:'cubic-bezier(.2,.7,.2,1)'})};

/* ---------- Color: el de la ficha, si no el de la familia, si no uno calculado con el nombre de la familia ---------- */
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:null;
function oscuro(c){const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}),l=.2126*r+.7152*g+.0722*b;
  return 1.05/(l+.05)>=(l+.05)/.06} // ¿se lee mejor el texto claro que el oscuro?
function calculado(familia){ // mismo nombre, mismo color; siempre oscuro para que el texto claro se lea
  let n=0;for(const l of familia||'')n=(n*31+l.charCodeAt(0))>>>0;
  return familia?`hsl(${n%360} 42% 27%)`:'#45463b'}
function pintarFondo(e,s=raiz.style){
  const c=hex(e.color)||hex(familias[e.familia]),noche=!c||oscuro(c);
  s.setProperty('--campo',c||calculado(e.familia));s.setProperty('--tinta',noche?'#fff':'#1b1c12');s.setProperty('--punto',noche?'#ffc67e':'#fff');s.setProperty('--contra',noche?'#000':'#fff')}

/* ---------- Cita: autor, versión y dirección salen de data/sitio.json ----------
   Sin "direccion", usa la de la página abierta. Solo las fichas aprobadas tienen cita propia. */
function armarCita(e){ // e: la ficha; sin ella, la cita es del sitio completo
  const base=sitio.direccion||location.href.split('#')[0],dia=new Date().toLocaleDateString(LOCAL[idioma],{day:'numeric',month:'long',year:'numeric'});
  const obra=`Sinonimia: historia de un nombre, ${sitio.version}. `,doi=sitio.doi?`https://doi.org/${sitio.doi}. `:'';
  return [`${sitio.autor} ${sitio.anio}. `,...(e?[el('i','',e.nombre),`. ${T.enObra}: `]:[]),`${obra}${doi}${base}${e?'#'+e.slug:''}. ${T.consultado} ${dia}.`]}
function bloqueCita(e){
  const texto=el('p','referencia',...armarCita(e)),b=el('button','',T.copiar),aviso=el('span','');b.type='button';aviso.setAttribute('role','status');
  b.onclick=async()=>{try{await navigator.clipboard.writeText(texto.textContent);aviso.textContent=T.copiada}
    catch{getSelection().selectAllChildren(texto);aviso.textContent=T.noCopiada}};
  return [texto,el('div','copia',b,aviso)]}
function citar(){
  if(!sitio)return;
  $('#cita-sitio').replaceChildren(...bloqueCita());
  if(esp)$('#cita-ficha').replaceChildren(el('h3','',T.citarFicha),...(esp.aprobada===true?[...bloqueCita(esp),el('p','',T.fijo?.dCitaQue??$('[data-t=dCitaQue]').textContent)]:[el('p','',T.citaBorrador)]))}

/* ---------- Carga y rutas ---------- */
const fichas=new Map(); // cada ficha se pide una sola vez
function pedir(slug){
  if(!fichas.has(slug))fichas.set(slug,fetch(`data/${slug}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{fichas.delete(slug);throw e}));
  return fichas.get(slug)}
async function abrir(slug,uso){
  parar();
  try{esp=await pedir(slug)}
  catch{$('#resumen').textContent=T.errorFicha;return}
  pintarFondo(esp);ponerImagen(esp.imagen||slug+'.webp');
  $('#borrador').hidden=$('#aviso-borrador').hidden=esp.aprobada===true;
  $('#nota-paralelo').hidden=!esp.cambios.some(c=>c.paralelo);
  $('#nota-ramas').hidden=!esp.cambios.some(c=>c.hermanas);
  $('#nombre').replaceChildren();delete $('#nombre').dataset.n;
  // la palabra más larga de toda la historia fija el tamaño del nombre, para que no salte de un paso a otro
  $('#nombre').style.setProperty('--largo',Math.max(...esp.cambios.flatMap(c=>[c.nombre,...c.hermanas??[],...Object.values(c.hermanasHoy??{})]).flatMap(n=>n.split(' ')).map(p=>p.length)));
  paso=0;activa=null;$('#play').disabled=esp.cambios.length<2;textosFicha();dibujarMapa();
  if(uso&&irUso(uso))return;
  if(quieto.matches)ir(esp.cambios.length-1);else{ir(0,false);reproducir()}}
// #especie/nombre-anterior: abre la historia en el momento en que llevaba ese nombre
const enRuta=n=>n.toLowerCase().replace(/ /g,'-');
function irUso(uso){
  const C=esp.cambios,es=c=>enRuta(c.nombre)===uso;let i=C.findIndex(c=>es(c)&&!c.paralelo);if(i<0)i=C.findIndex(es);
  if(i>=0){parar();ir(i,false);return true}
  i=ramas.findIndex(r=>r.desde==null&&enRuta(r.nombre)===uso);if(i>=0){parar();irRama(i,false,false);return true} // especie que se unió en un lump
  return false}
function textosFicha(){ // lo que depende de la ficha y del idioma del portal
  $('#vigencia').textContent=T.vigente(esp.vigencia);
  $('#sin-traducir').textContent=T.sinTraducir;$('#sin-traducir').hidden=idioma==='es'||esp.cambios.every(c=>c.resumen?.[idioma]);
  ramas=armarRamas(esp.cambios);casos();otras();citar()}
// Sin una especie en la dirección (la raíz o el nombre del sitio), se muestra una al azar
function azar(){const l=indice.filter(x=>x.slug!==esp?.slug);return(l[Math.floor(Math.random()*l.length)]??indice[0]).slug}
function ruta(){
  const h=location.hash.slice(1).split('/')[0];if(indice.some(x=>x.slug===h))return h;
  if(esp&&['cambios','glosario','citar'].includes(h))return null;
  // se recuerda en el historial: con el botón Atrás vuelve la misma; al recargar, sale otra
  const previa=esp&&history.state?.azar,s=indice.some(x=>x.slug===previa)?previa:azar();
  try{history.replaceState({azar:s},'')}catch{}
  return s}
$('.marca').onclick=e=>{if(!esp||location.hash!=='#inicio')return;e.preventDefault();history.replaceState(null,'');dispatchEvent(new Event('hashchange'))};
const usoRuta=()=>location.hash.split('/')[1];
addEventListener('hashchange',()=>{const r=ruta(),u=usoRuta();if(!r)return;
  if(r!==esp?.slug)abrir(r,u);else if(!u||!irUso(u)){parar();ir(0);reproducir()}
  scrollTo({top:0,behavior:'instant'})});

/* ---------- Búsqueda ----------
   Un mismo nombre puede ser el actual de una especie y el anterior de otras. Primero van las que se llaman así hoy
   y después, agrupados por nombre, sus otros usos, con los años que duró cada uno. */
const inp=$('#busqueda'),ul=$('#sugerencias');let op=[],sel=-1;
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function periodo(e,nombre){ // qué relación tuvo la especie con ese nombre, según su ficha
  const l=e.cambios.filter(c=>!c.paralelo),t=[];
  l.forEach((c,i)=>{if(c.nombre!==nombre||l[i-1]?.nombre===nombre)return;const f=l.slice(i).find(x=>x.nombre!==nombre);t.push(`${fecha(c.anio)}–${f?fecha(f.anio):T.hoy}`)});
  if(t.length)return t;
  const p=e.cambios.find(c=>c.paralelo&&c.nombre===nombre);if(p)return[T.alternativo,fecha(p.anio)];
  const u=e.cambios.find(c=>c.tipo==='lump'&&c.hermanas?.includes(nombre));if(u)return[T.unida,fecha(u.anio)];
  return[T.sinonimo]}
function sugerir(){
  const q=llano(inp.value),grupos=new Map();
  const actuales=indice.filter(x=>!q||[x.nombre,...Object.values(x.comunes)].some(n=>llano(n).includes(q))).slice(0,8);
  if(q)for(const x of indice){if(llano(x.nombre).includes(q))continue;
    for(const n of x.anteriores)if(llano(n).includes(q))grupos.set(n,[...grupos.get(n)??[],x])}
  op=[];const filas=[];
  const fila=(x,uso)=>{const i=op.push({slug:x.slug,uso})-1,cuando=el('span','cuando',...(!uso&&grupos.size?[T.actual]:[]));
    // si solo coincide un nombre común de otro idioma, se lo muestra al lado
    const otro=!uso&&q&&!llano(x.nombre+' '+comunDe(x).textContent).includes(q)&&Object.values(x.comunes).find(n=>llano(n).includes(q));
    const li=el('li','',el('span','',el('span','nom',x.nombre),el('small','',comunDe(x),otro?` (${otro})`:null)),cuando);
    li.id='op'+i;li.setAttribute('role','option');li.onpointerdown=e=>e.preventDefault();li.onclick=()=>elegir(i);filas.push(li);
    if(uso)pedir(x.slug).then(e=>cuando.replaceChildren(...periodo(e,uso).map(t=>el('span','',t)))).catch(()=>{})};
  actuales.forEach(x=>fila(x));
  // primero el nombre que se escribió completo
  [...grupos].sort(([a],[b])=>(llano(b)===q)-(llano(a)===q)).forEach(([n,l])=>{
    const t=el('li','grupo',...rico((indice.some(x=>x.nombre===n)?T.otrosUsos:T.nombreViejo)(n)));t.setAttribute('role','presentation');filas.push(t);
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
  inp.placeholder=T.ejemplo;for(const [id,t] of[['#escena',T.evolucion],['#mapa',T.linea],['#anterior',T.anterior],['#siguiente',T.siguiente]])$(id).setAttribute('aria-label',t);
  $('#play').textContent=reloj?T.pausar:T.reproducir;
  if(indice.length)listarNombres();
  citar();
  if(!esp)return;
  const a=activa;textosFicha();
  dibujarMapa();a?irRama(a.i,a.hoy,false):ir(paso,false)}
llenar($('#idioma-portal'),Object.entries(TEXTOS).map(([k,t])=>[k,t.idioma]),idiomaInicial());
$('#idioma-portal').onchange=e=>{ponerIdioma(e.target.value);guardar('portal',idioma)};
$('#idioma-nombres').onchange=e=>{nombres=e.target.value;guardar('nombres',nombres);if(esp){presentar(!!activa);otras()}};
const menu=$('.idiomas'); // se cierra al tocar afuera o con Escape
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false});
menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.firstElementChild.focus()}});
ponerIdioma(idiomaInicial());

const ro=new ResizeObserver(dibujarMapa);ro.observe($('#mapa'));
(async()=>{
  try{familias=await(await fetch('data/familias.json')).json()}catch{} // sin este archivo, los colores se calculan
  try{sitio=await(await fetch('data/sitio.json')).json();citar()}catch{$('#cita-sitio').hidden=true} // sin este archivo no hay cita
  try{indice=await(await fetch('data/indice.json')).json()}catch{$('#resumen').textContent=T.errorLista;return}
  nombres=nombresIniciales();listarNombres();await abrir(ruta(),usoRuta());
  if(location.hash==='#citar')$('#citar').scrollIntoView({behavior:'instant'})})(); // la escena recién ahora tiene su altura
}
