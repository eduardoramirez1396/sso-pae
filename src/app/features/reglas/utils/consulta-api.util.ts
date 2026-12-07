import { ResultadoCaso } from '../models/caso.model';
import { Dato, DefinicionDato } from '../models/dato.model';
import { aNumero, limpio } from './valor.util';

const clave = (nombre: string) => limpio(nombre).replace(/[^a-z0-9]+/g, '_');

function json(def: DefinicionDato, v: string): string | number | boolean | null {
  if (!v) return null;
  if (def.tipo === 'numero') return aNumero(v);
  return def.tipo === 'sino' ? v === 'Sí' : v;
}

// Con la unidad territorial el motor sabe si ahí hay una situación especial.
export function pedido(datos: Dato[], valores: Record<string, string>, unidad: string): string {
  return JSON.stringify(
    {
      ...(unidad ? { unidad_territorial: unidad } : {}),
      datos: Object.fromEntries(datos.map((d) => [clave(d.nombre), json(d, valores[d.id] ?? '')])),
    },
    null,
    2,
  );
}

export function respuesta(codigo: string, version: number, salida: DefinicionDato, r: ResultadoCaso, situacion: string): string {
  return JSON.stringify(
    {
      regla: codigo,
      version,
      ...(situacion ? { situacion } : {}),
      califica: r.califica,
      item: r.item,
      [clave(salida.nombre)]: json(salida, r.valor),
      ...(r.mensaje ? { mensaje: r.mensaje } : {}),
      ...(r.falta ? { aviso: r.falta } : {}),
    },
    null,
    2,
  );
}
