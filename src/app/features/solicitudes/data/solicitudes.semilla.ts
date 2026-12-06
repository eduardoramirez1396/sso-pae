import { DIA, MIN } from '@core/tiempo/fechas.util';
import { SolicitudAcceso } from '../models/solicitud.model';

export function solicitudesSemilla(ahora: number): SolicitudAcceso[] {
  const u = (n: string) => `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de00${n}`;
  const H = 60 * MIN;
  return [
    {
      id: 'SOL-0001',
      sub: u('22'),
      solicitante: u('22'),
      perfil: 'p-sup',
      ambito: 'UT Apurímac',
      justificacion: 'Cubrirá la supervisión de plantas en Apurímac durante diciembre (dato ficticio).',
      estado: 'pendiente',
      creada: ahora - 2 * DIA,
    },
    {
      id: 'SOL-0002',
      sub: u('18'),
      solicitante: u('15'),
      perfil: 'p-sup',
      ambito: 'UT Amazonas',
      justificacion: 'Apoyará la supervisión de plantas en la provincia (dato ficticio).',
      estado: 'pendiente',
      creada: ahora - 5 * H,
    },
    {
      id: 'SOL-0003',
      sub: u('50'),
      solicitante: u('50'),
      perfil: 'p-prov-rep',
      ambito: 'Empresa B · RUC 20•••••7731',
      justificacion: 'Asume la representación de la empresa ante el PAE (dato ficticio).',
      estado: 'pendiente',
      creada: ahora - DIA,
    },
    {
      id: 'SOL-0004',
      sub: u('30'),
      solicitante: u('30'),
      perfil: 'p-sup',
      ambito: 'UT Cusco',
      justificacion: 'Necesita ver el estado de los almacenes de su ruta (dato ficticio).',
      estado: 'pendiente',
      creada: ahora - 3 * H,
    },
    {
      id: 'SOL-0005',
      sub: u('18'),
      solicitante: u('18'),
      perfil: 'p-gc',
      ambito: 'UT Amazonas',
      justificacion: 'Registrará los procesos de compra de la UT (dato ficticio).',
      estado: 'aprobada',
      creada: ahora - 31 * DIA,
      decidida: ahora - 30 * DIA,
      decididaPor: 'Carmen Aliaga Torres (como responsable de accesos de UT Amazonas)',
      decididaPorSub: u('15'),
      comentario: 'Conforme con su cargo.',
    },
    {
      id: 'SOL-0006',
      sub: u('22'),
      solicitante: u('22'),
      perfil: 'p-ctt',
      ambito: 'UT Cusco',
      justificacion: 'Quiere revisar los reportes de entrega (dato ficticio).',
      estado: 'rechazada',
      creada: ahora - 13 * DIA,
      decidida: ahora - 12 * DIA,
      decididaPor: 'Martín Rojas Vela',
      decididaPorSub: u('02'),
      comentario: 'El perfil no corresponde a su función de inspección en campo.',
    },
  ];
}
