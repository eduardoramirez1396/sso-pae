import { OPERADORES, OPERADORES_DATO } from '../data/tipos-dato.data';
import { Formula, PasoFormula } from '../models/formula.model';
import { Condicion, ContenidoRegla, ItemRegla, Toma } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { conMiles, textoValor } from './valor.util';

export function textoCondicion(c: Condicion, buscar: BuscarDato): string {
  const d = buscar(c.dato);
  if (!d) return 'Condición sin terminar';
  const op = (c.otro ? OPERADORES_DATO : OPERADORES)[d.tipo].find((o) => o.op === c.op)?.t ?? '';
  const valores = c.valores.map((v) => (c.otro ? (buscar(v)?.nombre ?? '') : textoValor(d, v)));
  const texto = c.op === 'entre' ? valores.join(d.tipo === 'fecha' ? ' y el ' : ' y ') : valores.join(' o ');
  return `${d.nombre} ${op} ${texto || '…'}`;
}

export function textoItem(i: ItemRegla, buscar: BuscarDato): string {
  return i.condiciones.map((c) => textoCondicion(c, buscar)).join(` ${i.union} `);
}

const SIGNOS = { mas: '+', menos: '−', por: '×', entre: '÷' } as const;

// Los paréntesis se ponen solos: lo que está antes se calcula primero.
export function textoFormula(f: Formula, buscar: BuscarDato): string {
  const operando = (p: PasoFormula) => (p.dato ? (buscar(p.dato)?.nombre ?? '…') : conMiles(p.numero) || '…');
  let t = '';
  // 2: producto o dato solo · 1: suma o resta · 0: con tope o mínimo
  let nivel = 2;
  f.pasos.forEach((p, k) => {
    const o = operando(p);
    if (!k) return void (t = o);
    const fuerte = p.op === 'por' || p.op === 'entre' || p.op === 'porciento';
    if (p.op === 'dias') t = `días desde ${o} hasta ${t}`;
    else if (p.op === 'anios') t = `años desde ${o} hasta ${t}`;
    else if (p.op === 'tope') t = `${t}, sin pasar de ${o}`;
    else if (p.op === 'minimo') t = `${t}, como mínimo ${o}`;
    else {
      const antes = nivel < (fuerte ? 2 : 1) ? `(${t})` : t;
      t = p.op === 'porciento' ? `${antes} × ${o} %` : `${antes} ${SIGNOS[p.op]} ${o}`;
    }
    nivel = p.op === 'tope' || p.op === 'minimo' || p.op === 'dias' || p.op === 'anios' ? 0 : fuerte ? 2 : 1;
  });
  return t || '…';
}

export function textoToma(c: ContenidoRegla, x: Toma): string {
  return x.formula ? (c.formulas.find((f) => f.id === x.formula)?.nombre ?? '') : textoValor(c.salida, x.valor);
}
