import { DecisionRevision } from './revision.model';

export interface BorradorRevision {
  nombre: string;
  unidades: string[];
  apps: string[];
  dias: number;
  siNoResponde: DecisionRevision;
}

export interface BorradorDecisiones {
  rv: string;
  decisiones: Record<string, DecisionRevision>;
}
