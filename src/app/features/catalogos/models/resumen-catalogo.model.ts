import { TipoCatalogo } from './catalogo.model';

export type CatalogoId = TipoCatalogo | 'usuario' | 'documento';

export interface ResumenCatalogo {
  id: CatalogoId;
  nombre: string;
  icono: string;
  valores: string[];
}
