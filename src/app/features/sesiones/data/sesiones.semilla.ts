import { MIN } from '@core/tiempo/fechas.util';
import { Sesion } from '../models/sesion.model';

export function sesionesSemilla(ahora: number, navegadorAjeno: string): Omit<Sesion, 'venceMax' | 'inactividadMin'>[] {
  const s = (
    sub: string,
    dispositivo: string,
    tipoDispositivo: Sesion['tipoDispositivo'],
    ip: string,
    haceMin: number,
    actividadMin: number,
    amr: string[],
    clientes: string[],
    sinSenal = false,
  ) => ({
    sid: crypto.randomUUID(),
    sub,
    inicio: ahora - haceMin * MIN,
    ultimaActividad: ahora - actividadMin * MIN,
    amr,
    dispositivo,
    tipoDispositivo,
    ip,
    navegador: navegadorAjeno,
    estado: 'activa' as const,
    clientes,
    sinSenal,
  });
  return [
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015', 'Safari · iPhone', 'movil', '198.51.100.23', 50, 4, ['pwd', 'otp'], ['sgi-web']),
    s(
      '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0012',
      'Edge · Windows',
      'escritorio',
      '203.0.113.80',
      120,
      6,
      ['pwd', 'otp'],
      ['portal-proveedores'],
    ),
    s(
      '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0022',
      'App de campo · Android',
      'campo',
      '198.51.100.140',
      180,
      50,
      ['pwd', 'otp'],
      ['app-campo'],
      true,
    ),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0002', 'Firefox · Ubuntu', 'escritorio', '198.51.100.7', 20, 2, ['pwd', 'otp'], []),
    s('0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0041', 'Chrome · Android', 'movil', '203.0.113.150', 35, 9, ['pwd'], ['cgc-web']),
  ];
}
