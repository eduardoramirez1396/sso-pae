import { BorradorIdentidad } from './borradores-usuario.model';

export interface FilaImport {
  n: number;
  datos: BorradorIdentidad;
  error: string;
}
