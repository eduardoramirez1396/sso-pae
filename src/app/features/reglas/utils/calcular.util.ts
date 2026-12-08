import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { Calendario } from '@features/feriados/models/calendario.model';
import { habilesEntre, sumarHabiles } from '@features/feriados/utils/calendario.util';
import { Formula, Operacion } from '../models/formula.model';
import { BuscarDato } from './contexto.util';
import { aNumero } from './valor.util';

export interface Calculo {
  valor: string;
  falta: string;
}

export type ValorDe = (id: string) => Calculo;

// Cien años. Más allá de eso es un número mal escrito.
const MAXIMO_DIAS = 36_525;

export function aniosEntre(desde: string, hasta: string): number {
  const anios = Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4));
  return hasta.slice(5) < desde.slice(5) ? anios - 1 : anios;
}

// Más chico que esto es cero; más grande ya no guarda decimales.
const CHICO = 1e-6;
const GRANDE = 1e15;

export type Sobra = Pick<Formula, 'corta' | 'sube'>;

export function ajustar(n: number, decimales: number, { corta, sube }: Sobra = {}): string {
  const signo = n < 0 ? -1 : 1;
  const a = Math.abs(n);
  if (a < CHICO) return (0).toFixed(decimales);
  if (a >= GRANDE) return n.toFixed(decimales);
  // Con 15 cifras se va el ruido de la cuenta: 7.48 no se vuelve 7.4799999.
  const x = Number(`${Number(a.toPrecision(15))}e${decimales}`);
  const entero = corta ? Math.trunc(x) : sube ? Math.ceil(x) : Math.round(x);
  const t = (signo * Number(`${entero}e-${decimales}`)).toFixed(decimales);
  return Number(t) === 0 ? (0).toFixed(decimales) : t;
}

function cuenta(op: Operacion, a: number, b: number): number {
  switch (op) {
    case 'mas':
      return a + b;
    case 'menos':
      return a - b;
    case 'por':
      return a * b;
    case 'entre':
      return a / b;
    case 'porciento':
      return (a * b) / 100;
    case 'tope':
      return Math.min(a, b);
    case 'minimo':
      return Math.max(a, b);
    default:
      return NaN;
  }
}

const falta = (t: string): Calculo => ({ valor: '', falta: t });

export function calcular(f: Formula, buscar: BuscarDato, valorDe: ValorDe, calendario: Calendario): Calculo {
  let fecha = '';
  let n = 0;
  let entero = false;
  for (const [k, p] of f.pasos.entries()) {
    const d = p.dato ? buscar(p.dato) : undefined;
    if (p.dato ? !d : !p.numero) return falta('La fórmula no está completa');
    const trae = d ? valorDe(d.id) : { valor: p.numero, falta: '' };
    if (!trae.valor) return falta(trae.falta || `Falta ${d!.nombre}`);
    const esFecha = d?.tipo === 'fecha';
    const b = esFecha ? 0 : aNumero(trae.valor);
    if (Number.isNaN(b)) return falta(`Revisa ${d?.nombre ?? 'el número'}`);
    if (!k) {
      if (esFecha) fecha = trae.valor;
      else n = b;
    } else if (fecha) {
      if (p.op === 'dias' || p.op === 'anios' || p.op === 'habiles') {
        if (!esFecha) return falta('La fórmula no está completa');
        const dias = diaDe(fecha) - diaDe(trae.valor);
        if (p.op === 'habiles' && Math.abs(dias) > MAXIMO_DIAS) return falta(`Revisa ${d!.nombre}`);
        n = p.op === 'dias' ? dias : p.op === 'anios' ? aniosEntre(trae.valor, fecha) : habilesEntre(trae.valor, fecha, calendario);
        fecha = '';
        entero = true;
        continue;
      }
      if (Math.abs(b) > MAXIMO_DIAS) return falta('Son demasiados días');
      if (p.op === 'masHabiles' || p.op === 'menosHabiles')
        fecha = sumarHabiles(fecha, Math.round(p.op === 'masHabiles' ? b : -b), calendario);
      else fecha = isoDe(diaDe(fecha) + (p.op === 'menos' ? -b : b));
    } else {
      if (p.op === 'entre' && b === 0) return falta('No se puede dividir entre cero');
      n = cuenta(p.op, n, b);
    }
    entero = false;
  }
  if (fecha) return { valor: fecha, falta: '' };
  return Number.isFinite(n) ? { valor: ajustar(n, entero ? 0 : f.decimales, f), falta: '' } : falta('No se pudo calcular');
}
