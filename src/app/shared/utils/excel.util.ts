import { diaDe, isoDe } from '@core/tiempo/fechas.util';
import { parejas } from './hoja.util';
import { abrirZip, Zip } from './zip.util';

export interface HojaExcel {
  nombre: string;
  // Las filas desde los títulos. Si pasan del máximo, se deja de leer.
  leer: (maximo: number, avance: (n: number) => void) => Promise<string[][]>;
}

// Cuánto trabaja seguido antes de dejar respirar a la pantalla.
const TANDA = 40;
// Excel cuenta los días desde aquí.
const CERO = diaDe('1899-12-30');
const FECHAS = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 57, 58]);

const SIGNOS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const claro = (t: string) =>
  (t.includes('&')
    ? t.replace(/&(?:#(x?)([\da-f]+)|(\w+));/gi, (todo, hex: string, n: string, nombre: string) =>
        n ? String.fromCodePoint(parseInt(n, hex ? 16 : 10)) : (SIGNOS[nombre] ?? todo),
      )
    : t
  )
    .replace(/_x000D_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const textos = (x: string) => claro(Array.from(x.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)</g), (m) => m[1]).join(''));

const xml = (t: string) => new DOMParser().parseFromString(t, 'application/xml');
const todos = (d: Document, nombre: string) => [...d.getElementsByTagNameNS('*', nombre)];

export async function abrirExcel(f: Blob): Promise<HojaExcel[]> {
  const zip = await abrirZip(f);
  const destinos = new Map(
    todos(xml(await zip.texto('xl/_rels/workbook.xml.rels')), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target')!]),
  );
  const hojas = todos(xml(await zip.texto('xl/workbook.xml')), 'sheet').filter((h) => !h.getAttribute('state')?.includes('idden'));
  return hojas.flatMap((h) => {
    const id = [...h.attributes].find((a) => a.localName === 'id')?.value ?? '';
    const ruta =
      destinos
        .get(id)
        ?.replace(/^\//, '')
        .replace(/^(?!xl\/)/, 'xl/') ?? '';
    // Los gráficos también son hojas, pero no tienen filas.
    if (!ruta.includes('worksheets/')) return [];
    return [{ nombre: h.getAttribute('name') ?? '', leer: (maximo, avance) => leerFilas(zip, ruta, maximo, avance) } satisfies HojaExcel];
  });
}

// Los textos se guardan una sola vez y las celdas dicen cuál es el suyo.
async function compartidos(zip: Zip): Promise<string[]> {
  const l: string[] = [];
  if (!zip.tiene('xl/sharedStrings.xml')) return l;
  for await (const t of enteras(zip.partes('xl/sharedStrings.xml'), 'si'))
    for (const [x] of t.matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>[\s\S]*?<\/(?:\w+:)?si>)/g))
      l.push(textos(x.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '')));
  return l;
}

// Una fecha es un número con formato de fecha.
async function estilosFecha(zip: Zip): Promise<boolean[]> {
  if (!zip.tiene('xl/styles.xml')) return [];
  const d = xml(await zip.texto('xl/styles.xml'));
  const propias = new Set(
    todos(d, 'numFmt')
      .filter((n) => /[dy]/i.test((n.getAttribute('formatCode') ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')))
      .map((n) => Number(n.getAttribute('numFmtId'))),
  );
  return [...(todos(d, 'cellXfs')[0]?.children ?? [])].map((x) => {
    const id = Number(x.getAttribute('numFmtId'));
    return FECHAS.has(id) || propias.has(id);
  });
}

// El texto llega cortado en cualquier parte: se junta hasta que una etiqueta cierra.
async function* enteras(partes: ReadableStream<string>, etiqueta: string): AsyncGenerator<string> {
  const cierre = new RegExp(`</(?:\\w+:)?${etiqueta}>`, 'g');
  const lector = partes.getReader();
  let queda = '';
  try {
    for (let x = await lector.read(); !x.done; x = await lector.read()) {
      queda += x.value;
      let corte = 0;
      for (const m of queda.matchAll(cierre)) corte = m.index + m[0].length;
      if (!corte) continue;
      yield queda.slice(0, corte);
      queda = queda.slice(corte);
    }
  } finally {
    await lector.cancel().catch(() => undefined);
  }
}

function columna(ref: string): number {
  let n = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i) - 64;
    if (c < 1 || c > 26) break;
    n = n * 26 + c;
  }
  return n - 1;
}

async function leerFilas(zip: Zip, ruta: string, maximo: number, avance: (n: number) => void): Promise<string[][]> {
  const [comunes, fechas] = await Promise.all([compartidos(zip), estilosFecha(zip)]);
  const valor = (tipo: string | undefined, estilo: string | undefined, dentro: string): string => {
    if (tipo === 'inlineStr') return textos(dentro);
    const v = /<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</.exec(dentro)?.[1] ?? '';
    if (tipo === 's') return comunes[Number(v)] ?? '';
    if (tipo || !v) return claro(v);
    if (estilo && fechas[Number(estilo)]) return isoDe(CERO + Math.floor(Number(v)));
    // Excel guarda 0.1 como 0.10000000000000001.
    return v.length > 12 || /e/i.test(v) ? String(Number(Number(v).toPrecision(15))) : v;
  };
  const filas: string[][] = [];
  let pausa = performance.now() + TANDA;
  for await (const t of enteras(zip.partes(ruta), 'row')) {
    for (const [, dentro] of t.matchAll(/<(?:\w+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const fila: string[] = [];
      for (const [, atributos, x] of dentro.matchAll(/<(?:\w+:)?c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = /\sr="([A-Z]+)/.exec(atributos)?.[1];
        const k = ref ? columna(ref) : fila.length;
        while (fila.length < k) fila.push('');
        fila[k] = x ? valor(/\st="(\w+)"/.exec(atributos)?.[1], /\ss="(\d+)"/.exec(atributos)?.[1], x) : '';
      }
      if (fila.some(Boolean)) filas.push(fila);
    }
    if (filas.length > maximo + VISTAZO) break;
    if (performance.now() > pausa) {
      avance(filas.length);
      await new Promise((ok) => setTimeout(ok));
      pausa = performance.now() + TANDA;
    }
  }
  return parejas(desdeTitulos(filas));
}

const VISTAZO = 30;
const numero = (t: string) => /^-?[\d.,]+$/.test(t);

// Arriba suele haber un título y líneas sueltas. La tabla empieza en la primera fila casi llena y sin números.
function desdeTitulos(filas: string[][]): string[][] {
  const llenas = (f: string[]) => f.filter(Boolean).length;
  const vistas = filas.slice(0, VISTAZO);
  const ancho = Math.max(0, ...vistas.map(llenas));
  const k = vistas.findIndex((f) => llenas(f) >= ancho * 0.6 && f.filter(numero).length <= llenas(f) * 0.2);
  return filas.slice(Math.max(0, k));
}
