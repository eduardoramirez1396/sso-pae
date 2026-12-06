import { PasoDecision } from '@features/permisos/models/permiso.model';

export interface RespuestaPermiso {
  ruta: string;
  permitido: boolean;
  status: number;
  pasos: PasoDecision[];
}
