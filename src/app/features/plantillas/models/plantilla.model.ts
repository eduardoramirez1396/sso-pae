import { Norma } from '@features/normas/models/norma.model';
import { Proceso } from '@features/procesos/models/proceso.model';
import { Caso } from '@features/reglas/models/caso.model';
import { Dato } from '@features/reglas/models/dato.model';
import { Regla } from '@features/reglas/models/regla.model';
import { Resultado } from '@features/resultados/models/resultado.model';

// Un proceso entero: sus datos, sus reglas y casos para recorrerlo.
export interface Plantilla {
  id: string;
  version: number;
  proceso: Proceso;
  datos: Dato[];
  reglas: Regla[];
  // Por código de regla. Los del recorrido van con el código del proceso.
  casos: Record<string, Caso[]>;
  // Las reglas de otros procesos en las que se apoya. Si no están, la plantilla espera.
  usa?: { codigo: string; proceso: string; nombre: string }[];
  normas?: Norma[];
  resultados?: Resultado[];
}
