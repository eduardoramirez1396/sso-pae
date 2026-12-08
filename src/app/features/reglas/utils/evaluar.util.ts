import { Calendario } from '@features/feriados/models/calendario.model';
import { Intermedio, ResultadoCaso } from '../models/caso.model';
import { Dato } from '../models/dato.model';
import { Condicion, ContenidoRegla, ItemRegla, Toma } from '../models/regla.model';
import { calcular, Calculo } from './calcular.util';
import { buscarAntes, buscarEn, codigoRegla, EN_LUGAR, Fuente, NORMAL, SITUACION, UNE } from './contexto.util';
import { textoCondicion } from './describir.util';
import { indiceDe } from './indice.util';
import { aNumero, fechaCorta, limpio, partes, textoValor } from './valor.util';

function comparar(op: Condicion['op'], v: number | string, limites: (number | string)[]): boolean {
  const [a, b] = limites;
  switch (op) {
    case 'igual':
      return v === a;
    case 'distinto':
      return v !== a;
    case 'mayor':
      return v > a;
    case 'mayorIgual':
      return v >= a;
    case 'menor':
      return v < a;
    case 'menorIgual':
      return v <= a;
    case 'entre':
      return limites.length === 2 && v >= a && v <= b;
    default:
      return false;
  }
}

export function cumple(op: Condicion['op'], dato: Dato, valor: string, contra: string[]): boolean {
  if (!valor.trim() || !contra.length || contra.some((v) => !v.trim())) return false;
  if (dato.tipo === 'numero') {
    const n = aNumero(valor);
    const limites = contra.map(aNumero);
    return ![n, ...limites].some(Number.isNaN) && comparar(op, n, limites);
  }
  if (dato.tipo === 'fecha') return comparar(op, valor, contra);
  const v = limpio(valor);
  const valores = contra.map(limpio);
  const trae = dato.origen === 'situacion' ? valor.split(UNE).map(limpio) : dato.varias ? partes(valor).map(limpio) : [v];
  if (op === 'alguno') return trae.some((x) => valores.includes(x));
  if (op === 'ninguno') return !trae.some((x) => valores.includes(x));
  if (op === 'contiene') return v.includes(valores[0]);
  if (op === 'empieza') return v.startsWith(valores[0]);
  return comparar(op, v, valores);
}

interface Contexto {
  // Las que ya se están mirando, para no llamarse en círculo.
  vistas?: string[];
  // La fecha que manda en el caso. La siguen las reglas en las que se apoya, salvo que tengan la suya.
  dia?: string;
  calendario?: Calendario;
  // Solo importa la respuesta, no por qué: se para en el primer ítem que se cumple.
  soloValor?: boolean;
}

export const sinValor = (falta: string): ResultadoCaso => ({
  califica: false,
  valor: '',
  item: null,
  mensaje: '',
  falta,
  items: [],
  intermedios: [],
  saltados: [],
  incompletos: [],
});

// Los ítems se revisan en orden y manda el primero que se cumple.
export function evaluar(
  c: ContenidoRegla,
  datos: Record<string, string>,
  fuente: Fuente,
  { vistas = [], dia, calendario = fuente.calendario(datos[EN_LUGAR] ?? ''), soloValor }: Contexto = {},
): ResultadoCaso {
  const buscar = buscarEn(c.formulas, fuente);
  const hechos = new Map<string, Calculo>();
  const intermedios: Intermedio[] = [];

  const anotar = (id: string, x: Calculo, regla?: string): Calculo => {
    const d = buscar(id)!;
    hechos.set(id, x);
    if (!soloValor) intermedios.push({ id, nombre: d.nombre, texto: textoValor(d, x.valor) || x.falta, ...(regla ? { regla } : {}) });
    return x;
  };
  const valorDe = (id: string): Calculo => {
    const listo = hechos.get(id);
    if (listo) return listo;
    const k = c.formulas.findIndex((f) => f.id === id);
    if (k >= 0) return anotar(id, calcular(c.formulas[k], buscarAntes(c.formulas, k, fuente), valorDe, calendario));
    const codigo = codigoRegla(id);
    const otra = codigo && !vistas.includes(codigo) ? fuente.regla(codigo) : undefined;
    if (otra) {
      const suDia = otra.manda ? datos[otra.manda] : dia;
      if (otra.manda && !suDia) return anotar(id, { valor: '', falta: `Falta ${fuente.dato(otra.manda)?.nombre}` }, codigo);
      const deEse = suDia ? fuente.regla(codigo, suDia) : otra;
      if (!deEse) return anotar(id, { valor: '', falta: `${otra.nombre} no regía el ${fechaCorta(suDia!)}` }, codigo);
      const r = evaluar(deEse, datos, fuente, { vistas: [...vistas, codigo], dia: suDia, calendario, soloValor: true });
      return anotar(id, { valor: r.valor, falta: r.falta || `${otra.nombre} no da un valor` }, codigo);
    }
    return { valor: datos[id] || (id === SITUACION ? NORMAL : ''), falta: '' };
  };
  const tomar = (x: Toma): Calculo => (x.formula ? valorDe(x.formula) : { valor: x.valor, falta: '' });
  const resultado = (x: Partial<ResultadoCaso>, t: Calculo): ResultadoCaso => ({
    califica: true,
    item: null,
    mensaje: '',
    items: [],
    ...x,
    valor: t.valor,
    falta: t.valor ? '' : t.falta,
    intermedios,
    saltados: calendario.saltados,
    incompletos: calendario.incompletos,
  });

  if (c.tipo === 'parametro') return resultado({}, { valor: c.valor, falta: '' });
  if (c.tipo === 'formula') {
    const t = tomar({ valor: '', formula: c.formula });
    return resultado({ califica: !!t.valor }, t);
  }
  const mirar = (x: Condicion, d: Dato) => {
    const trae = valorDe(d.id).valor;
    const contra = x.otro ? x.valores.map((v) => valorDe(v).valor) : x.valores;
    return { trae, contra, cumple: cumple(x.op, d, trae, contra) };
  };
  if (soloValor) {
    const bien = (x: Condicion) => {
      const d = buscar(x.dato);
      return !!d && mirar(x, d).cumple;
    };
    const decide = (i: ItemRegla) => i.condiciones.length > 0 && (i.union === 'y' ? i.condiciones.every(bien) : i.condiciones.some(bien));
    const indice = indiceDe(c.items, buscar);
    const lista = indice ? (indice.items.get(limpio(valorDe(indice.dato).valor)) ?? []) : c.items.keys();
    for (const k of lista) if (decide(c.items[k])) return resultado({ item: k + 1, mensaje: c.items[k].mensaje ?? '' }, tomar(c.items[k]));
    return resultado({ califica: false }, tomar(c));
  }
  const items = c.items.map((i, k) => {
    const condiciones = i.condiciones.map((x) => {
      const d = buscar(x.dato);
      if (!d) return { texto: textoCondicion(x, buscar), cumple: false, trae: '' };
      const { trae, contra, cumple } = mirar(x, d);
      const otro = x.otro ? buscar(x.valores[0] ?? '') : undefined;
      // Los textos se arman solo si alguien los lee: con miles de casos, casi ninguno se lee.
      return {
        get texto() {
          return textoCondicion(x, buscar);
        },
        cumple,
        get trae() {
          const tiene = trae ? `tiene ${textoValor(d, trae)}` : 'sin dato';
          return otro ? `${tiene}; ${otro.nombre}: ${textoValor(otro, contra[0]) || 'sin dato'}` : tiene;
        },
      };
    });
    const si = i.union === 'y' ? condiciones.every((x) => x.cumple) : condiciones.some((x) => x.cumple);
    return { n: k + 1, id: i.id, union: i.union, cumple: condiciones.length > 0 && si, condiciones };
  });
  const k = items.findIndex((i) => i.cumple);
  const gana = c.items[k];
  return resultado({ califica: k >= 0, item: k >= 0 ? k + 1 : null, mensaje: gana?.mensaje ?? '', items }, tomar(gana ?? c));
}
