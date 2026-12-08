import { ContenidoRegla } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { textoCondicion, textoFormula } from './describir.util';
import { Revision } from './revisar.util';

const usa = (c: { dato: string; otro?: boolean; valores?: string[] }, id: string) =>
  c.dato === id || (!!c.otro && !!c.valores?.includes(id));

// Dónde y cómo usa una regla a un dato o a otra regla.
export function usosDe(c: ContenidoRegla, id: string, buscar: BuscarDato): { donde: string; t: string }[] {
  const items = c.tipo === 'tabla' ? c.items : [];
  return [
    ...items.flatMap((i, k) =>
      i.condiciones.filter((x) => usa(x, id)).map((x) => ({ donde: `Ítem ${k + 1}`, t: textoCondicion(x, buscar) })),
    ),
    ...c.formulas.filter((f) => f.pasos.some((p) => usa(p, id))).map((f) => ({ donde: f.nombre || 'Fórmula', t: textoFormula(f, buscar) })),
  ];
}

// La conexión está puesta pero falta decir qué hacer con ella.
export function usoPendiente(c: ContenidoRegla, id: string, r: Revision): boolean {
  return (
    c.items.some((i) => i.condiciones.some((x) => usa(x, id) && (r.condiciones[x.id] || r.items[i.id]))) ||
    c.formulas.some((f) => f.pasos.some((p) => usa(p, id)) && f.pasos.some((p) => r.pasos[p.id]))
  );
}
