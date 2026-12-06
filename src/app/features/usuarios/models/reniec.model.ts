import { DatosPersona } from './persona.model';

export type DatosReniec = Pick<DatosPersona, 'nombres' | 'apellidoPaterno' | 'apellidoMaterno' | 'sexo' | 'nacimiento'>;

export type MotivoSinDatos = 'sin_conexion' | 'falla' | 'no_figura';

export type RespuestaReniec = { ok: true; datos: DatosReniec } | { ok: false; motivo: MotivoSinDatos };
