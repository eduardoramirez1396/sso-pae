import { AccionApp, ModuloApp, OpcionApp } from '@features/aplicativos/models/estructura.model';
import { Delegacion } from '@features/responsables/models/delegacion.model';

export type Permiso =
  | 'consola'
  | 'identidades.ver'
  | 'identidades.crear'
  | 'identidades.aprobar'
  | 'identidades.importar'
  | 'identidades.suspender'
  | 'identidades.reactivar'
  | 'identidades.baja'
  | 'identidades.desbloquear'
  | 'identidades.editar'
  | 'identidades.clave'
  | 'catalogos'
  | 'identidades.sesiones'
  | 'accesos.asignar'
  | 'delegaciones'
  | 'politicas.ver'
  | 'politicas.publicar'
  | 'aplicativos'
  | 'cuentas'
  | 'sesiones'
  | 'claves.ver'
  | 'bitacora'
  | 'solicitudes'
  | 'reportes'
  | 'unidades'
  | 'revisiones'
  | 'revisiones.revisar'
  | 'perfiles'
  | 'cargos'
  | 'reemplazos'
  | 'notificaciones';

export type Rol = 'oficial' | 'admin' | 'organizador';

export interface ContextoConsola {
  rol: Rol | null;
  rolNombre: string;
  unidad?: string;
  /** Ámbito del responsable de accesos: todas las unidades que atiende. */
  unidades?: string[];
  delegacion?: Delegacion;
  permisos: Set<Permiso>;
}

export interface PasoDecision {
  n: number;
  texto: string;
  ok: boolean;
}

export interface Recurso {
  modulo?: ModuloApp;
  opcion?: OpcionApp;
  accion?: AccionApp;
  activo: boolean;
  texto: string;
}

export interface Evaluacion {
  permitido: boolean;
  pasos: PasoDecision[];
  otorgan: string[];
}

export type RespuestaApi<T> = { status: 200; cuerpo: T } | { status: 401 | 403; cuerpo: { error: string; error_description: string } };

export interface MiContexto {
  sub: string;
  tipo_usuario: string;
  aplicativos: {
    client_id: string;
    perfil_activo: string | null;
    perfiles: { asignacion: string; codigo: string; nombre: string; ambito: string; permisos: string[] }[];
  }[];
  consola: { rol: string | null; unidad?: string };
  generado: string;
}
