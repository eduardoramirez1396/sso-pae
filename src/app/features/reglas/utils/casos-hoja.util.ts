import { Dato, DefinicionDato } from '../models/dato.model';
import { leerValor, opcionesDe, porQueNo } from './leer.util';
import { DICEN_NUMERO, partirTitulo } from './pegar-tabla.util';
import { aNumero, limpio, partes, unir } from './valor.util';

export const ESPERA = 'Debe responder';

const DICEN_ESPERA = [limpio(ESPERA), 'debia responder', 'debe dar', 'esperado', 'respuesta', 'responde', 'resultado'];
const DICEN_CASO = ['caso', 'nombre', 'nombre del caso', 'nombre ie', 'colegio', 'expediente', 'codigo', 'cod modular', 'codigo modular'];
// No cambian de qué es la columna: TIPO_RACION es el Tipo de ración, NIVEL el Nivel educativo y N° USUARIOS los Estudiantes atendidos.
const SOBRAN = new Set([
  'de',
  'del',
  'el',
  'la',
  'los',
  'las',
  'en',
  'por',
  'y',
  'n',
  'n°',
  'nº',
  'nro',
  'numero',
  'atendidos',
  'educativo',
]);
const IGUALES: Record<string, string> = { usuarios: 'estudiantes', alumnos: 'estudiantes' };

// Qué columna trae cada cosa. Sin columna: -1.
export interface MapaCasos {
  datos: Record<string, number>;
  // Los que se reconocieron por parecido, no por llamarse igual: conviene que alguien los mire.
  parecidos: string[];
  caso: number;
  espera: number;
}

export interface CasoLeido {
  nombre: string;
  datos: Record<string, string>;
  // Por qué no se pudo leer una celda, por el dato que traía.
  errores: Record<string, string>;
  espera: string;
}

const sueltas = (t: string) => limpio(partirTitulo(t).nombre.replace(/[_.]+/g, ' '));
const palabras = (t: string) => t.split(' ').filter((p) => p.length > 3);

export const claveTitulo = (t: string): string =>
  sueltas(t)
    .split(' ')
    .filter((p) => !SOBRAN.has(p))
    .map((p) => IGUALES[p] ?? p)
    .join(' ');

// La columna que se llama así, aunque lo escriba distinto.
export function columnaDe(titulos: string[], ...nombres: string[]): number {
  const exacta = titulos.findIndex((t) => nombres.some((n) => limpio(t) === limpio(n)));
  if (exacta >= 0) return exacta;
  const claves = nombres.map(claveTitulo).filter(Boolean);
  return titulos.findIndex((t) => claves.includes(claveTitulo(t)));
}

// Precio es Precio por ración, si no hay otro dato ni otra columna que se le parezca.
function parecer(nombres: string[], campos: Dato[], datos: Record<string, number>): string[] {
  const usadas = new Set(Object.values(datos));
  const pares = campos
    .filter((c) => datos[c.id] < 0)
    .flatMap((c) =>
      nombres.flatMap((n, k) => {
        const [a, b] = [palabras(n), palabras(limpio(c.nombre))];
        const dentro = a.length > 0 && b.length > 0 && (a.every((p) => b.includes(p)) || b.every((p) => a.includes(p)));
        return dentro && !usadas.has(k) ? [{ id: c.id, k }] : [];
      }),
    );
  const solos = pares.filter((x) => pares.filter((y) => y.id === x.id || y.k === x.k).length === 1);
  for (const { id, k } of solos) datos[id] = k;
  return solos.map((x) => x.id);
}

export function reconocerDatos(titulos: string[], campos: Dato[]): Pick<MapaCasos, 'datos' | 'parecidos'> {
  const datos = Object.fromEntries(campos.map((c) => [c.id, columnaDe(titulos, c.nombre)]));
  return { datos, parecidos: parecer(titulos.map(sueltas), campos, datos) };
}

// El nombre del caso es lo primero que no es un dato: un expediente, un colegio, un proveedor.
export function reconocerCaso(titulos: string[], usadas: number[]): number {
  const nombres = titulos.map(sueltas);
  const libre = (k: number) => k >= 0 && !usadas.includes(k);
  const dicho = DICEN_CASO.map((n) => nombres.indexOf(n)).find(libre);
  return dicho ?? nombres.findIndex((n, k) => libre(k) && !!n && !DICEN_NUMERO.includes(n));
}

export function reconocer(titulos: string[], campos: Dato[], salida: DefinicionDato): MapaCasos {
  const { datos, parecidos } = reconocerDatos(titulos, campos);
  const usadas = Object.values(datos);
  const nombres = titulos.map(sueltas);
  const espera =
    [columnaDe(titulos, salida.nombre), nombres.findIndex((n) => DICEN_ESPERA.includes(n))].find((k) => k >= 0 && !usadas.includes(k)) ??
    -1;
  return { datos, parecidos, caso: reconocerCaso(titulos, [...usadas, espera]), espera };
}

// Un guion solo es una celda sin dato. En una lista, también el cero que deja un BUSCARV que no encontró nada.
const VACIA = /^[-–—]+$/;
const sinDato = (c: Dato, t: string) => VACIA.test(t) || (t === '0' && c.tipo === 'lista' && !c.opciones?.includes('0'));

export interface Leido {
  valor: string;
  error: string;
}

export function leerDato(c: Dato, t: string): Leido {
  if (!t || sinDato(c, t.trim())) return { valor: '', error: '' };
  if (c.varias) {
    const { valores, nuevas } = opcionesDe(t, c.opciones ?? []);
    return { valor: unir(valores), error: nuevas.length ? porQueNo(c, nuevas[0]) : '' };
  }
  const valor = leerValor(c, t);
  return { valor, error: valor ? '' : porQueNo(c, t) };
}

export function leerCasos(filas: string[][], mapa: MapaCasos, campos: Dato[]): CasoLeido[] {
  return filas.map((f, k) => {
    const x: CasoLeido = { nombre: f[mapa.caso] || `Fila ${k + 1}`, datos: {}, errores: {}, espera: f[mapa.espera] ?? '' };
    for (const c of campos) {
      const { valor, error } = leerDato(c, f[mapa.datos[c.id]] ?? '');
      if (valor) x.datos[c.id] = valor;
      if (error) x.errores[c.id] = error;
    }
    return x;
  });
}

// 1,250.00 y 1250 son la misma respuesta.
export const mismoValor = (def: DefinicionDato, a: string, b: string): boolean =>
  a === b || (def.tipo === 'numero' && !!a && !!b && aNumero(a) === aNumero(b));

export function coincide(salida: DefinicionDato, espera: string, valor: string, texto: string): boolean {
  if (limpio(espera) === limpio(texto)) return true;
  if (!valor) return false;
  if (!salida.varias) return mismoValor(salida, leerValor(salida, espera), valor);
  const { valores, nuevas } = opcionesDe(espera, salida.opciones ?? []);
  return !nuevas.length && [...valores].sort().join() === partes(valor).sort().join();
}
