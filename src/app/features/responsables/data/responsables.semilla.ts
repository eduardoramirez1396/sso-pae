import { DIA } from '@core/tiempo/fechas.util';
import { Delegacion } from '../models/delegacion.model';

export function delegacionesSemilla(ahora: number): Delegacion[] {
  return [
    {
      id: 'DL-01',
      sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015',
      unidad: 'UT Amazonas',
      tipos: ['personal_pae', 'personal_campo'],
      permisos: { crear: true, suspender: true, baja: false, cerrarSesiones: true, asignarAccesos: true },
      apps: ['sgi-web', 'app-campo'],
      hasta: ahora + 180 * DIA,
      otorgadoPor: 'Lucía Ferrer Salas',
      creado: ahora - 20 * DIA,
      estado: 'vigente',
    },
  ];
}
