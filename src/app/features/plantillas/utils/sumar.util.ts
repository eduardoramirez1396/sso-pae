import { Caso } from '@features/reglas/models/caso.model';
import { Dato } from '@features/reglas/models/dato.model';
import { Regla } from '@features/reglas/models/regla.model';
import { limpio } from '@features/reglas/utils/valor.util';
import { ultima } from '@features/reglas/utils/version.util';
import { Plantilla } from '../models/plantilla.model';

// Los códigos que aquí se llaman de otra forma.
export type Cambio = Map<string, string>;

// Alguien la creó o la cambió: ya no es solo la de la plantilla.
export function tocada(r: Regla): boolean {
  const marcas = r.versiones.flatMap((v) => [v.creada, v.editada, v.pedida, v.devuelta, v.aprobada, v.publicada, v.descartada]);
  return !r.activa || marcas.some((m) => m && !m.sub.startsWith('ejemplo-'));
}

export function con<T>(cambio: Cambio, x: T): T {
  return JSON.parse(JSON.stringify(x), (_, v: unknown) => {
    if (typeof v === 'string') return cambio.get(v) ?? v;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.entries(v).map(([k, y]) => [cambio.get(k) ?? k, y as unknown]));
  }) as T;
}

function libre(proceso: string, codigo: string, suyas: Regla[]): string {
  const propuesto = `${proceso}-${codigo.split('-')[1]}`;
  if (!suyas.some((r) => r.codigo === propuesto)) return propuesto;
  const n = Math.max(...suyas.map((r) => Number(r.codigo.split('-')[1]))) + 1;
  return `${proceso}-${String(n).padStart(2, '0')}`;
}

// El dato que ya existe se usa tal como está; solo se le suman las opciones que le falten.
export function sumarDatos(previos: Dato[], nuevos: Dato[], cambio: Cambio): Dato[] {
  const l = [...previos];
  for (const d of nuevos) {
    const k = l.findIndex((x) => limpio(x.nombre) === limpio(d.nombre));
    const igual = l[k];
    if (!igual) l.push(d);
    else if (igual.tipo !== d.tipo) l.push({ ...d, nombre: `${d.nombre} (plantilla)` });
    else {
      if (igual.id !== d.id) cambio.set(d.id, igual.id);
      if (igual.opciones) l[k] = { ...igual, opciones: unirOpciones(igual.opciones, d.opciones ?? []) };
    }
  }
  return l;
}

const unirOpciones = (a: string[], b: string[]) => [...a, ...b.filter((o) => !a.some((x) => limpio(x) === limpio(o)))];

interface Guardado {
  guardadas: Regla[];
  // Las que se quedan como están.
  previas: Regla[];
  casos: Record<string, Caso[]>;
  cambio: Cambio;
}

// Las que todavía no están en su proceso, con un código libre y sus casos.
export function sumarReglas(p: Plantilla, { guardadas, previas, casos, cambio }: Guardado): Regla[] {
  const reglas: Regla[] = [];
  for (const regla of p.reglas) {
    const proceso = cambio.get(regla.proceso) ?? regla.proceso;
    const nombre = ultima(regla).contenido.nombre;
    const mismo = (r: Regla) => r.proceso === proceso && limpio(ultima(r).contenido.nombre) === limpio(nombre);
    const igual = previas.find(mismo);
    const suyas = [...guardadas, ...reglas].filter((r) => r.proceso === proceso);
    const codigo = (igual ?? guardadas.find(mismo))?.codigo ?? libre(proceso, regla.codigo, suyas);
    if (codigo !== regla.codigo) cambio.set(`regla:${regla.codigo}`, `regla:${codigo}`);
    if (igual) continue;
    reglas.push({ ...con(cambio, regla), codigo, proceso });
    sumarCasos(casos, codigo, con(cambio, p.casos[regla.codigo] ?? []));
  }
  return reglas;
}

export function sumarCasos(casos: Record<string, Caso[]>, clave: string, nuevos: Caso[]): void {
  const ya = casos[clave] ?? [];
  casos[clave] = [...ya, ...nuevos.filter((c) => !ya.some((x) => x.nombre === c.nombre))];
}
