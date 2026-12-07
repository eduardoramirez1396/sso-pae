import { Sexo, TipoDocumento } from '../models/identidad.model';

export interface ReglaDocumento {
  id: TipoDocumento;
  nombre: string;
  corto: string;
  ayuda: string;
  minimo: number;
  largo: number;
  soloNumeros: boolean;
}

export const TIPOS_DOCUMENTO: ReglaDocumento[] = [
  { id: 'DNI', nombre: 'DNI', corto: 'DNI', ayuda: '8 dígitos', minimo: 8, largo: 8, soloNumeros: true },
  { id: 'CE', nombre: 'Carné de extranjería', corto: 'CE', ayuda: '9 dígitos', minimo: 9, largo: 9, soloNumeros: true },
  {
    id: 'CPP',
    nombre: 'Carné de permiso temporal de permanencia',
    corto: 'CPP',
    ayuda: '9 dígitos',
    minimo: 9,
    largo: 9,
    soloNumeros: true,
  },
  { id: 'PAS', nombre: 'Pasaporte', corto: 'Pasaporte', ayuda: 'De 6 a 12 letras o números', minimo: 6, largo: 12, soloNumeros: false },
];

/** Regla del número de documento. Los tipos agregados en el catálogo usan una regla general. */
export function reglaDocumento(id: TipoDocumento | '' | undefined): ReglaDocumento | undefined {
  if (!id) return undefined;
  return (
    TIPOS_DOCUMENTO.find((t) => t.id === id) ?? {
      id,
      nombre: id,
      corto: id,
      ayuda: 'De 4 a 15 letras o números',
      minimo: 4,
      largo: 15,
      soloNumeros: false,
    }
  );
}

export const SEXOS: { id: Sexo; nombre: string }[] = [
  { id: 'F', nombre: 'Femenino' },
  { id: 'M', nombre: 'Masculino' },
];
