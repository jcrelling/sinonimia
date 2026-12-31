#!/usr/bin/env node
/* Revisa las fichas y data/indice.json. No modifica nada.

     node scripts/validar.mjs

   Termina con error si encuentra un problema. Las imágenes que faltan y las fichas
   que no están en el índice son solo avisos. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, armarEntrada, enTexto, leerFicha, leerIndice, tieneDibujo } from './indice.mjs';

const TIPOS = ['original', 'genero', 'split', 'lump', 'sinonimo', 'revision', 'propuesta'];
const ESTADOS = ['respaldo', 'sinref', 'disputa', 'pendiente'];
const EVIDENCIAS = ['original', 'posteriores'];
const FALTA = ['ninguno', 'detalles', 'cambio', 'historia'];
const IDIOMAS = ['es', 'en', 'pt'];
const NO_SON_FICHAS = ['indice.json', 'familias.json', 'sitio.json'];

const errores = [], avisos = [];
const error = (archivo, mensaje) => errores.push({ archivo, mensaje });
const aviso = (archivo, mensaje) => avisos.push({ archivo, mensaje });

const esObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const esCadena = v => typeof v === 'string' && v.trim() !== '';

/* Años entre los que pudo ocurrir un cambio: "1823", "antes de 1940" (sin límite inferior) o "s. XX" */
function rango(anio) {
  let m;
  if (/^\d{4}$/.test(anio)) return [+anio, +anio];
  if ((m = /^antes de (\d{4})$/.exec(anio))) return [-Infinity, +m[1]];
  if ((m = /^s\. (XVIII|XIX|XXI|XX)$/.exec(anio))) {
    const siglo = { XVIII: 18, XIX: 19, XX: 20, XXI: 21 }[m[1]];
    return [siglo * 100 - 99, siglo * 100];
  }
  return null;
}

/* Un texto traducido es {es, en, pt}. "suelta" dice cuándo se acepta una cadena sin traducir */
function revisarTexto(v, donde, mal, suelta = () => false) {
  if (v === undefined || v === null || v === '') return mal(`falta "${donde}"`);
  if (typeof v === 'string') {
    if (!suelta(v)) mal(`"${donde}" está solo en español: falta la traducción`);
    return;
  }
  if (!esObjeto(v)) return mal(`"${donde}" tiene que ser un texto`);
  for (const i of IDIOMAS) if (!esCadena(v[i])) mal(`falta la traducción "${i}" de "${donde}"`);
}
const siempre = () => true;            // nombres propios y títulos bibliográficos
const sinPalabras = v => !/\p{L}/u.test(v); // "1931"

function revisarAsteriscos(v, donde, mal) {
  if (typeof v === 'string') {
    if ((v.split('*').length - 1) % 2) mal(`asteriscos impares en "${donde}"`);
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) revisarAsteriscos(x, Array.isArray(v) ? `${donde}[${k}]` : donde ? `${donde}.${k}` : k, mal);
  }
}

function revisarCambio(c, carriles, mal) {
  for (const campo of ['anio', 'tipo', 'nombre', 'carril', 'estado']) if (!esCadena(c[campo])) mal(`falta "${campo}"`);
  if (esCadena(c.tipo) && !TIPOS.includes(c.tipo)) mal(`el tipo "${c.tipo}" no existe`);
  if (esCadena(c.estado) && !ESTADOS.includes(c.estado)) mal(`el estado "${c.estado}" no existe`);
  if (esCadena(c.carril) && !carriles.includes(c.carril)) mal(`el carril "${c.carril}" no está en "carriles"`);

  revisarTexto(c.autoridad, 'autoridad', mal, siempre);
  revisarTexto(c.decision, 'decision', mal, sinPalabras);
  revisarTexto(c.resumen, 'resumen', mal);
  revisarTexto(c.detalle, 'detalle', mal);
  if (c.entrada !== undefined) revisarTexto(c.entrada, 'entrada', mal);
  if (c.motivo === null) revisarTexto(c.sinMotivo, 'sinMotivo', mal);
  else revisarTexto(c.motivo, 'motivo', mal);

  const docs = Array.isArray(c.docs) ? c.docs : [];
  if (!Array.isArray(c.docs)) mal('falta "docs"');
  docs.forEach((d, i) => {
    if (!esObjeto(d)) return mal(`docs[${i}] tiene que ser {t, u, v}`);
    revisarTexto(d.t, `docs[${i}].t`, mal, siempre);
    if (typeof d.v !== 'boolean') mal(`falta "docs[${i}].v" (true o false)`);
  });

  if (c.estado === 'respaldo') {
    if (!docs.some(d => d?.v === true)) mal('está en "respaldo", pero ningún documento tiene "v": true');
    if (!esCadena(c.evidencia)) mal('falta "evidencia"');
    else if (!EVIDENCIAS.includes(c.evidencia)) mal(`la evidencia "${c.evidencia}" no existe`);
  }
  if (c.estado === 'disputa' && !(Array.isArray(c.versiones) && c.versiones.length)) mal('está en "disputa", pero no tiene versiones');
  if (Array.isArray(c.versiones)) c.versiones.forEach((v, i) => {
    revisarTexto(v?.q, `versiones[${i}].q`, mal, siempre);
    revisarTexto(v?.t, `versiones[${i}].t`, mal);
  });
}

function revisarFicha(f, slug, archivo) {
  const mal = m => error(archivo, m);
  if (!esObjeto(f)) return mal('la ficha tiene que ser un objeto');

  for (const campo of ['slug', 'nombre', 'familia', 'imagen', 'vigencia']) if (!esCadena(f[campo])) mal(`falta "${campo}"`);
  if (esCadena(f.slug) && f.slug !== slug) mal(`"slug" es "${f.slug}" y no coincide con el nombre del archivo`);
  if (typeof f.aprobada !== 'boolean') mal('falta "aprobada" (true o false)');
  if (f.falta !== undefined && !FALTA.includes(f.falta)) mal(`"falta" no puede ser "${f.falta}": usar ${FALTA.join(', ')}`);
  if (f.falta !== undefined && f.aprobada === true) aviso(archivo, 'está aprobada: sacar "falta", que es solo para borradores');
  if (!esObjeto(f.comunes)) mal('falta "comunes"');
  else if (!esCadena(f.comunes.en)) mal('falta "comunes.en"');
  if (!Array.isArray(f.carriles) || !f.carriles.length) mal('falta "carriles"');
  if (f.otrosNombres !== undefined && !(Array.isArray(f.otrosNombres) && f.otrosNombres.length && f.otrosNombres.every(esCadena)))
    mal('"otrosNombres" tiene que ser una lista de nombres; si no hay, se omite');
  revisarAsteriscos(f, '', mal);
  if (esCadena(f.imagen) && !tieneDibujo(f)) aviso(archivo, `falta la imagen img/${f.imagen}`);

  if (!Array.isArray(f.cambios) || !f.cambios.length) return mal('falta "cambios"');
  const carriles = Array.isArray(f.carriles) ? f.carriles : [];
  let desde = -Infinity, previo;
  f.cambios.forEach((c, i) => {
    const malCambio = m => mal(`cambio ${i + 1} (${c?.anio ?? 'sin año'}): ${m}`);
    if (!esObjeto(c)) return malCambio('tiene que ser un objeto');
    revisarCambio(c, carriles, malCambio);
    if (!esCadena(c.anio)) return;
    const r = rango(c.anio);
    if (!r) return malCambio(`no se entiende el año "${c.anio}": usar "1823", "antes de 1940" o "s. XX"`);
    if (r[1] < desde) malCambio(`los años están desordenados: viene después de ${previo}`);
    if (r[0] > desde) [desde, previo] = [r[0], c.anio];
  });

  const ultimo = f.cambios.filter(c => esObjeto(c) && !c.paralelo).at(-1);
  if (!ultimo) mal('todos los cambios son paralelos: ninguno lleva al nombre vigente');
  else if (ultimo.nombre !== f.nombre) mal(`el último cambio no paralelo termina en "${ultimo.nombre}", pero el nombre vigente es "${f.nombre}"`);
}

function revisarIndice(indice, fichas) {
  const archivo = 'data/indice.json', vistas = new Set();
  if (!Array.isArray(indice)) return error(archivo, 'tiene que ser una lista');
  for (const e of indice) {
    if (!esCadena(e?.slug)) { error(archivo, 'hay una entrada sin "slug"'); continue; }
    if (vistas.has(e.slug)) error(archivo, `${e.slug} está repetida`);
    vistas.add(e.slug);
    if (!fichas.has(e.slug)) { error(archivo, `${e.slug} no tiene ficha`); continue; }
    const ficha = fichas.get(e.slug);
    // con la ficha rota no hay con qué comparar: su error ya está informado
    if (!esObjeto(ficha) || !esCadena(ficha.imagen) || !Array.isArray(ficha.cambios) || !ficha.cambios.every(esObjeto)
      || !Array.isArray(ficha.otrosNombres ?? [])) continue;
    const debe = armarEntrada(e, ficha);
    if (e.dibujo === true && !debe.dibujo) debe.dibujo = true; // imagen que falta: ya hay un aviso
    for (const campo of new Set([...Object.keys(e), ...Object.keys(debe)]))
      if (enTexto(e[campo]) !== enTexto(debe[campo])) error(archivo, `${e.slug}: "${campo}" no coincide con la ficha. Correr: node scripts/indice.mjs`);
  }
  for (const slug of fichas.keys()) if (!vistas.has(slug)) aviso(`data/${slug}.json`, 'no está en indice.json, así que el sitio no la muestra');
}

const fichas = new Map();
for (const nombre of readdirSync(join(RAIZ, 'data')).filter(n => n.endsWith('.json') && !NO_SON_FICHAS.includes(n)).sort()) {
  const slug = nombre.slice(0, -5), archivo = `data/${nombre}`;
  fichas.set(slug, null);
  try { fichas.set(slug, leerFicha(slug)); } catch (e) { error(archivo, `no se pudo leer: ${e.message}`); continue; }
  revisarFicha(fichas.get(slug), slug, archivo);
}
try { revisarIndice(leerIndice(), fichas); } catch (e) { error('data/indice.json', `no se pudo leer: ${e.message}`); }

// En GitHub Actions, "::error" y "::warning" marcan el archivo en la página del pull request
const enGitHub = process.env.GITHUB_ACTIONS === 'true';
const mostrar = (l, tipo, rotulo) => l.forEach(({ archivo, mensaje }) => console.log(enGitHub
  ? `::${tipo} file=${archivo}::${`${archivo}: ${mensaje}`.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}`
  : `${rotulo} ${archivo}: ${mensaje}`));
mostrar(avisos, 'warning', 'Aviso:');
mostrar(errores, 'error', 'Error:');
console.log(`\n${fichas.size} fichas, ${errores.length} errores, ${avisos.length} avisos.`);
process.exitCode = errores.length ? 1 : 0;
