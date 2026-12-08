// Lee un .zip por partes, sin cargarlo entero: un .xlsx es un .zip con hojas adentro.
export interface Zip {
  texto: (nombre: string) => Promise<string>;
  partes: (nombre: string) => ReadableStream<string>;
  tiene: (nombre: string) => boolean;
}

interface Entrada {
  comprimida: boolean;
  desde: number;
  largo: number;
}

const FIN = 0x06054b50;
const FICHA = 0x02014b50;
// El final del archivo puede llevar un comentario de hasta 64 KB.
const COLA = 65_557;

export async function abrirZip(f: Blob): Promise<Zip> {
  const trozo = async (a: number, b: number) => new DataView(await f.slice(a, b).arrayBuffer());
  const cola = await trozo(Math.max(0, f.size - COLA), f.size);
  let k = cola.byteLength - 22;
  while (k >= 0 && cola.getUint32(k, true) !== FIN) k--;
  if (k < 0) throw new Error('No es un archivo de Excel.');
  const desde = cola.getUint32(k + 16, true);
  const indice = await trozo(desde, desde + cola.getUint32(k + 12, true));
  const entradas = new Map<string, Entrada>();
  for (let i = 0; i + 46 <= indice.byteLength && indice.getUint32(i, true) === FICHA;) {
    const [nombre, extra, nota] = [28, 30, 32].map((x) => indice.getUint16(i + x, true));
    entradas.set(new TextDecoder().decode(new Uint8Array(indice.buffer, i + 46, nombre)), {
      comprimida: indice.getUint16(i + 10, true) === 8,
      largo: indice.getUint32(i + 20, true),
      desde: indice.getUint32(i + 42, true),
    });
    i += 46 + nombre + extra + nota;
  }

  const partes = (nombre: string): ReadableStream<string> => {
    const e = entradas.get(nombre);
    if (!e) throw new Error('El archivo de Excel está incompleto.');
    const bytes = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>();
    void (async () => {
      // Antes de los datos va una ficha que se repite y mide distinto.
      const cabeza = await trozo(e.desde, e.desde + 30);
      const inicio = e.desde + 30 + cabeza.getUint16(26, true) + cabeza.getUint16(28, true);
      await f
        .slice(inicio, inicio + e.largo)
        .stream()
        .pipeTo(bytes.writable);
    })().catch(() => undefined);
    const llano = e.comprimida ? bytes.readable.pipeThrough(new DecompressionStream('deflate-raw')) : bytes.readable;
    return llano.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array<ArrayBuffer>>);
  };
  return {
    partes,
    tiene: (nombre) => entradas.has(nombre),
    texto: async (nombre) => {
      let t = '';
      const r = partes(nombre).getReader();
      for (let x = await r.read(); !x.done; x = await r.read()) t += x.value;
      return t;
    },
  };
}
