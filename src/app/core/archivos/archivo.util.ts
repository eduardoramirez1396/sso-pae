import { uuid } from '../cripto/aleatorio.util';
import { b64url } from '../cripto/codificacion.util';
import { sha256 } from '../cripto/hash.util';
import { ArchivoElegido, FormatoArchivo } from './archivo.model';
import { FORMATOS, PESO_MAXIMO } from './formatos.data';

const LARGO_NOMBRE = 120;

export function peso(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  const n = (v: number, d: number) => new Intl.NumberFormat('es-PE', { maximumFractionDigits: d }).format(v);
  return mb >= 1 ? `${n(mb, 1)} MB` : `${n(Math.max(1, bytes / 1024), 0)} KB`;
}

export async function leerArchivo(f: File): Promise<ArchivoElegido> {
  const extension = f.name.split('.').pop()?.toLowerCase() ?? '';
  const formato = (Object.keys(FORMATOS) as FormatoArchivo[]).find((k) => FORMATOS[k].extensiones.includes(extension));
  if (!formato) throw new Error('Solo se puede subir PDF, Word o imagen.');
  if (f.size > PESO_MAXIMO) throw new Error(`Pesa ${peso(f.size)}. Lo máximo es ${peso(PESO_MAXIMO)}.`);
  const { mime, firma, t } = FORMATOS[formato];
  const datos = new Uint8Array(await f.arrayBuffer());
  // Algunos PDF traen unos bytes antes de su firma.
  const inicio = String.fromCharCode(...datos.subarray(0, 1024));
  if (formato === 'pdf' ? !inicio.includes(firma) : !inicio.startsWith(firma))
    throw new Error(`El archivo está dañado o no es ${t === 'Imagen' ? 'una imagen' : `un ${t}`}.`);
  const nombre = f.name.length > LARGO_NOMBRE ? `${f.name.slice(0, LARGO_NOMBRE - extension.length - 1)}.${extension}` : f.name;
  return {
    archivo: { id: uuid(), nombre, formato, peso: f.size, huella: b64url(await sha256(datos)) },
    contenido: new Blob([datos], { type: mime }),
  };
}
