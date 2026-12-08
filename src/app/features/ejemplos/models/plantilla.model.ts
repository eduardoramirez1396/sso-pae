import { Proceso } from '@features/procesos/models/proceso.model';
import { Caso } from '@features/reglas/models/caso.model';
import { Dato } from '@features/reglas/models/dato.model';
import { Regla } from '@features/reglas/models/regla.model';

// Un proceso entero en un archivo: sus datos, sus reglas y casos para recorrerlo.
export interface Plantilla {
  id: string;
  version: number;
  proceso: Proceso;
  datos: Dato[];
  reglas: Regla[];
  // Por código de regla. Los del recorrido van con el código del proceso.
  casos: Record<string, Caso[]>;
}
