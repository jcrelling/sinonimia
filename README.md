# Sinonimia

**Historia de un nombre.** Un sitio que muestra, en una línea de tiempo, cómo llegó un ave a su nombre científico actual: la descripción original, los cambios de género, las especies que se separaron o se unieron, y los documentos que respaldan cada paso.

Sitio: https://jcrelling.github.io/sinonimia/

- Cuenta la historia de la clasificación, no la filogenia.
- El nombre vigente es el de [AviList](https://www.avilist.org/).
- El alcance es mundial. Se empezó por las aves de Argentina.
- Es un proyecto personal e independiente. No es un producto de AviList, de eBird ni del Cornell Lab of Ornithology, ni cuenta con su respaldo.

## Verlo en tu computadora

El sitio es estático: no hay nada que instalar ni compilar. Abrir `index.html` directamente no funciona, porque el navegador no deja leer los datos; hace falta un servidor local. Desde la carpeta del proyecto:

    python3 -m http.server 8000

Después, entrá a http://localhost:8000.

Los scripts de `scripts/` necesitan [Node.js](https://nodejs.org/) y no usan dependencias. Se probaron con Node 22 y en GitHub corren con Node 24.

## Sumar una especie

Cada especie es una ficha: un archivo `data/genero-especie.json`.

1. **Creá la ficha.** Podés partir de [`data/tinamotis-ingoufi.json`](data/tinamotis-ingoufi.json), que tiene un solo cambio, o de [`data/ardea-ibis.json`](data/ardea-ibis.json), que tiene varios y uno en disputa. Dejá `"aprobada": false`: toda ficha es un borrador hasta que la apruebe el autor del sitio.
2. **Revisala:**

       node scripts/validar.mjs

   Si está bien, termina sin errores. Avisa que la ficha no está en el índice: es lo esperado hasta el paso 3.
3. **Sumala al sitio.** Una ficha que no está en `data/indice.json` no se muestra. Este comando la agrega:

       node scripts/indice.mjs --agregar genero-especie

4. **Mirala** en http://localhost:8000/#genero-especie y volvé a correr `node scripts/validar.mjs`.

Si después cambiás una ficha o agregás un dibujo, corré `node scripts/indice.mjs` para poner al día el índice. No lo edites a mano, salvo para sacar una especie o cambiar el orden.

La misma revisión corre en GitHub con cada push y cada pull request.

### Reglas de contenido

- Cada cambio lleva los documentos que lo respaldan. En `docs`, `"v": true` quiere decir que se consultó ese documento; `"v": false`, que se lo conoce porque otra fuente lo cita.
- El motivo va solo si un documento lo dice; nunca se deduce. Si no se conoce, `"motivo": null`, y `sinMotivo` explica qué falta.
- `autoridad` y `decision` dicen quién tomó la decisión y cuándo. La fecha en que el cambio entró en la lista va aparte, en `entrada`.
- Los textos van en español, inglés y portugués, con palabras propias. No copies textos de las fuentes.
- `*texto*` se muestra en cursiva: usalo para los nombres científicos.
- Los nombres comunes van por idioma y región (`en`, `es_AR`, `pt_BR`...). `en` es obligatorio. Si falta el de un país, no lo completes con el de otro.
- El buscador encuentra los nombres que figuran en los cambios. Si la especie tuvo otro que no aparece ahí, como una grafía errónea muy difundida, va en `otrosNombres`, una lista opcional de la ficha.

### Campos de cada cambio

| Campo | Contenido |
|---|---|
| `anio` | `"1823"`, `"antes de 1940"` o `"s. XX"` |
| `tipo` | `original`, `genero`, `split`, `lump`, `sinonimo`, `revision` o `propuesta` |
| `nombre` | Nombre completo después del cambio |
| `carril` | Fila de la línea de tiempo: una de las de `carriles` |
| `paralelo` | `true` si el nombre convivió con el principal; si no, se omite |
| `estado` | `respaldo`, `sinref` (sin referencia), `disputa` o `pendiente` |
| `evidencia` | Solo con `respaldo`: `original` si se consultó el trabajo que hizo el cambio, `posteriores` si se lo conoce por obras posteriores |
| `versiones` | Solo con `disputa`: una entrada `{q, t}` por postura, con quién la sostiene y su argumento |
| `resumen` | Una o dos frases para quien no sabe taxonomía |
| `detalle` | Qué pasó, con los datos técnicos |

## Reportar un error

- **Desde el sitio:** abrí la especie y tocá "Avisar de un error", debajo de sus cambios. Se arma un correo con la especie y el cambio que estás viendo.
- **Desde GitHub:** abrí un [issue](https://github.com/jcrelling/sinonimia/issues).

Contá qué especie es, qué cambio (el año alcanza), qué está mal y, si es un dato taxonómico, qué documento lo muestra. Sin un documento, el dato no se puede corregir, pero el aviso sirve igual para revisarlo.

## Licencia

| Material | Licencia |
|---|---|
| Textos y líneas de tiempo | [CC BY 4.0](LICENSES/CC-BY-4.0.txt) |
| Ilustraciones | [CC BY-NC 4.0](LICENSES/CC-BY-NC-4.0.txt) |
| Código | [GPL 3.0](LICENSES/GPL-3.0-only.txt) |

Los nombres comunes y los datos de AviList no son de este sitio y tienen sus propias condiciones. El detalle está en [LICENCIA.md](LICENCIA.md); cómo citar el sitio, en su sección ["Cómo citar"](https://jcrelling.github.io/sinonimia/#citar).
