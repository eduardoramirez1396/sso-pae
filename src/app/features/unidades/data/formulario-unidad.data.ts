import { Unidad } from '../models/unidad.model';

export const CORTO: Partial<Record<Unidad['tipo'], string>> = {
  sede: 'Sede',
  oficina: 'Oficinas',
  ut: 'UT',
  cgc: 'Comités',
  empresa: 'Empresas',
};

export const PREFIJO_NOMBRE: Partial<Record<Unidad['tipo'], string>> = { oficina: 'Sede central · ', ut: 'UT ', cgc: 'CGC ' };

export const EJEMPLO: Partial<Record<Unidad['tipo'], string>> = {
  sede: 'Sede central',
  oficina: 'XYZ',
  ut: 'XYZ',
  cgc: 'XYZ 1',
  empresa: 'Empresa XYZ · RUC 20•••••0000',
};
