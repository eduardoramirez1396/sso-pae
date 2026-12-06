import { Sexo, TipoDocumento } from '../models/identidad.model';

export const TIPOS_DOCUMENTO: { id: TipoDocumento; nombre: string; corto: string; ayuda: string; largo: number; soloNumeros: boolean }[] = [
  { id: 'DNI', nombre: 'DNI', corto: 'DNI', ayuda: '8 dígitos', largo: 8, soloNumeros: true },
  { id: 'CE', nombre: 'Carné de extranjería', corto: 'CE', ayuda: '9 dígitos', largo: 9, soloNumeros: true },
  { id: 'CPP', nombre: 'Carné de permiso temporal de permanencia', corto: 'CPP', ayuda: '9 dígitos', largo: 9, soloNumeros: true },
  { id: 'PAS', nombre: 'Pasaporte', corto: 'Pasaporte', ayuda: 'De 6 a 12 letras o números', largo: 12, soloNumeros: false },
];

export const SEXOS: { id: Sexo; nombre: string }[] = [
  { id: 'F', nombre: 'Femenino' },
  { id: 'M', nombre: 'Masculino' },
];
