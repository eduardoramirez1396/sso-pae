import { Actor } from '@core/auditoria/actor.model';
import { Miga } from '@core/navegacion/miga.model';
import { TipoRef } from '@core/navegacion/ref.model';
import { Permiso } from '@features/permisos/models/permiso.model';

export interface VistaConfirmacion {
  titulo: string;
  descripcion: string;
  objeto: { titulo: string; subtitulo: string; datos: [string, string][] };
  perfil?: string;
  consecuencias: string[];
  motivo: boolean;
  sugerencias?: string[];
  confirmar: string;
  tono: 'primario' | 'peligro' | 'aviso';
  casilla?: string;
  icono: string;
  migas: Miga[];
  volver: string;
}

export interface DefAccion {
  tipoRef: TipoRef;
  permiso?: Permiso;
  vista(id: string): VistaConfirmacion | null;
  autorizado(id: string, actorSub: string): boolean;
  ejecutar(id: string, motivo: string, actor: Actor): Promise<{ mensaje: string; ir: string }>;
}
