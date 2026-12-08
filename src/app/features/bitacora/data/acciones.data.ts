import { AccionEvento } from '@core/auditoria/evento.model';
import { Tono } from '@shared/models/tono.model';

export const ACCIONES: Record<AccionEvento, { t: string; tono: Tono }> = {
  crear: { t: 'Creó', tono: 'marca' },
  cambiar: { t: 'Cambió', tono: 'neutra' },
  adjuntar: { t: 'Subió', tono: 'info' },
  pedir: { t: 'Pidió aprobar', tono: 'aviso' },
  devolver: { t: 'Devolvió', tono: 'aviso' },
  aprobar: { t: 'Aprobó', tono: 'info' },
  publicar: { t: 'Publicó', tono: 'ok' },
  descartar: { t: 'Descartó', tono: 'neutra' },
  activar: { t: 'Activó', tono: 'ok' },
  desactivar: { t: 'Desactivó', tono: 'peligro' },
  exportar: { t: 'Exportó', tono: 'neutra' },
};
