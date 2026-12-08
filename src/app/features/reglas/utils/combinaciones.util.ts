import { uuid } from '@core/cripto/aleatorio.util';
import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { Dato } from '../models/dato.model';
import { Condicion, ContenidoRegla, Operador } from '../models/regla.model';
import { BuscarDato, NORMAL } from './contexto.util';
import { cumple } from './evaluar.util';
import { aNumero, limpio } from './valor.util';

// Un pedazo de un dato: una opción, o los valores entre dos límites de los ítems.
interface Pedazo {
  valor: string;
  // Solo en números y fechas: de dónde a dónde, y si cuentan los extremos.
  de?: number;
  a?: number;
  conDe?: boolean;
  conA?: boolean;
}

// Por cada dato, qué pedazos quedan.
type Caja = number[][];

// Más pedazos que esto ya no se pueden leer.
const MAXIMO = 300;

// Lo que se mide y no se cuenta puede tener decimales: entre 100 y 101 soles está 100.50.
const SE_MIDE = new Set([
  'soles',
  '%',
  'kilos',
  'kg',
  'gramos',
  'litros',
  'toneladas',
  'metros',
  'km',
  'kilometros',
  '°c',
  'grados',
  'horas',
]);

function pedazosDeTramo(d: Dato, l: Condicion[]): Pedazo[] {
  const fecha = d.tipo === 'fecha';
  const aDia = fecha ? diaDe : aNumero;
  const texto = (n: number) => (fecha ? isoDe(n) : String(n));
  const limites = [...new Set(l.flatMap((c) => c.valores.map(aDia)))].sort((a, b) => a - b);
  const enteros = fecha || (limites.every(Number.isInteger) && !SE_MIDE.has(limpio(d.unidad ?? '')));
  // Nada se cuenta bajo cero, salvo que la regla hable de eso.
  const piso = !fecha && limites[0] >= 0 ? 0 : -Infinity;
  const r: Pedazo[] = [];
  const hueco = (de: number, a: number, conDe: boolean) => {
    if (conDe ? de >= a : enteros && a - de <= 1) return;
    const medio = de === -Infinity ? a - 1 : a === Infinity ? de + 1 : enteros ? (conDe ? de : de + 1) : (de + a) / 2;
    r.push({ valor: texto(medio), de, a, conDe, conA: false });
  };
  hueco(piso, limites[0], piso === 0);
  limites.forEach((n, k) => {
    r.push({ valor: texto(n), de: n, a: n, conDe: true, conA: true });
    hueco(n, limites[k + 1] ?? Infinity, false);
  });
  // Entre enteros, más de 5 es desde 6: así se leen mejor.
  return enteros
    ? r.map((p) => ({
        ...p,
        de: p.conDe || p.de === -Infinity ? p.de : p.de! + 1,
        a: p.conA || p.a === Infinity ? p.a : p.a! - 1,
        conDe: true,
        conA: true,
      }))
    : r;
}

function pedazosDe(d: Dato, l: Condicion[]): Pedazo[] | null {
  if (l.some((c) => c.otro) || d.tipo === 'texto' || d.varias) return null;
  // Las situaciones son excepciones: se mira el día normal.
  if (d.origen === 'situacion') return [{ valor: NORMAL }];
  if (d.tipo === 'lista') return (d.opciones ?? []).map((valor) => ({ valor }));
  if (d.tipo === 'sino') return ['Sí', 'No'].map((valor) => ({ valor }));
  return pedazosDeTramo(d, l);
}

// Lo que queda de a al quitarle b.
function restar(a: Caja, b: Caja): Caja[] {
  if (a.some((x, k) => !x.some((v) => b[k].includes(v)))) return [a];
  const r: Caja[] = [];
  const queda = a.map((x) => x);
  a.forEach((x, k) => {
    const fuera = x.filter((v) => !b[k].includes(v));
    if (fuera.length) r.push(queda.map((y, j) => (j === k ? fuera : y)));
    queda[k] = x.filter((v) => b[k].includes(v));
  });
  return r;
}

// Dos que solo difieren en un dato se dicen juntas.
function juntar(l: Caja[]): Caja[] {
  const r = [...l];
  const firma = (x: number[]) => x.join();
  for (let i = 0; i < r.length; i++)
    for (let j = i + 1; j < r.length; j++) {
      const otras = r[i].flatMap((x, k) => (firma(x) === firma(r[j][k]) ? [] : [k]));
      if (otras.length !== 1) continue;
      const [k] = otras;
      r[i] = r[i].map((x, m) => (m === k ? [...new Set([...x, ...r[j][m]])].sort((a, b) => a - b) : x));
      r.splice(j, 1);
      i = -1;
      break;
    }
  return r;
}

const condicion = (dato: string, op: Operador, valores: string[]): Condicion => ({ id: uuid(), dato, op, valores });

// Cómo se pide en un ítem. Un número con un hueco en medio son dos pedidos.
function pedir(d: Dato, pedazos: Pedazo[], quedan: number[]): Condicion[][] {
  if (quedan.length === pedazos.length) return [[]];
  if (d.tipo === 'lista')
    return [
      [
        condicion(
          d.id,
          'alguno',
          quedan.map((k) => pedazos[k].valor),
        ),
      ],
    ];
  if (d.tipo === 'sino') return [[condicion(d.id, 'igual', [pedazos[quedan[0]].valor])]];
  const texto = (n: number) => (d.tipo === 'fecha' ? isoDe(n) : String(n));
  const seguidos: number[][] = [];
  for (const k of quedan) {
    const ultimo = seguidos.at(-1);
    if (ultimo?.at(-1) === k - 1) ultimo.push(k);
    else seguidos.push([k]);
  }
  return seguidos.map((s) => {
    const [x, y] = [pedazos[s[0]], pedazos[s.at(-1)!]];
    const abre = x.de === -Infinity || (s[0] === 0 && x.de === 0);
    const cierra = y.a === Infinity;
    if (x.de === y.a) return [condicion(d.id, 'igual', [texto(x.de!)])];
    if (!abre && !cierra && x.conDe && y.conA) return [condicion(d.id, 'entre', [texto(x.de!), texto(y.a!)])];
    return [
      ...(abre ? [] : [condicion(d.id, x.conDe ? 'mayorIgual' : 'mayor', [texto(x.de!)])]),
      ...(cierra ? [] : [condicion(d.id, y.conA ? 'menorIgual' : 'menor', [texto(y.a!)])]),
    ];
  });
}

// Los casos a los que ningún ítem responde, cada uno como se pediría en un ítem.
// Da null cuando no se puede saber: textos libres, o un dato comparado con otro.
export function sinResponder(c: ContenidoRegla, buscar: BuscarDato): Condicion[][] | null {
  const porDato = new Map<string, Condicion[]>();
  for (const x of c.items.flatMap((i) => i.condiciones)) porDato.set(x.dato, [...(porDato.get(x.dato) ?? []), x]);
  const datos: Dato[] = [];
  const pedazos: Pedazo[][] = [];
  for (const [id, l] of porDato) {
    const d = buscar(id);
    const p = d && pedazosDe(d, l);
    if (!p?.length) return null;
    datos.push(d!);
    pedazos.push(p);
  }
  const todo: Caja = pedazos.map((p) => p.map((_, k) => k));
  const acepta = (x: Condicion): Caja => {
    const k = datos.findIndex((d) => d.id === x.dato);
    const si = todo[k].filter((n) => cumple(x.op, datos[k], pedazos[k][n].valor, x.valores));
    return todo.map((t, j) => (j === k ? si : t));
  };
  let quedan: Caja[] = [todo];
  for (const i of c.items) {
    const suyas = i.condiciones.map(acepta);
    const cajas = i.union === 'y' ? [suyas.reduce((a, b) => a.map((x, k) => x.filter((v) => b[k].includes(v))), todo)] : suyas;
    for (const b of cajas) quedan = quedan.flatMap((a) => restar(a, b));
    if (quedan.length > MAXIMO) return null;
  }
  return juntar(quedan).flatMap((caja) =>
    caja.reduce<Condicion[][]>((l, x, k) => l.flatMap((antes) => pedir(datos[k], pedazos[k], x).map((mas) => [...antes, ...mas])), [[]]),
  );
}
