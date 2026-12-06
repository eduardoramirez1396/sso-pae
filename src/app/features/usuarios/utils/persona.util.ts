import { reglaDocumento } from '../data/persona.data';
import { Identidad, TipoDocumento } from '../models/identidad.model';
import { CampoPersona, DatosPersona } from '../models/persona.model';
import { nombreCompleto, separarNombre, tituloNombre } from './nombre.util';

export const personaVacia = (): DatosPersona => ({
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  tipoDocumento: 'DNI',
  numeroDocumento: '',
  sexo: '',
  nacimiento: '',
  celular: '',
});

export function limpiarPersona(d: DatosPersona): DatosPersona {
  return {
    ...d,
    nombres: tituloNombre(d.nombres),
    apellidoPaterno: tituloNombre(d.apellidoPaterno),
    apellidoMaterno: tituloNombre(d.apellidoMaterno),
    numeroDocumento: (d.numeroDocumento ?? '').replace(/\s+/g, '').toUpperCase(),
    celular: ((c) => (c.length > 9 && c.startsWith('51') ? c.slice(2) : c))((d.celular ?? '').replace(/[\s()+-]/g, '')),
    nacimiento: (d.nacimiento ?? '').trim(),
  };
}

function fechaReal(y: number, m: number, d: number): boolean {
  const f = new Date(y, m - 1, d);
  return f.getFullYear() === y && f.getMonth() === m - 1 && f.getDate() === d;
}

export function fechaIso(t: string): string {
  const v = (t ?? '').trim();
  if (!v) return '';
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) return fechaReal(+m[1], +m[2], +m[3]) ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : v;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (m) return fechaReal(+m[3], +m[2], +m[1]) ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : v;
  return v;
}

export function edad(nacimiento: string | undefined, ahora: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nacimiento ?? '');
  if (!m || !fechaReal(+m[1], +m[2], +m[3])) return null;
  const hoy = new Date(ahora);
  let e = hoy.getFullYear() - Number(m[1]);
  const mes = hoy.getMonth() + 1;
  if (mes < Number(m[2]) || (mes === Number(m[2]) && hoy.getDate() < Number(m[3]))) e--;
  return e;
}

const LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;

export function errorDocumento(tipo: TipoDocumento | '', numero: string): string {
  const t = reglaDocumento(tipo);
  if (!t || !numero) return '';
  const ok = t.soloNumeros
    ? new RegExp(`^\\d{${t.largo}}$`).test(numero)
    : new RegExp(`^[A-Z0-9]{${t.minimo},${t.largo}}$`).test(numero);
  if (ok) return '';
  if (t.soloNumeros) return `El ${t.corto} tiene ${t.largo} dígitos.`;
  return `El ${t.id === 'PAS' ? 'pasaporte' : 'documento'} tiene de ${t.minimo} a ${t.largo} letras o números.`;
}

export function erroresPersona(
  d0: DatosPersona,
  ahora: number,
  dueno?: (tipo: TipoDocumento, numero: string) => Identidad | undefined,
): Partial<Record<CampoPersona, string>> {
  const d = limpiarPersona(d0);
  const e: Partial<Record<CampoPersona, string>> = {};
  if (d.nombres && !LETRAS.test(d.nombres)) e.nombres = 'Los nombres solo admiten letras.';
  if (d.apellidoPaterno && !LETRAS.test(d.apellidoPaterno)) e.apellidoPaterno = 'El apellido solo admite letras.';
  if (d.apellidoMaterno && !LETRAS.test(d.apellidoMaterno)) e.apellidoMaterno = 'El apellido solo admite letras.';
  if (d.tipoDocumento && d.numeroDocumento) {
    const f = errorDocumento(d.tipoDocumento, d.numeroDocumento);
    const x = f ? undefined : dueno?.(d.tipoDocumento, d.numeroDocumento);
    if (f || x)
      e.numeroDocumento =
        f ||
        (x!.estado === 'baja'
          ? `${x!.nombre} ya tuvo una cuenta con ese documento y está dada de baja: reactívala en vez de crear otra.`
          : `Ese documento ya lo tiene ${x!.nombre}.`);
  }
  if (d.nacimiento) {
    const a = edad(d.nacimiento, ahora);
    if (a === null) e.nacimiento = 'Revisa la fecha: usa dd/mm/aaaa, por ejemplo 14/03/1988.';
    else if (a < 18 || a > 90) e.nacimiento = 'Revisa la fecha: debe tener entre 18 y 90 años.';
  }
  if (d.celular && !/^9\d{8}$/.test(d.celular)) e.celular = 'El celular tiene 9 dígitos y empieza con 9.';
  return e;
}

function faltantesPersona(d0: DatosPersona): string[] {
  const d = limpiarPersona(d0);
  return [
    !d.nombres && 'los nombres',
    !d.apellidoPaterno && 'el apellido paterno',
    !d.tipoDocumento && 'el tipo de documento',
    !d.numeroDocumento && 'el número de documento',
    !d.sexo && 'el sexo',
  ].filter((x): x is string => !!x);
}

export function problemaPersona(
  d: DatosPersona,
  ahora: number,
  dueno?: (tipo: TipoDocumento, numero: string) => Identidad | undefined,
): string {
  const falta = faltantesPersona(d);
  if (falta.length) return `Completa ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
  const e = erroresPersona(d, ahora, dueno);
  return Object.values(e)[0] ?? '';
}

export function datosDe(i: Identidad): DatosPersona {
  const s = separarNombre(i.nombre);
  return {
    nombres: i.nombres ?? s.nombres,
    apellidoPaterno: i.apellidoPaterno ?? s.apellidoPaterno,
    apellidoMaterno: i.apellidoMaterno ?? s.apellidoMaterno,
    tipoDocumento: i.tipoDocumento ?? 'DNI',
    numeroDocumento: i.numeroDocumento ?? '',
    sexo: i.sexo ?? '',
    nacimiento: i.nacimiento ?? '',
    celular: i.celular ?? '',
  };
}

export function camposPersona(d0: DatosPersona): Partial<Identidad> {
  const d = limpiarPersona(d0);
  return {
    nombre: nombreCompleto(d),
    nombres: d.nombres,
    apellidoPaterno: d.apellidoPaterno,
    apellidoMaterno: d.apellidoMaterno || undefined,
    tipoDocumento: d.tipoDocumento || undefined,
    numeroDocumento: d.numeroDocumento || undefined,
    sexo: d.sexo || undefined,
    nacimiento: d.nacimiento || undefined,
    celular: d.celular || undefined,
  };
}
