import { CanalAviso, EventoAviso } from '../models/aviso.model';

export const EVENTOS_AVISO: { id: EventoAviso; nombre: string; quien: string; descripcion: string; fabrica: CanalAviso }[] = [
  {
    id: 'solicitud_nueva',
    nombre: 'Llega una solicitud de acceso',
    quien: 'Quienes pueden aprobarla',
    descripcion: 'Aparece en su bandeja de aprobaciones.',
    fabrica: { sistema: true, correo: true },
  },
  {
    id: 'solicitud_resultado',
    nombre: 'Se decide una solicitud',
    quien: 'Quien la pidió y la persona beneficiada',
    descripcion: 'Aprobada o rechazada, con el comentario de quien decidió.',
    fabrica: { sistema: true, correo: true },
  },
  {
    id: 'alta_pendiente',
    nombre: 'Un responsable de accesos pide un alta',
    quien: 'Oficial y administradores',
    descripcion: 'La cuenta queda por aprobar.',
    fabrica: { sistema: true, correo: false },
  },
  {
    id: 'revision',
    nombre: 'Revisión periódica abierta o por vencer',
    quien: 'Cada responsable de revisar',
    descripcion: 'Al abrirla y con cada recordatorio.',
    fabrica: { sistema: true, correo: true },
  },
  {
    id: 'reemplazo',
    nombre: 'Reemplazo por vacaciones o licencia',
    quien: 'El titular y quien lo reemplaza',
    descripcion: 'Qué accesos se prestaron y hasta cuándo.',
    fabrica: { sistema: true, correo: true },
  },
];
