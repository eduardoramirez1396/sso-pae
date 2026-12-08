import { operadoresDe, OPERADORES_DATO } from '../data/tipos-dato.data';
import { Formula, PasoFormula } from '../models/formula.model';
import { Condicion, ContenidoRegla, ItemRegla, Toma } from '../models/regla.model';
import { BuscarDato } from './contexto.util';
import { conMiles, textoValor } from './valor.util';

export function textoCondicion(c: Condicion, buscar: BuscarDato): string {
  const d = buscar(c.dato);
  if (!d) return 'Condición sin terminar';
  const op = (c.otro ? OPERADORES_DATO[d.tipo] : operadoresDe(d)).find((o) => o.op === c.op)?.t ?? '';
  const valores = c.valores.map((v) => (c.otro ? (buscar(v)?.nombre ?? '') : textoValor(d, v)));
  const texto = c.op === 'entre' ? valores.join(d.tipo === 'fecha' ? ' y el ' : ' y ') : valores.join(' o ');
  return `${d.nombre} ${op} ${texto || '…'}`;
}

export function textoItem(i: ItemRegla, buscar: BuscarDato): string {
  return i.condiciones.map((c) => textoCondicion(c, buscar)).join(` ${i.union} `);
}

const SIGNOS = { mas: '+', menos: '−', por: '×', entre: '÷', masHabiles: '+', menosHabiles: '−' } as const;

const ENTRE_FECHAS = { dias: 'días', anios: 'años', habiles: 'días hábiles' } as const;

// Los paréntesis se ponen solos: lo que está antes se calcula primero.
export function textoFormula(f: Formula, buscar: BuscarDato): string {
  const operando = (p: PasoFormula) => (p.dato ? (buscar(p.dato)?.nombre ?? '…') : conMiles(p.numero) || '…');
  let t = '';
  // 2: producto o dato solo · 1: suma o resta · 0: con tope o mínimo
  let nivel = 2;
  let fecha = false;
  f.pasos.forEach((p, k) => {
    let o = operando(p);
    if (!k) {
      fecha = buscar(p.dato)?.tipo === 'fecha';
      return void (t = o);
    }
    // A una fecha se le suman o restan días.
    const habiles = p.op === 'masHabiles' || p.op === 'menosHabiles';
    if (fecha && p.numero) o += `${p.numero === '1' ? ' día' : ' días'}${habiles ? (p.numero === '1' ? ' hábil' : ' hábiles') : ''}`;
    else if (habiles) o += ' en días hábiles';
    const cuenta = p.op === 'dias' || p.op === 'anios' || p.op === 'habiles' ? ENTRE_FECHAS[p.op] : '';
    if (cuenta) fecha = false;
    const fuerte = p.op === 'por' || p.op === 'entre' || p.op === 'porciento';
    if (p.op === 'dias' || p.op === 'anios' || p.op === 'habiles') t = `${cuenta} desde ${o} hasta ${t}`;
    else if (p.op === 'tope') t = `${t}, sin pasar de ${o}`;
    else if (p.op === 'minimo') t = `${t}, como mínimo ${o}`;
    else {
      const antes = nivel < (fuerte ? 2 : 1) ? `(${t})` : t;
      t = p.op === 'porciento' ? `${antes} × ${o} %` : `${antes} ${SIGNOS[p.op]} ${o}`;
    }
    nivel = p.op === 'tope' || p.op === 'minimo' || cuenta ? 0 : fuerte ? 2 : 1;
  });
  if (!t) return '…';
  return f.corta ? `${t}, sin redondear` : f.sube ? `${t}, hacia arriba` : t;
}

export function textoToma(c: ContenidoRegla, x: Toma): string {
  return x.formula ? (c.formulas.find((f) => f.id === x.formula)?.nombre ?? '') : textoValor(c.salida, x.valor);
}
