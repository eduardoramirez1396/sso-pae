import { Cambio, Evento } from './evento.model';

// Solo lo que de verdad cambió: campo, cómo estaba y cómo queda.
export const cambiosDe = (l: [campo: string, antes: string, ahora: string][]): Cambio[] =>
  l.filter(([, a, b]) => a !== b).map(([campo, a, b]) => ({ campo, antes: a || 'vacío', ahora: b || 'vacío' }));

// Cierra la frase. Si la persona ya escribió el punto, no pone otro.
export const conPunto = (t: string): string => (/[.?!…]$/.test(t) ? t : `${t}.`);

export const textoEvento = (e: Evento): string =>
  [e.detalle, ...(e.cambios ?? []).map((c) => conPunto(`${c.campo}: ${[c.antes, c.ahora].filter(Boolean).join(' → ')}`))]
    .filter(Boolean)
    .join(' ');
