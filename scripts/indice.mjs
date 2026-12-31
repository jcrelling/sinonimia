#!/usr/bin/env node
/* Genera data/indice.json a partir de las fichas.

     node scripts/indice.mjs                          lo pone al día
     node scripts/indice.mjs --agregar genero-especie suma una especie al final

   Qué especies están y en qué orden sale del índice actual: una ficha que no figura ahí
   no se publica sola. Para sacar una especie, borrar su entrada a mano.

   "anteriores" junta los nombres de "cambios" y los de "otrosNombres". Si el índice tiene uno
   que no está en ninguno de los dos, no escribe nada: avisa, para no perderlo.

   "periodos" dice qué relación tuvo la especie con cada uno de esos nombres. Lo muestra el buscador
   sin abrir la ficha. Los años van como en la ficha: app.js los traduce. */
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
const INDICE = join(RAIZ, 'data', 'indice.json');

export const leerFicha = slug => JSON.parse(readFileSync(join(RAIZ, 'data', `${slug}.json`), 'utf8'));
export const leerIndice = () => JSON.parse(readFileSync(INDICE, 'utf8'));
export const tieneDibujo = ficha => existsSync(join(RAIZ, 'img', ficha.imagen));

// Todos los nombres que tuvo la especie, sin el vigente: primero los de sus cambios, en orden de aparición
const nombresAnteriores = ficha =>
  [...new Set([...ficha.cambios.map(c => c.nombre), ...(ficha.otrosNombres ?? [])])].filter(n => n !== ficha.nombre);

// Qué relación tuvo la especie con ese nombre
function periodo({ cambios }, nombre) {
  const propios = cambios.filter(c => !c.paralelo), tramos = [];
  propios.forEach((c, i) => {
    if (c.nombre !== nombre || propios[i - 1]?.nombre === nombre) return;
    tramos.push([c.anio, propios.slice(i).find(x => x.nombre !== nombre)?.anio ?? null]); // null: hasta hoy
  });
  if (tramos.length) return { tramos };
  const paralelo = cambios.find(c => c.paralelo && c.nombre === nombre);
  if (paralelo) return { paralelo: paralelo.anio };
  const lump = cambios.find(c => c.tipo === 'lump' && c.hermanas?.includes(nombre));
  if (lump) return { lump: lump.anio };
  return {}; // está solo en "otrosNombres": el sitio lo muestra como sinónimo
}

// La entrada que corresponde a una ficha. "actual" es la que ya está en el índice
export function armarEntrada(actual, ficha) {
  const { slug, nombre, familia, color, aprobada, anteriores, cambios, dibujo, periodos, comunes, ...otros } = actual;
  const nombres = nombresAnteriores(ficha);
  const tipos = {};
  for (const c of ficha.cambios) tipos[c.tipo] = (tipos[c.tipo] ?? 0) + 1;
  return {
    slug: ficha.slug,
    nombre: ficha.nombre,
    familia: ficha.familia,
    ...(ficha.color ? { color: ficha.color } : {}),
    aprobada: ficha.aprobada === true,
    anteriores: nombres,
    ...otros,
    cambios: tipos,
    ...(tieneDibujo(ficha) ? { dibujo: true } : {}),
    periodos: Object.fromEntries(nombres.map(n => [n, periodo(ficha, n)])),
    comunes: ficha.comunes,
  };
}

// JSON en un renglón, con espacio después de ":" y ","
export function enTexto(v) {
  if (Array.isArray(v)) return `[${v.map(enTexto).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${enTexto(x)}`).join(', ')}}`;
  return JSON.stringify(v);
}

// Dos renglones por especie, con los nombres comunes en el segundo
function renglon({ comunes, ...resto }) {
  const datos = Object.entries(resto).map(([k, v]) => `${JSON.stringify(k)}:${enTexto(v)}`).join(',');
  return `{${datos},\n "comunes":${enTexto(comunes)}}`;
}

function main(args) {
  const agregar = args[0] === '--agregar' ? args.slice(1) : [];
  if (args.length && !agregar.length) throw new Error('Uso: node scripts/indice.mjs [--agregar genero-especie]');

  const actual = leerIndice();
  for (const slug of agregar) {
    if (actual.some(e => e.slug === slug)) throw new Error(`${slug} ya está en el índice.`);
    actual.push({ slug });
  }

  const cambiadas = [], sinFicha = [];
  const nuevo = actual.map(e => {
    let ficha, entrada;
    try {
      ficha = leerFicha(e.slug);
      for (const campo of ['slug', 'nombre', 'familia', 'imagen', 'comunes', 'cambios']) if (!ficha[campo]) throw new Error(`falta "${campo}"`);
      entrada = armarEntrada(e, ficha);
    } catch (error) {
      throw new Error(`data/${e.slug}.json: ${error.message}. No se escribió el índice.`);
    }
    if (enTexto(entrada) !== enTexto(e)) cambiadas.push(e.slug);
    const nombres = (e.anteriores ?? []).filter(n => n !== ficha.nombre && !entrada.anteriores.includes(n));
    if (nombres.length) sinFicha.push(`  ${e.slug}: ${nombres.join(', ')}`);
    return entrada;
  });

  if (sinFicha.length) throw new Error(`Hay nombres en "anteriores" que no están en la ficha:\n${sinFicha.join('\n')}\n`
    + 'Sumalos a "otrosNombres" en la ficha o, si ya no van, borralos del índice. No se escribió el índice.');

  const texto = `[\n${nuevo.map(renglon).join(',\n')}\n]\n`;
  if (texto === readFileSync(INDICE, 'utf8')) console.log('indice.json está al día.');
  else {
    writeFileSync(INDICE, texto);
    console.log('Actualizadas:', cambiadas.join(', ') || 'solo el formato');
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
