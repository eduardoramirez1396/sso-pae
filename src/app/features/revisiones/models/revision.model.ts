export type DecisionRevision = 'mantener' | 'quitar';

export type EstadoItem = DecisionRevision | 'pendiente' | 'ya_no_existe';

export interface ItemRevision {
  aid: string;
  sub: string;
  perfil: string;
  ambito: string;
  revisor: string;
  decision?: DecisionRevision;
  decidido?: number;
  decididoPor?: string;
  sinRespuesta?: boolean;
}

export type FilaRevision = ItemRevision & { estado: EstadoItem };

export interface RevisionAccesos {
  id: string;
  nombre: string;
  unidades: string[];
  apps: string[];
  limite: number;
  siNoResponde: DecisionRevision;
  creada: number;
  creadaPor: string;
  creadaPorSub: string;
  estado: 'abierta' | 'cerrada';
  cerrada?: number;
  cerradaPor?: string;
  items: ItemRevision[];
}

export type VistaRevision = 'mias' | 'hechos' | 'todos' | 'responsables';
