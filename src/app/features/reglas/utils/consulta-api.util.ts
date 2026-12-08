import { ResultadoCaso } from '../models/caso.model';
import { Dato, DefinicionDato } from '../models/dato.model';
import { aNumero, limpio, partes } from './valor.util';
import { faltanFeriados } from '@features/feriados/utils/feriado.util';

const clave = (nombre: string) => limpio(nombre).replace(/[^a-z0-9]+/g, '_');

function json(def: DefinicionDato, v: string): string | number | boolean | string[] | null {
  // Quien recibe varias, recibe siempre una lista.
  if (def.varias) return partes(v);
  if (!v) return null;
  if (def.tipo === 'numero') return aNumero(v);
  return def.tipo === 'sino' ? v === 'Sí' : v;
}

// Con el lugar, el lote, el proveedor o el colegio, el motor sabe qué situaciones le tocan al caso.
export function pedido(donde: Dato[], datos: Dato[], valores: Record<string, string>): string {
  const campos = (l: Dato[]) => Object.fromEntries(l.map((d) => [clave(d.nombre), json(d, valores[d.id] ?? '')]));
  return JSON.stringify({ ...campos(donde), datos: campos(datos) }, null, 2);
}

export function respuesta(codigo: string, version: number, salida: DefinicionDato, r: ResultadoCaso, situaciones: string[]): string {
  return JSON.stringify(
    {
      regla: codigo,
      version,
      ...(situaciones.length ? { situaciones } : {}),
      califica: r.califica,
      item: r.item,
      [clave(salida.nombre)]: json(salida, r.valor),
      ...(r.mensaje ? { mensaje: r.mensaje } : {}),
      ...(r.falta || r.incompletos.length ? { aviso: r.falta || faltanFeriados(r.incompletos) } : {}),
    },
    null,
    2,
  );
}
