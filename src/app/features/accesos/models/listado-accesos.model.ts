import { Asignacion } from './asignacion.model';

export type FilaAcceso = Asignacion & { vigencia: 'vigente' | 'por_vencer' | 'vencido' };

export type VistaAccesos = 'todos' | 'por_vencer' | 'vencidos';

export type FiltroAutomaticos = 'todos' | 'grupo' | 'cargo' | 'retirados';
