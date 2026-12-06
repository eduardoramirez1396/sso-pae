import { EstadoRecurso } from '../../models/estructura.model';

export type Nivel = 'app' | 'modulo' | 'opcion' | 'accion';

export interface Nodo {
  nivel: Nivel;
  ruta: string;
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  hijos: number;
  profundidad: number;
  apagado: boolean;
}
