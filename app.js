{
const $=s=>document.querySelector(s), raiz=document.documentElement;
const quieto=matchMedia('(prefers-reduced-motion:reduce)');
const TIPO={original:'Descripción original',genero:'Cambio de género',split:'Split: una especie se separa',lump:'Lump: varias especies se unen en una',revision:'Revisión, sin cambio de nombre',propuesta:'Propuesta'};
const ESTADO={respaldo:'Con respaldo',sinref:'Sin referencia',disputa:'En disputa',pendiente:'Pendiente'};
const HERMANAS={split:'Se separa de',lump:'Nombres que se unen'};
let familias={},indice=[],esp=null,paso=0,reloj=0,trazos=[],ramas=[],activa=null; // activa: {i: rama elegida, hoy: si está en su nombre actual}

// Los datos entran siempre como texto; *así* se pone en cursiva.
const el=(t,c,...h)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...h.filter(x=>x!=null));return e};
const rico=s=>s.split('*').map((x,i)=>i%2?el('i','',x):x);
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
      let n=c.hermanas.filter(x=>corto(x)!==corto(c.nombre));
      if(n.length>8)n=[...n.slice(0,7),`y ${n.length-7} más`];
      n.forEach(x=>{const grupo=/^y \d/.test(x),r={n:grupo?x:corto(x),nombre:x,desde:i,hasta:null,hoy:hoy[corto(x)],antes:previo,grupo};ramas.push(r);abiertas.set(r.n,r)})}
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
    if(r.hoy&&b==null){const t=svg('text',{x:borde,y:y+20,'text-anchor':'end',class:'rama'},'hoy '+corto(r.hoy));puntoHoy=svg('circle',{cx:borde,cy:y,r:5});for(const m of[t,puntoHoy]){m.dataset.i=fin;marcas.push(m)}}
    const lineas=trazar(d,'hermana',t=>C.map((_,k)=>k<clave?0:(b!=null&&k>=b)||k===fin?t:curva+X(k)-X(a)),...marcas);
    Object.assign(trazos.at(-1),{rama:ri,punto,puntoHoy});
    const toca=svg('path',{d,class:'toca'});toca.onclick=()=>tocarRama(ri);
    toca.onpointerenter=()=>lineas[1].classList.add('cerca');toca.onpointerleave=()=>lineas[1].classList.remove('cerca');s.append(toca);
    const t=el('button','toque');t.type='button';t.dataset.rama=ri;
    const izqT=a!=null?X(a)-14:Math.max(0,x0-100),arriba=a!=null?fino-6:holgado?fino/2:9;
    t.style.cssText=`left:${izqT}px;top:${y-arriba}px;width:${(b!=null?X(b)-16:borde+6)-izqT}px;height:${a!=null?fino-1+(r.hoy?20:0):fino-1}px`;
    t.setAttribute('aria-label',r.grupo?`Ver las otras especies del split de ${C[a].anio}`:`${vieneDe(r)?'Ir a la historia de':'Seguir a'} ${r.nombre}`+(r.hoy?`, hoy ${r.hoy}`:''));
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
    s.append(svg('path',{class:'par',d:`M${a} ${y}`+tramo(a,y,X(i),Y(c.carril))+tramo(X(i),Y(c.carril),b,y)}))});
  trazar(d,'propia',t=>partes.map((p,i)=>i===fin?t:i?largo(p):0));

  L.forEach(k=>{const i=C.findIndex(c=>c.carril===k);if(i<0)return;
    const entra=ramas.find(r=>r.desde==null&&r.n===k);
    if(entra)return; // el nombre ya está junto a la línea que entra
    const baja=i>0&&!C[i].paralelo&&Y(k)>Y(via[i-1]);
    s.append(svg('text',{x:i?X(i):X(0)-10,y:Y(k)+(baja?28:-18),'text-anchor':i===0?'start':i===fin?'end':'middle'},k))});
  $('#nodos').replaceChildren(...toques,...C.map((c,i)=>{
    const b=el('button','nodo '+c.estado),t=el('span','',...(/^antes de /.test(c.anio)?[el('small','','antes de'),c.anio.slice(9)]:[c.anio])),y=Y(c.carril);b.type='button';
    b.style.left=X(i)+'px';b.style.top=y+'px';t.style.top=(H-y+2)+'px';
    b.setAttribute('aria-label',`${c.anio}, ${c.nombre}. ${TIPO[c.tipo]}. ${ESTADO[c.estado]}`+(c.hermanas?`. ${HERMANAS[c.tipo]}: ${c.hermanas.map(n=>n+(c.hermanasHoy?.[n]?`, hoy ${c.hermanasHoy[n]}`:'')).join(', ')}`:''));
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
  $('#anio').textContent=c.anio;$('#tipo').textContent=TIPO[c.tipo]+(c.estado==='respaldo'?'':'. '+ESTADO[c.estado]);
  $('#resumen').replaceChildren(...rico(c.resumen));
  ponerNombre(c.nombre,animar);marcar();
  $('#anterior').disabled=paso===0;$('#siguiente').disabled=paso===esp.cambios.length-1}
// Encabezado: la especie de la ficha o, en una rama, de dónde sale
function presentar(rama){$('#comun').replaceChildren(...(rama?['Otra especie',el('span','',`En la historia de ${esp.nombre}`)]:[esp.comun,esp.familia?el('span','','Familia '+esp.familia):'']))}
function irRama(i,hoy=false,animar=!quieto.matches){
  const r=ramas[i],C=esp.cambios,sale=r.desde!=null,c=C[r.desde??r.hasta],nombre=hoy?r.hoy:r.nombre;
  activa={i,hoy};paso=hoy?C.length-1:r.desde??r.hasta;presentar(true);
  $('#anio').textContent=hoy?'Hoy':sale?c.anio:/^antes/.test(c.anio)?c.anio:(/^\d/.test(c.anio)?'Hasta ':'Hasta el ')+c.anio;
  $('#tipo').textContent=(hoy?'Nombre actual':sale?'Surge de un split':'Se une en un lump')+(hoy||c.estado==='respaldo'?'':'. '+ESTADO[c.estado]);
  const ficha=fichaDe(r);
  const texto=hoy?`Es la especie que se separó como *${r.nombre}* en ${c.anio}.`
    :!sale?`Se contaba como una especie aparte hasta que se unió con *${C[r.hasta-1].nombre}*.`
    :corto(r.antes)===r.n?`Conserva el nombre que hasta ${c.anio} reunía a las ${c.hermanas.length+1} especies del split.`
    :`Hasta ${c.anio} formaba parte de *${r.antes}*.`;
  $('#resumen').replaceChildren(...rico(texto+(ficha?'':' Todavía no tiene ficha propia.')));
  const a=$('#ficha');a.hidden=!ficha;if(ficha){a.href='#'+ficha.slug;a.textContent='Abrir su historia completa'}
  ponerNombre(nombre,animar);marcar();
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
function parar(){clearInterval(reloj);reloj=0;$('#play').textContent='Reproducir'}
function reproducir(){
  if(activa||paso===esp.cambios.length-1)ir(0);
  $('#play').textContent='Pausar';clearInterval(reloj);
  reloj=setInterval(()=>{ir(paso+1);if(paso===esp.cambios.length-1)parar()},3200)}
$('#play').onclick=()=>reloj?parar():reproducir();
$('#anterior').onclick=()=>mover(-1);
$('#siguiente').onclick=()=>mover(1);
$('#escena').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(!d)return;e.preventDefault();mover(d);if(e.target.closest('#nodos'))$('#nodos [aria-current]')?.focus()});
$('#ver').onclick=e=>{e.preventDefault();parar();const r=activa&&ramas[activa.i],d=$('#lista').children[r?r.desde??r.hasta:paso];d.open=true;d.scrollIntoView({behavior:quieto.matches?'auto':'smooth',block:'start'});d.firstChild.focus({preventScroll:true})};

/* ---------- Detalle de cada cambio ---------- */
function listar(){
  $('#lista').replaceChildren(...esp.cambios.map(c=>{
    const bloque=(t,...h)=>el('section','',el('h3','',t),...h);
    const sum=el('summary','',el('span','a',c.anio),el('span','',el('span','nom',c.nombre),el('span','k',TIPO[c.tipo])),el('span','estado '+c.estado,ESTADO[c.estado]));
    const izq=el('div','',bloque('Qué pasó',el('p','',...rico(c.detalle))));
    if(c.hermanas)izq.append(bloque(HERMANAS[c.tipo],el('p','',...c.hermanas.flatMap((n,i)=>[i?', ':'',el('i','',n),...(c.hermanasHoy?.[n]?[' (hoy ',el('i','',c.hermanasHoy[n]),')']:[])]))));
    if(c.motivo)izq.append(bloque('Por qué',el('p','',...rico(c.motivo))));
    if(c.sinMotivo)izq.append(bloque('Por qué: sin referencia',el('p','',...rico(c.sinMotivo))));
    if(c.versiones)izq.append(bloque('Las dos versiones',...c.versiones.map(v=>el('div','version',el('b','',v.q),...rico(v.t)))));
    izq.append(bloque('Documentos',el('ul','',...c.docs.map(d=>{let t=d.t;if(d.u){t=el('a','',d.t);t.href=d.u;t.target='_blank';t.rel='noopener'}
      return el('li','',t,d.v?null:el('small','','Citado por otra fuente. Falta consultar el original.'))}))));
    const dl=el('dl');[['Quién lo decidió',c.autoridad],['Fecha de la decisión',c.decision||'Sin referencia'],['En eBird',c.ebird||'Anterior a eBird']].forEach(([k,v])=>dl.append(el('div','',el('dt','',k),el('dd','',v))));
    return el('details','',sum,el('div','ficha',izq,dl))}))}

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
function pintarFondo(e){
  const c=hex(e.color)||hex(familias[e.familia]),noche=!c||oscuro(c),s=raiz.style;
  s.setProperty('--campo',c||calculado(e.familia));s.setProperty('--tinta',noche?'#fff':'#1b1c12');s.setProperty('--punto',noche?'#ffc67e':'#fff')}

/* ---------- Carga y rutas ---------- */
async function abrir(slug){
  parar();
  try{const r=await fetch(`data/${slug}.json`);if(!r.ok)throw 0;esp=await r.json()}
  catch{$('#resumen').textContent='No se pudo cargar la ficha. Recargá la página para volver a intentar.';return}
  pintarFondo(esp);ponerImagen(esp.imagen||slug+'.webp');
  $('#vigencia').textContent=esp.vigencia;$('#borrador').hidden=esp.aprobada;
  $('#nota-paralelo').hidden=!esp.cambios.some(c=>c.paralelo);
  $('#nota-ramas').hidden=!esp.cambios.some(c=>c.hermanas);
  $('#nombre').replaceChildren();delete $('#nombre').dataset.n;
  paso=0;activa=null;ramas=armarRamas(esp.cambios);listar();dibujarMapa();
  if(quieto.matches)ir(esp.cambios.length-1);else{ir(0,false);reproducir()}}
const ruta=()=>{const h=location.hash.slice(1);if(h==='cambios'||h==='glosario')return esp?null:indice[0].slug;return indice.some(x=>x.slug===h)?h:indice[0].slug};
addEventListener('hashchange',()=>{const r=ruta();if(r&&r!==esp?.slug)abrir(r)});

/* ---------- Búsqueda: también encuentra nombres anteriores ---------- */
const inp=$('#busqueda'),ul=$('#sugerencias');let op=[],sel=-1;
const llano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function sugerir(){
  const q=llano(inp.value);
  op=indice.map(x=>({...x,via:q&&!llano(x.nombre).includes(q)?x.anteriores.find(a=>llano(a).includes(q)):null})).filter(x=>!q||x.via||llano(x.nombre+' '+x.comun).includes(q));
  sel=q&&op.length?0:-1;
  ul.replaceChildren(...(op.length?op.map((x,i)=>{const li=el('li','',el('span','nom',x.nombre),el('small','',x.via?`Antes ${x.via}. ${x.comun}`:x.comun));li.id='op'+i;li.setAttribute('role','option');li.onpointerdown=e=>{e.preventDefault();elegir(i)};return li})
    :[el('li','nada','Todavía no hay una ficha con ese nombre. Por ahora podés ver '+indice.map(x=>x.nombre).join(', ')+'.')]));
  ul.hidden=false;inp.setAttribute('aria-expanded','true');pintar()}
function pintar(){[...ul.children].forEach((l,i)=>l.setAttribute('aria-selected',i===sel));sel>=0?inp.setAttribute('aria-activedescendant','op'+sel):inp.removeAttribute('aria-activedescendant')}
function cerrar(){ul.hidden=true;inp.setAttribute('aria-expanded','false')}
function elegir(i){const x=op[i];if(!x)return;inp.value='';cerrar();inp.blur();if(x.slug===esp?.slug){parar();ir(0);reproducir()}else location.hash=x.slug;scrollTo({top:0})}
inp.oninput=inp.onfocus=sugerir;inp.onblur=cerrar;
inp.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(ul.hidden)return sugerir();if(op.length){sel=(sel+(e.key==='ArrowDown'?1:-1)+op.length)%op.length;pintar()}}else if(e.key==='Escape')cerrar()};
$('#form-busqueda').onsubmit=e=>{e.preventDefault();if(ul.hidden)sugerir();else elegir(Math.max(sel,0))};

const ro=new ResizeObserver(dibujarMapa);ro.observe($('#mapa'));
(async()=>{
  try{familias=await(await fetch('data/familias.json')).json()}catch{} // sin este archivo, los colores se calculan
  try{indice=await(await fetch('data/indice.json')).json()}catch{$('#resumen').textContent='No se pudo cargar el listado de especies. Recargá la página para volver a intentar.';return}abrir(ruta())})();
}
