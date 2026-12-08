import { limpio } from '@features/reglas/utils/valor.util';
import { Norma, Respaldo } from '../models/norma.model';
import { cita } from './cita.util';

export const MAXIMO_RESPALDOS = 5;

// El sustento se guarda como texto, para que una versión publicada diga siempre lo mismo. Aquí se reconoce cada norma.
export function leerSustento(texto: string, normas: Norma[]): Respaldo[] {
  const conocidas = normas
    .flatMap((n) => [cita(n), ...(n.antes ?? [])].map((c) => ({ id: n.id, c: limpio(c) })))
    .sort((a, b) => b.c.length - a.c.length);
  return texto
    .split(';')
    .map((t) => t.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/\.$/, ''))
    .filter(Boolean)
    .map((t) => {
      const l = limpio(t);
      const n = conocidas.find((x) => l === x.c || l.startsWith(`${x.c}, `));
      return n ? { norma: n.id, texto: t.slice(0, n.c.length), parte: t.slice(n.c.length + 2) } : { texto: t, parte: '' };
    });
}

export function escribirSustento(l: Respaldo[], normas: Norma[]): string {
  return l
    .map((r) => {
      const n = normas.find((x) => x.id === r.norma);
      return [n ? cita(n) : r.texto, r.parte.replace(/;/g, ',').trim()].filter(Boolean).join(', ');
    })
    .join('; ');
}
