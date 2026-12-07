import { AccionApp, EstadoRecurso, ModuloApp, OpcionApp } from '../models/estructura.model';

/** Nombre del permiso de una opción que no tiene acciones propias: entrar a ella. */
export const NOMBRE_ACCESO = 'Acceso';

/** Una opción, en cualquier nivel, con lo necesario para listarla. */
export interface FilaOpcion {
  modulo: ModuloApp;
  opcion: OpcionApp;
  /** Ruta de la opción: MOD/OPC/SUB… */
  ruta: string;
  /** Opciones desde el módulo hasta esta, incluida. */
  cadena: OpcionApp[];
  /** 0 para las opciones que cuelgan del módulo. */
  profundidad: number;
  /** Nombre con sus opciones padre: Padre › Hija. */
  camino: string;
  /** Sin acciones ni subopciones: el permiso es la opción misma. */
  soloAcceso: boolean;
  apagado: boolean;
}

/** Lo que hay en una ruta: el módulo, las opciones que recorre y, si termina en una, la acción. */
export interface RutaResuelta {
  modulo?: ModuloApp;
  cadena: OpcionApp[];
  accion?: AccionApp;
  /** Cada parte de la ruta existe. */
  completa: boolean;
}

export function subopciones(o: OpcionApp): OpcionApp[] {
  return o.opciones ?? [];
}

/** Rutas que se pueden permitir en una opción y lo que cuelga de ella. */
export function rutasOpcion(base: string, o: OpcionApp): string[] {
  const r = `${base}/${o.codigo}`;
  const subs = subopciones(o);
  if (!o.acciones.length && !subs.length) return [r];
  return [...o.acciones.map((a) => `${r}/${a.codigo}`), ...subs.flatMap((s) => rutasOpcion(r, s))];
}

export function rutasDe(mods: ModuloApp[]): string[] {
  return mods.flatMap((m) => m.opciones.flatMap((o) => rutasOpcion(m.codigo, o)));
}

/** Todas las opciones del módulo, en el orden del menú (padre antes que sus hijas). */
export function filasDe(m: ModuloApp): FilaOpcion[] {
  const out: FilaOpcion[] = [];
  const visitar = (lista: OpcionApp[], base: string, cadena: OpcionApp[], apagado: boolean) => {
    for (const o of lista) {
      const ruta = `${base}/${o.codigo}`;
      const c = [...cadena, o];
      const off = apagado || o.estado === 'inactivo';
      out.push({
        modulo: m,
        opcion: o,
        ruta,
        cadena: c,
        profundidad: cadena.length,
        camino: c.map((x) => x.nombre).join(' › '),
        soloAcceso: !o.acciones.length && !subopciones(o).length,
        apagado: off,
      });
      visitar(subopciones(o), ruta, c, off);
    }
  };
  visitar(m.opciones, m.codigo, [], m.estado === 'inactivo');
  return out;
}

export function todasLasFilas(mods: ModuloApp[]): FilaOpcion[] {
  return mods.flatMap((m) => filasDe(m));
}

export function contarOpciones(mods: ModuloApp[]): number {
  return todasLasFilas(mods).length;
}

export function accionesDe(mods: ModuloApp[]): AccionApp[] {
  return todasLasFilas(mods).flatMap((f) => f.opcion.acciones);
}

/** Recorre una ruta MOD/OPC[/SUB…][/ACC]. La última parte puede ser una opción o una acción. */
export function resolver(mods: ModuloApp[], ruta: string): RutaResuelta {
  const [m, ...resto] = ruta ? ruta.split('/') : [];
  const modulo = m ? mods.find((x) => x.codigo === m) : undefined;
  const cadena: OpcionApp[] = [];
  if (!modulo) return { cadena, completa: false };
  let lista = modulo.opciones;
  for (let i = 0; i < resto.length; i++) {
    const c = resto[i];
    const op = lista.find((x) => x.codigo === c);
    if (op) {
      cadena.push(op);
      lista = subopciones(op);
      continue;
    }
    const actual = cadena.at(-1);
    const accion = actual && i === resto.length - 1 ? actual.acciones.find((a) => a.codigo === c) : undefined;
    return { modulo, cadena, accion, completa: !!accion };
  }
  return { modulo, cadena, completa: true };
}

/** Módulo, opción o acción que está en la ruta. */
export function elementoEn(mods: ModuloApp[], ruta: string): { codigo: string; nombre: string; estado: EstadoRecurso } | undefined {
  const r = resolver(mods, ruta);
  if (!r.completa) return undefined;
  return r.accion ?? r.cadena.at(-1) ?? r.modulo;
}

/** La lista en la que vive lo que está en la ruta, para reordenar o quitar. */
export function listaDe(mods: ModuloApp[], ruta: string): { codigo: string; nombre: string; estado: EstadoRecurso }[] | undefined {
  const r = resolver(mods, ruta);
  if (!r.completa) return undefined;
  if (r.accion) return r.cadena.at(-1)!.acciones;
  if (r.cadena.length === 1) return r.modulo!.opciones;
  if (r.cadena.length > 1) return (r.cadena.at(-2)!.opciones ??= []);
  return mods;
}

/** Texto legible de una ruta: Módulo › Opción › Subopción › Acción. */
export function textoRuta(mods: ModuloApp[], ruta: string): string {
  const r = resolver(mods, ruta);
  if (!r.completa || !r.modulo) return ruta;
  const partes = [r.modulo.nombre, ...r.cadena.map((o) => o.nombre)];
  if (r.accion) partes.push(r.accion.nombre);
  else if (r.cadena.length && !r.cadena.at(-1)!.acciones.length) partes.push(NOMBRE_ACCESO);
  return partes.join(' › ');
}

/** Solo lo activo, en todos los niveles. */
export function soloActivas(lista: OpcionApp[]): OpcionApp[] {
  return lista
    .filter((o) => o.estado === 'activo')
    .map((o) => ({ ...o, acciones: o.acciones.filter((a) => a.estado === 'activo'), opciones: soloActivas(subopciones(o)) }));
}

export function codigoDe(nombre: string, usados: Set<string>): string {
  const palabras = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .split(' ')
    .filter((p) => p.length > 2);
  let base = (palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? 'NUEVO')).slice(0, palabras.length > 1 ? 4 : 3);
  if (base.length < 2) base = (base + 'X').slice(0, 2);
  let c = base;
  for (let n = 2; usados.has(c); n++) c = `${base.slice(0, 6)}${n}`;
  return c;
}

/** Códigos ocupados dentro de una opción: sus subopciones y sus acciones comparten espacio. */
export function codigosEn(o: OpcionApp): Set<string> {
  return new Set([...subopciones(o).map((x) => x.codigo), ...o.acciones.map((a) => a.codigo)]);
}
