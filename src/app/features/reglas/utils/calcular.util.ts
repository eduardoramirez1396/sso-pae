import { DIA } from '@core/tiempo/fechas.util';
import { Formula, Operacion } from '../models/formula.model';
import { BuscarDato } from './contexto.util';
import { aNumero } from './valor.util';

export interface Calculo {
  valor: string;
  falta: string;
}

export type ValorDe = (id: string) => Calculo;

const dia = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DIA;
const aFecha = (d: number) => new Date(Math.round(d) * DIA).toISOString().slice(0, 10);

export function aniosEntre(desde: string, hasta: string): number {
  const anios = Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4));
  return hasta.slice(5) < desde.slice(5) ? anios - 1 : anios;
}

export function redondear(n: number, decimales: number): string {
  const signo = n < 0 ? -1 : 1;
  const x = Math.round(Number(`${Number(Math.abs(n).toPrecision(15))}e${decimales}`));
  const t = (signo * Number(`${x}e-${decimales}`)).toFixed(decimales);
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

export function calcular(f: Formula, buscar: BuscarDato, valorDe: ValorDe): Calculo {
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
      if (p.op === 'dias' || p.op === 'anios') {
        if (!esFecha) return falta('La fórmula no está completa');
        n = p.op === 'dias' ? dia(fecha) - dia(trae.valor) : aniosEntre(trae.valor, fecha);
        fecha = '';
        entero = true;
        continue;
      }
      fecha = aFecha(dia(fecha) + (p.op === 'menos' ? -b : b));
    } else {
      if (p.op === 'entre' && b === 0) return falta('No se puede dividir entre cero');
      n = cuenta(p.op, n, b);
    }
    entero = false;
  }
  if (fecha) return { valor: fecha, falta: '' };
  return Number.isFinite(n) ? { valor: redondear(n, entero ? 0 : f.decimales), falta: '' } : falta('No se pudo calcular');
}
