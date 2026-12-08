import { Archivo } from '@core/archivos/archivo.model';
import { peso } from '@core/archivos/archivo.util';
import { FORMATOS } from '@core/archivos/formatos.data';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ArchivoNorma, Norma } from '../models/norma.model';

export const vigente = (n: Norma | undefined): ArchivoNorma | undefined => n?.archivos?.at(-1);

export const nombreVersion = (a: ArchivoNorma): string => `${a.nombre} (versión ${a.version})`;

export const tipoYPeso = (a: Archivo): string => `${FORMATOS[a.formato].t}, ${peso(a.peso)}`;

// Cómo se muestra un archivo ya subido.
export const subido = (a: ArchivoNorma) => ({
  ...a,
  detalle: `Versión ${a.version} · ${tipoYPeso(a)}`,
  subio: `Subido por ${a.subido.por}, ${fechaHora(a.subido.t)}`,
  abre: FORMATOS[a.formato].seVe ? 'Ver' : 'Descargar',
});
