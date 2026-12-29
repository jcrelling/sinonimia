#!/usr/bin/env python3
"""Pone al día data/indice.json. Correrlo después de cambiar una ficha o de agregar un dibujo:

    python3 herramientas/indice.py            actualiza "cambios" y "dibujo"
    python3 herramientas/indice.py --revisar  solo avisa, no escribe

"cambios" cuenta los de cada tipo en la ficha; "dibujo" dice si existe img/<imagen>.
El resto no lo toca: si nombre, familia, comunes, color o anteriores no coinciden con la ficha, lo informa.
No agrega especies: eso se decide a mano."""
import json, sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
INDICE = RAIZ / 'data' / 'indice.json'


def en_texto(v):
    return json.dumps(v, ensure_ascii=False)


def renglon(e):  # dos renglones por especie, con los nombres comunes en el segundo
    datos = ','.join(f'"{k}":{en_texto(v)}' for k, v in e.items() if k != 'comunes')
    return '{' + datos + ',\n "comunes":' + en_texto(e['comunes']) + '}'


def main():
    solo_revisar = '--revisar' in sys.argv[1:]
    viejo = INDICE.read_text(encoding='utf-8')
    salida, avisos, cambiadas = [], [], []
    for e in json.loads(viejo):
        slug = e['slug']
        try:
            ficha = json.loads((RAIZ / 'data' / f'{slug}.json').read_text(encoding='utf-8'))
        except (OSError, ValueError) as error:
            avisos.append(f'{slug}: no se pudo leer la ficha ({error})')
            salida.append(e)
            continue
        for campo in ('nombre', 'familia', 'comunes', 'color'):
            if e.get(campo) != ficha.get(campo):
                avisos.append(f'{slug}: "{campo}" no coincide con el de la ficha')
        for nombre in sorted({c['nombre'] for c in ficha['cambios']} - {e['nombre'], *e['anteriores']}):
            avisos.append(f'{slug}: "{nombre}" no está en "anteriores"')
        nueva = {k: v for k, v in e.items() if k not in ('cambios', 'dibujo', 'comunes')}
        nueva['cambios'] = dict(Counter(c['tipo'] for c in ficha['cambios']))
        if (RAIZ / 'img' / ficha['imagen']).is_file():
            nueva['dibujo'] = True
        nueva['comunes'] = e['comunes']
        if nueva != e:
            cambiadas.append(slug)
        salida.append(nueva)
    for a in avisos:
        print('Revisar:', a)
    nuevo = '[\n' + ',\n'.join(map(renglon, salida)) + '\n]\n'
    if nuevo == viejo:
        print('indice.json está al día.')
    elif solo_revisar:
        print('Falta actualizar:', ', '.join(cambiadas) or 'solo el formato')
    else:
        INDICE.write_text(nuevo, encoding='utf-8')
        print('Actualizadas:', ', '.join(cambiadas) or 'solo el formato')
    return 1 if avisos or (solo_revisar and nuevo != viejo) else 0


if __name__ == '__main__':
    sys.exit(main())
