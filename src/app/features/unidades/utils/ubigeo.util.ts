import { DISTRITOS, PROVINCIAS } from '../data/ubigeo.data';

export function provinciasDe(departamento: string): string[] {
  return PROVINCIAS[departamento] ?? [];
}

export function distritosDe(departamento: string, provincia: string): string[] {
  return DISTRITOS[`${departamento}/${provincia}`] ?? [];
}

export function ubicacionTexto(u: { region?: string; provincia?: string; distrito?: string }): string {
  return [u.region, u.provincia, u.distrito].filter(Boolean).join(' › ');
}
