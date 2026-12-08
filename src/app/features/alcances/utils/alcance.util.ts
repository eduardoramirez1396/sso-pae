import { palabras, parecidas } from '@shared/utils/palabras.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { ALCANCES, FRASES, LUGAR } from '../data/alcances.data';
import { ICONOS_ALCANCE, SIN_ICONO } from '../data/iconos-alcance.data';
import { Alcance, AlcanceEnTexto } from '../models/alcance.model';

// Dentro de una frase: vehículo, pero UGEL se queda como está.
const enFrase = (n: string) => (/^\p{Lu}{2}/u.test(n) ? n : n.charAt(0).toLocaleLowerCase('es') + n.slice(1));

export function enTexto(a: Alcance): AlcanceEnTexto {
  const igual = a.id === LUGAR || ALCANCES.some((x) => x.id === a.id && x.nombre === a.nombre);
  const n = enFrase(a.nombre);
  const propias = { pregunta: `Qué ${n}`, pista: 'Escribe su código o su nombre y pulsa Enter', dato: a.nombre };
  return { ...a, t: a.nombre, ...(igual ? FRASES[a.id] : { ...propias, uno: `en ${n} `, varios: `en ${n} ` }) };
}

// Un vehículo y vehículo son lo mismo.
export const nombreAlcance = (t: string): string => textoCatalogo(textoCatalogo(t).replace(/^(un|una|el|la|los|las)\s+/i, ''));

export function mismoAlcance(a: string, b: string): boolean {
  const [x, y] = [a, b].map((t) => sinTildes(nombreAlcance(t)));
  return [x, `${x}s`, `${x}es`].includes(y) || [`${y}s`, `${y}es`].includes(x);
}

export function iconoPara(nombre: string): string {
  const dichas = palabras(nombre);
  return ICONOS_ALCANCE.find((i) => dichas.some((p) => i.dice.some((d) => parecidas(p.limpia, d))))?.id ?? SIN_ICONO;
}
