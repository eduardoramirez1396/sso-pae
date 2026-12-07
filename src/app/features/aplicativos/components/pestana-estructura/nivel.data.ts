import { Nivel } from './nodo.model';

export const NOMBRE_NIVEL: Record<Nivel, string> = { app: 'Aplicativo', modulo: 'Módulo', opcion: 'Opción', accion: 'Acción' };

export const CORTO_NIVEL: Record<Nivel, string> = { app: 'APP', modulo: 'MÓD', opcion: 'OPC', accion: 'ACC' };

export const HIJO_NIVEL: Record<Nivel, string> = { app: 'módulo', modulo: 'opción', opcion: 'subopción', accion: '' };

export const TONO_NIVEL: Record<Nivel, string> = {
  app: 'bg-slate-100 text-slate-700',
  modulo: 'bg-marca-50 text-marca-700',
  opcion: 'bg-acento-50 text-acento-700',
  accion: 'bg-amber-50 text-amber-800',
};
