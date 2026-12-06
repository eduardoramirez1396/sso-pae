import { Asignacion } from '@features/accesos/models/asignacion.model';
import { ReglaAcceso } from '@features/accesos/models/regla-acceso.model';
import { ModuloApp } from '@features/aplicativos/models/estructura.model';
import { PerfilCatalogo } from '@features/aplicativos/models/perfil-catalogo.model';
import { CanalAviso, EventoAviso } from '@features/avisos/models/aviso.model';
import { Delegacion } from '@features/responsables/models/delegacion.model';
import { RevisionAccesos } from '@features/revisiones/models/revision.model';
import { SolicitudAcceso } from '@features/solicitudes/models/solicitud.model';
import { TipoUnidadDef } from '@features/unidades/models/tipo-unidad.model';
import { Unidad } from '@features/unidades/models/unidad.model';

export interface EstadoSeg {
  asignaciones: Asignacion[];
  delegaciones: Delegacion[];
  perfilesExtra?: PerfilCatalogo[];
  perfilesEditados?: Record<string, Partial<PerfilCatalogo>>;
  estructuras?: Record<string, ModuloApp[]>;
  elecciones?: Record<string, { sid: string; clave: string }>;
  solicitudes?: SolicitudAcceso[];
  unidades?: Unidad[];
  tiposUnidad?: TipoUnidadDef[];
  reglas?: ReglaAcceso[];
  revisiones?: RevisionAccesos[];
  avisos?: Partial<Record<EventoAviso, CanalAviso>>;
  versionDatos?: number;
}
