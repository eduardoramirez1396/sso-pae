import { LUGAR } from '@features/alcances/data/alcances.data';
import { Calendario } from '@features/feriados/models/calendario.model';
import { conHabiles, OPERACIONES } from '../data/operaciones.data';
import { Dato, TipoDato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { ContenidoRegla } from '../models/regla.model';

export type BuscarDato = (id: string) => Dato | undefined;

// De dónde salen los datos, las otras reglas y los días de trabajo.
export interface Fuente {
  dato: BuscarDato;
  // La que rige hoy; con un día, la que regía entonces.
  regla: (codigo: string, dia?: string) => ContenidoRegla | undefined;
  // Todas las que se publicaron: un caso con fecha puede caer en cualquiera.
  publicadas: (codigo: string) => ContenidoRegla[];
  calendario: (unidad: string) => Calendario;
}

// De dónde es el caso: con eso se sabe qué situaciones y qué feriados le tocan.
export const idDonde = (alcance: string) => `en:${alcance}`;
export const EN_LUGAR = idDonde(LUGAR);

export const SITUACION = 'situacion';
export const NORMAL = 'Normal';
// Pueden pasar varias a la vez: un lote bloqueado en un lugar con lluvias.
export const UNE = ' + ';

const PREFIJO = 'regla:';
export const idRegla = (codigo: string) => PREFIJO + codigo;
export const codigoRegla = (id: string) => (id.startsWith(PREFIJO) ? id.slice(PREFIJO.length) : '');

// Dentro de una regla también son datos sus fórmulas y el resultado de otras reglas.
export function buscarEn(formulas: Formula[], fuente: Fuente): BuscarDato {
  return (id) => {
    const k = formulas.findIndex((f) => f.id === id);
    if (k >= 0) {
      const f = formulas[k];
      const tipo = tipoFormula(f, buscarAntes(formulas, k, fuente)) ?? 'numero';
      return { id, nombre: f.nombre, tipo, ...(tipo === 'numero' && f.unidad ? { unidad: f.unidad } : {}), origen: 'formula' };
    }
    const codigo = codigoRegla(id);
    if (!codigo) return fuente.dato(id);
    const otra = fuente.regla(codigo);
    return otra && { ...otra.salida, id, nombre: otra.nombre, origen: 'regla' };
  };
}

// Una fórmula solo usa las que están antes: así nunca se llaman en círculo.
export const buscarAntes = (formulas: Formula[], k: number, fuente: Fuente): BuscarDato => buscarEn(formulas.slice(0, k), fuente);

// Qué queda después de cada paso: un número, una fecha o nada si los pasos no encajan.
export function tiposPorPaso(f: Formula, buscar: BuscarDato): (TipoDato | null)[] {
  let queda: TipoDato | null = null;
  return f.pasos.map((p, k) => {
    const tipo = p.dato ? (buscar(p.dato)?.tipo ?? null) : p.numero ? 'numero' : null;
    if (!k) queda = tipo === 'numero' || tipo === 'fecha' ? tipo : null;
    else {
      const def: TipoDato | undefined = queda ? OPERACIONES[queda]?.find((o) => o.op === p.op && o.con === tipo)?.queda : undefined;
      queda = def ?? null;
    }
    return queda;
  });
}

export const tipoFormula = (f: Formula, buscar: BuscarDato): TipoDato | null => tiposPorPaso(f, buscar).at(-1) ?? null;

const idsFormulas = (c: ContenidoRegla) => c.formulas.flatMap((f) => f.pasos.map((p) => p.dato));

const idsItems = (c: ContenidoRegla) =>
  c.tipo === 'tabla' ? c.items.flatMap((i) => i.condiciones.flatMap((x) => [x.dato, ...(x.otro ? x.valores : [])])) : [];

// Todo lo que nombra la regla: datos, fórmulas y otras reglas.
export const usados = (c: ContenidoRegla): string[] => [
  ...new Set([c.manda ?? '', ...(c.tipo === 'parametro' ? [] : [...idsItems(c), ...idsFormulas(c)])].filter(Boolean)),
];

export const reglasUsadas = (c: ContenidoRegla): string[] => usados(c).map(codigoRegla).filter(Boolean);

// Lo que puede responder otra regla: la de hoy y, si el caso trae la fecha que manda, también las de otros años.
function posibles(codigo: string, fuente: Fuente, vistas: string[], conDia: boolean): ContenidoRegla[] {
  const hoy = vistas.includes(codigo) ? undefined : fuente.regla(codigo);
  if (!hoy) return [];
  return conDia || hoy.manda ? [...new Set([hoy, ...fuente.publicadas(codigo)])] : [hoy];
}

// Los datos que debe mandar el sistema, contando los que piden las reglas en las que se apoya.
export function datosPedidos(c: ContenidoRegla, fuente: Fuente, vistas: string[] = [], conDia = !!c.manda): string[] {
  const propias = new Set(c.formulas.map((f) => f.id));
  const l = usados(c).flatMap((id) => {
    const codigo = codigoRegla(id);
    if (!codigo) return propias.has(id) ? [] : [id];
    return posibles(codigo, fuente, vistas, conDia).flatMap((x) => datosPedidos(x, fuente, [...vistas, codigo], conDia || !!x.manda));
  });
  return [...new Set(l)];
}

// Las situaciones que cambian el resultado, también por las reglas en las que se apoya.
export function situacionesPrevistas(c: ContenidoRegla, fuente: Fuente, vistas: string[] = [], conDia = !!c.manda): string[] {
  const propias = c.tipo === 'tabla' ? c.items.flatMap((i) => i.condiciones.flatMap((x) => (x.dato === SITUACION ? x.valores : []))) : [];
  const otras = reglasUsadas(c).flatMap((codigo) =>
    posibles(codigo, fuente, vistas, conDia).flatMap((x) => situacionesPrevistas(x, fuente, [...vistas, codigo], conDia || !!x.manda)),
  );
  return [...propias, ...otras];
}

// Si cuenta días hábiles, ella o alguna en la que se apoya.
export function cuentaHabiles(c: ContenidoRegla, fuente: Fuente, vistas: string[] = [], conDia = !!c.manda): boolean {
  if (c.tipo === 'parametro') return false;
  return (
    c.formulas.some(conHabiles) ||
    reglasUsadas(c).some((codigo) =>
      posibles(codigo, fuente, vistas, conDia).some((x) => cuentaHabiles(x, fuente, [...vistas, codigo], conDia || !!x.manda)),
    )
  );
}

export function dependeDe(c: ContenidoRegla, codigo: string, fuente: Fuente, vistas: string[] = [], conDia = !!c.manda): boolean {
  return reglasUsadas(c).some((x) => {
    if (x === codigo) return true;
    return posibles(x, fuente, vistas, conDia).some((o) => dependeDe(o, codigo, fuente, [...vistas, x], conDia || !!o.manda));
  });
}
