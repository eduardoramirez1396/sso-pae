import { DIA } from '@core/tiempo/fechas.util';
import { TipoUnidadDef } from '../models/tipo-unidad.model';
import { Unidad } from '../models/unidad.model';
import { siglaUnidad } from '../utils/unidad.util';

export function unidadesSemilla(ahora: number): Unidad[] {
  const u = (id: string, nombre: string, tipo: Unidad['tipo'], codigo: string, padre?: string, region?: string, dias = 600): Unidad => ({
    id,
    nombre,
    tipo,
    codigo,
    padre,
    region,
    estado: 'activa',
    creada: ahora - dias * DIA,
    creadaPor: 'Instalación del sistema',
  });
  return conProvincias(
    conAbreviaturas([
      u('UN-01', 'Sede central', 'sede', 'SC', undefined, 'Lima'),
      u('UN-02', 'Sede central · Oficina de seguridad', 'oficina', 'SC-OSI', 'Sede central', 'Lima'),
      u('UN-03', 'Sede central · UTI', 'oficina', 'SC-UTI', 'Sede central', 'Lima'),
      u('UN-04', 'UT Amazonas', 'ut', 'UT-01', undefined, 'Amazonas', 540),
      u('UN-05', 'UT Apurímac', 'ut', 'UT-03', undefined, 'Apurímac', 540),
      u('UN-06', 'UT Cusco', 'ut', 'UT-08', undefined, 'Cusco', 540),
      u('UN-07', 'UT Piura', 'ut', 'UT-20', undefined, 'Piura', 120),
      u('UN-08', 'CGC Amazonas 1', 'cgc', 'CGC-01-1', 'UT Amazonas', 'Amazonas', 400),
      u('UN-09', 'CGC Amazonas 2', 'cgc', 'CGC-01-2', 'UT Amazonas', 'Amazonas', 400),
      u('UN-10', 'Empresa A · RUC 20•••••4512', 'empresa', 'PRV-4512', undefined, 'Amazonas', 300),
      u('UN-11', 'Empresa B · RUC 20•••••7731', 'empresa', 'PRV-7731', undefined, 'Cusco', 300),
    ]),
  );
}

const ABREVIATURA_SEMILLA: Record<string, string> = { 'UN-02': 'OSI' };

const PROVINCIA_SEMILLA: Record<string, string> = {
  'UN-01': 'Lima',
  'UN-02': 'Lima',
  'UN-03': 'Lima',
  'UN-04': 'Chachapoyas',
  'UN-05': 'Abancay',
  'UN-06': 'Cusco',
  'UN-07': 'Piura',
  'UN-08': 'Chachapoyas',
  'UN-09': 'Utcubamba',
};

export function conProvincias(l: Unidad[]): Unidad[] {
  for (const u of l) if (!u.provincia && u.region && PROVINCIA_SEMILLA[u.id]) u.provincia = PROVINCIA_SEMILLA[u.id];
  return l;
}

export function conAbreviaturas(l: Unidad[], tipos: TipoUnidadDef[] = []): Unidad[] {
  const usadas = new Set(l.map((u) => u.abreviatura).filter((x): x is string => !!x));
  for (const u of l) {
    if (u.abreviatura) continue;
    u.abreviatura = ABREVIATURA_SEMILLA[u.id] ?? siglaUnidad(u.tipo, u.nombre, usadas, tipos);
    usadas.add(u.abreviatura);
  }
  return l;
}
