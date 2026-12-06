import { CambioCuenta, CuentaPersona } from '../models/cuenta-persona.model';
import { Identidad } from '../models/identidad.model';
import { DatosPersona } from '../models/persona.model';
import { TipoUsuarioId } from '../models/tipo-usuario.model';
import { datosDe, limpiarPersona } from './persona.util';

export function cambiosCuenta(i: Identidad, d: CuentaPersona, nombreTipo: (t: TipoUsuarioId) => string): CambioCuenta[] {
  const l: CambioCuenta[] = [];
  if (i.tipo !== d.tipo) l.push({ campo: 'tipo de usuario', antes: nombreTipo(i.tipo), despues: nombreTipo(d.tipo) });
  if (i.unidad !== d.unidad.trim()) l.push({ campo: 'unidad', antes: i.unidad, despues: d.unidad.trim() });
  if ((i.cargo ?? '') !== d.cargo.trim()) l.push({ campo: 'cargo', antes: i.cargo ?? '', despues: d.cargo.trim() });
  return l;
}

export function cambiosPersona(
  i: Identidad,
  d0: DatosPersona,
  correo: string,
  modalidad?: string,
  extra?: { correoPersonal?: string; foto?: string },
): string[] {
  const a = datosDe(i);
  const d = limpiarPersona(d0);
  const l: string[] = [];
  if (a.nombres !== d.nombres || a.apellidoPaterno !== d.apellidoPaterno || (a.apellidoMaterno ?? '') !== d.apellidoMaterno)
    l.push('nombres y apellidos');
  if (a.tipoDocumento !== d.tipoDocumento || a.numeroDocumento !== d.numeroDocumento) l.push('documento');
  if (a.sexo !== d.sexo) l.push('sexo');
  if (a.nacimiento !== d.nacimiento) l.push('fecha de nacimiento');
  if (a.celular !== d.celular) l.push('celular');
  if (a.grado !== d.grado) l.push('grado académico');
  if ((i.modalidad ?? '') !== (modalidad ?? '')) l.push('modalidad de trabajo');
  if (i.correo !== correo) l.push('correo institucional');
  if (extra && (i.correoPersonal ?? '') !== (extra.correoPersonal?.trim().toLowerCase() ?? '')) l.push('correo personal');
  if (extra && (i.foto ?? '') !== (extra.foto ?? '')) l.push('foto');
  return l;
}
