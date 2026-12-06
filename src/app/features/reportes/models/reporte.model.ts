import { Tono } from '@shared/models/tono.model';

export interface FilaReporte {
  id: string;
  v: Record<string, string>;
  sub?: Record<string, string>;
  tono?: Record<string, Tono>;
  ord?: Record<string, number | string>;
}

interface DefColumna {
  id: string;
  t: string;
  movil?: boolean;
}

export interface DefReporte {
  id: string;
  t: string;
  icono: string;
  desc: string;
  periodo: boolean;
  cols: DefColumna[];
  orden: string;
}

export interface Reporte extends DefReporte {
  filas: FilaReporte[];
}
