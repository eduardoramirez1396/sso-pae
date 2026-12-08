import { uuid } from '@core/cripto/aleatorio.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { Dato, DefinicionDato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { Condicion, ItemRegla, Toma } from '../models/regla.model';
import { leerCelda, Parte } from './celda.util';
import { leerValor, opcionesDe, porQueNo } from './leer.util';
import { limpio, unir } from './valor.util';

// Para qué sirve cada columna pegada: un dato, la respuesta, el mensaje o nada.
export const RESPONDE = '@responde';
export const MENSAJE = '@mensaje';
export const NADA = '@nada';
export const NUEVO = '@nuevo';

export interface Hoja {
  titulos: string[];
  filas: string[][];
}

type Extremo = 'desde' | 'hasta';

interface Titulo {
  nombre: string;
  unidad: string;
  extremo?: Extremo;
}

const EXTREMOS: Record<string, Extremo> = {
  desde: 'desde',
  minimo: 'desde',
  minima: 'desde',
  min: 'desde',
  hasta: 'hasta',
  maximo: 'hasta',
  maxima: 'hasta',
  max: 'hasta',
};

const DICEN_RESPUESTA = ['responde', 'respuesta', 'resultado', 'valor'];
const DICEN_MENSAJE = ['mensaje', 'le dice', 'y le dice'];
export const DICEN_NUMERO = ['#', 'n', 'n.', 'n.°', 'n°', 'nº', 'nro', 'nro.', 'no.', 'num', 'numero', 'item', 'fila', 'orden'];

const igual = (a: string, b: string) => limpio(a) === limpio(b);

export function partirTitulo(t: string): Titulo {
  const [, sin, unidad = ''] = /^(.*?)\s*(?:\(([^)]*)\))?$/.exec(t.trim())!;
  return { nombre: sin || t, unidad };
}

// Monto (soles) es el dato Monto, en soles. Edad desde y Edad hasta son el mismo dato.
export function leerTitulos(titulos: string[], datos: Dato[]): Titulo[] {
  const enteros = titulos.map(partirTitulo);
  const cortos = enteros.map((t): Titulo => {
    const palabras = t.nombre.split(' ');
    const k = [palabras.length - 1, 0].find((i) => palabras.length > 1 && EXTREMOS[limpio(palabras[i])]);
    return k === undefined ? t : { ...t, nombre: palabras.filter((_, i) => i !== k).join(' '), extremo: EXTREMOS[limpio(palabras[k])] };
  });
  return enteros.map((t, k) => {
    const corto = cortos[k];
    if (!corto.extremo || datos.some((d) => igual(d.nombre, t.nombre))) return t;
    const pareja = cortos.some((x) => x.extremo && x.extremo !== corto.extremo && igual(x.nombre, corto.nombre));
    return pareja || datos.some((d) => igual(d.nombre, corto.nombre)) ? corto : t;
  });
}

// Lo que cada columna parece ser por su título.
export function proponer(titulos: string[], datos: Dato[], salida: DefinicionDato): string[] {
  const l = leerTitulos(titulos, datos).map(({ nombre }) => {
    const n = limpio(nombre);
    if (n && igual(n, salida.nombre)) return RESPONDE;
    const dato = datos.find((d) => igual(d.nombre, n));
    if (dato) return dato.id;
    if (DICEN_RESPUESTA.includes(n)) return RESPONDE;
    if (DICEN_MENSAJE.includes(n)) return MENSAJE;
    return !n || DICEN_NUMERO.includes(n) ? NADA : NUEVO;
  });
  // Si ninguna dice ser la respuesta, es la última.
  if (!l.includes(RESPONDE) && l.length > 1 && l.at(-1) === NUEVO) l[l.length - 1] = RESPONDE;
  return l;
}

// Sin títulos, las columnas vienen en el orden de la tabla de la regla.
export function conTitulos(filas: string[][], datos: Dato[], salida: DefinicionDato, columnas: Dato[]): Hoja {
  const [primera = [], ...resto] = filas;
  const titulos = leerTitulos(primera, datos).map((t) => limpio(t.nombre));
  const conocidos = [...datos.map((d) => limpio(d.nombre)), limpio(salida.nombre), ...DICEN_RESPUESTA, ...DICEN_MENSAJE];
  const sinTitulos =
    columnas.length > 0 &&
    primera.length >= columnas.length &&
    !titulos.some((t) => t && conocidos.includes(t)) &&
    columnas.every((d, k) => !leerCelda(primera[k], d, () => undefined).error);
  if (!sinTitulos) return { titulos: primera, filas: resto };
  return { titulos: primera.map((_, k) => columnas[k]?.nombre ?? (k === columnas.length ? salida.nombre : '')), filas };
}

// Qué tipo de dato es una columna, por lo que trae.
export function inferir({ nombre, unidad }: Titulo, celdas: string[]): DefinicionDato {
  const n = { nombre: textoCatalogo(nombre).slice(0, 50) };
  const dichas = celdas.filter((t) => t.trim());
  const sirve = (d: DefinicionDato) => dichas.length > 0 && dichas.every((t) => !leerCelda(t, { id: '', ...d }, () => undefined).error);
  const distintas = new Set(dichas.map(limpio));
  if (sirve({ ...n, tipo: 'sino' }) && [...distintas].some((t) => Number.isNaN(Number(t)))) return { ...n, tipo: 'sino' };
  if (sirve({ ...n, tipo: 'numero', unidad })) return { ...n, tipo: 'numero', ...(unidad ? { unidad } : {}) };
  if (sirve({ ...n, tipo: 'fecha' })) return { ...n, tipo: 'fecha' };
  const opciones = dichas.reduce<string[]>((l, t) => {
    const lista: Dato = { id: '', ...n, tipo: 'lista', opciones: l };
    return [...l, ...(leerCelda(t, lista, () => undefined).nuevas ?? []).map(textoCatalogo)];
  }, []);
  return opciones.length > 1 ? { ...n, tipo: 'lista', opciones } : { ...n, tipo: 'texto' };
}

export interface LecturaToma {
  toma?: Toma;
  error?: string;
  nuevas?: string[];
}

// Lo que responde una fila: un valor o el nombre de una fórmula de la regla.
export function leerToma(texto: string, salida: DefinicionDato, formulas: Formula[]): LecturaToma {
  const t = texto.trim().replace(/^'/, '');
  if (!t) return { error: 'Falta lo que responde.' };
  const f = formulas.find((x) => x.nombre && igual(x.nombre, t));
  if (f && (salida.tipo === 'numero' || salida.tipo === 'fecha')) return { toma: { valor: '', formula: f.id } };
  const valor = leerValor(salida, t);
  if (valor) return { toma: { valor, formula: undefined } };
  if (salida.tipo !== 'lista') return { error: porQueNo(salida, t) };
  if (!salida.varias) return { toma: { valor: textoCatalogo(t), formula: undefined }, nuevas: [textoCatalogo(t)] };
  const { valores, nuevas } = opcionesDe(t, salida.opciones ?? []);
  const propias = nuevas.map(textoCatalogo);
  return { toma: { valor: unir([...valores, ...propias]), formula: undefined }, nuevas: propias };
}

export interface Interpretada {
  items: ItemRegla[];
  general?: Toma;
  // Datos que no existen, con un id de paso hasta que se creen.
  nuevos: Dato[];
  // Opciones que les faltan a las listas que ya existen.
  faltan: { dato: Dato; opciones: string[] }[];
  respuestas: string[];
  errores: { fila: number; columna: number; t: string }[];
  // Lo que impide leer la tabla entera.
  aviso: string;
}

interface Contexto {
  datos: Dato[];
  salida: DefinicionDato;
  formulas: Formula[];
  // Listas a las que sí se les agregan las opciones que faltan.
  aceptadas: string[];
}

// En Excel, una celda combinada llega escrita solo en su primera fila.
export const repetirDeArriba = (h: Hoja, mapa: string[]): Hoja => {
  const ultima: string[] = [];
  const pide = (k: number) => ![RESPONDE, MENSAJE, NADA].includes(mapa[k]);
  return { ...h, filas: h.filas.map((f) => f.map((t, k) => (pide(k) ? (ultima[k] = t || ultima[k] || '') : t))) };
};

export function interpretar(h: Hoja, mapa: string[], x: Contexto): Interpretada {
  const r: Interpretada = { items: [], nuevos: [], faltan: [], respuestas: [], errores: [], aviso: '' };
  const titulos = leerTitulos(h.titulos, x.datos);
  const otros = (nombre: string) => x.datos.find((d) => igual(d.nombre, nombre));
  const porDato = new Map<string, number[]>();
  mapa.forEach((id, k) => {
    if (id === NADA || id === RESPONDE || id === MENSAJE) return;
    const clave = id === NUEVO ? `nuevo:${limpio(titulos[k].nombre)}` : id;
    porDato.set(clave, [...(porDato.get(clave) ?? []), k]);
  });
  const responde = mapa.flatMap((id, k) => (id === RESPONDE ? [k] : []));
  const mensaje = mapa.indexOf(MENSAJE);
  if (responde.length !== 1) r.aviso = responde.length ? 'Solo una columna puede ser la respuesta.' : 'Di cuál columna es la respuesta.';
  else if (!porDato.size) r.aviso = 'Di qué dato es cada columna.';
  if (r.aviso) return r;

  const columnas: { d: Dato; ks: number[]; extremos: (Extremo | undefined)[] }[] = [];
  for (const [id, ks] of porDato) {
    const celdas = ks.flatMap((k) => h.filas.map((f) => f[k]));
    let d = x.datos.find((y) => y.id === id);
    if (!d) {
      d = { id, ...inferir(titulos[ks[0]], celdas) };
      r.nuevos.push(d);
    } else if (d.tipo === 'lista') {
      const lista = d;
      const opciones = celdas.reduce<string[]>((l, t) => {
        const leida = leerCelda(t, { ...lista, opciones: [...(lista.opciones ?? []), ...l] }, otros);
        return [...l, ...(leida.nuevas ?? []).map(textoCatalogo)];
      }, []);
      if (opciones.length) r.faltan.push({ dato: lista, opciones });
      if (x.aceptadas.includes(id)) d = { ...lista, opciones: [...(lista.opciones ?? []), ...opciones] };
    }
    const extremos = ks.map((k) => titulos[k].extremo);
    if (ks.length > 1 && (ks.length > 2 || !extremos.includes('desde') || !extremos.includes('hasta')))
      return { ...r, aviso: `Hay ${ks.length} columnas para ${d.nombre}.` };
    columnas.push({ d, ks, extremos });
  }

  h.filas.forEach((f, fila) => {
    const condiciones: Condicion[] = [];
    let mal = false;
    const error = (columna: number, t: string) => {
      r.errores.push({ fila, columna, t });
      mal = true;
    };
    for (const { d, ks, extremos } of columnas) {
      const partes = ks.map((k) => {
        const l = leerCelda(f[k], d, otros);
        if (l.error) error(k, l.error);
        return l.condicion;
      });
      const parte = ks.length === 1 && !(extremos[0] && d.tipo !== 'lista') ? partes[0] : unirTramo(partes, extremos);
      if (parte) condiciones.push({ id: uuid(), dato: d.id, ...parte });
    }
    const t = leerToma(f[responde[0]], { ...x.salida, opciones: [...(x.salida.opciones ?? []), ...r.respuestas] }, x.formulas);
    if (t.error) error(responde[0], t.error);
    r.respuestas.push(...(t.nuevas ?? []));
    if (!t.toma || mal) return;
    // La fila que no pide nada es para los demás.
    if (!condiciones.length) {
      if (r.general) error(columnas[0].ks[0], 'No dice en qué caso.');
      else r.general = t.toma;
      return;
    }
    r.items.push({ id: uuid(), union: 'y', condiciones, ...t.toma, ...(f[mensaje] ? { mensaje: f[mensaje].slice(0, 160) } : {}) });
  });
  return r;
}

// Desde y hasta en dos columnas hacen un solo tramo.
function unirTramo(partes: (Parte | undefined)[], extremos: (Extremo | undefined)[]): Parte | undefined {
  const de = partes[extremos.indexOf('desde')]?.valores[0];
  const a = partes[extremos.indexOf('hasta')]?.valores[0];
  if (de && a) return de === a ? { op: 'igual', valores: [de] } : { op: 'entre', valores: [de, a] };
  if (de) return { op: 'mayorIgual', valores: [de] };
  return a ? { op: 'menorIgual', valores: [a] } : undefined;
}

// Con los datos ya creados, los ítems apuntan a los de verdad.
export const conIds = (items: ItemRegla[], ids: Map<string, string>): ItemRegla[] =>
  items.map((i) => ({ ...i, condiciones: i.condiciones.map((c) => ({ ...c, dato: ids.get(c.dato) ?? c.dato })) }));
