import { inject, Injectable } from '@angular/core';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { limpio } from '@features/reglas/utils/valor.util';
import { ultima } from '@features/reglas/utils/version.util';
import { NORMAS } from '../data/normas.data';
import { Recomendada } from '../models/norma.model';

const MAXIMO = 3;

// Recomienda primero lo que ya se usa en el mismo proceso y después las normas del tema.
@Injectable({ providedIn: 'root' })
export class SustentosService {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);

  para(tema: string, proceso: string, escrito: string, regla = ''): Recomendada[] {
    const t = limpio(tema);
    const puesto = limpio(escrito);
    const nuevas = (l: Recomendada[]) => l.filter((x) => !puesto.includes(limpio(x.cita)));
    const normas = NORMAS.map((n) => ({ n, puntos: n.temas.filter((x) => t.includes(x)).length }))
      .filter((x) => x.puntos)
      .sort((a, b) => b.puntos - a.puntos)
      .map((x) => ({ cita: x.n.cita, porque: x.n.para }));
    return nuevas([...this.delProceso(proceso, regla).slice(0, 1), ...normas]).slice(0, MAXIMO);
  }

  private delProceso(proceso: string, regla: string): Recomendada[] {
    const usos = new Map<string, number>();
    const sumar = (s: string) => s.trim() && usos.set(s.trim(), (usos.get(s.trim()) ?? 0) + 1);
    this.reglasService
      .deProceso(proceso)
      .filter((r) => r.codigo !== regla)
      .forEach((r) => sumar(ultima(r).contenido.sustento));
    const propio = this.procesosService.proceso(proceso)?.sustento.trim() ?? '';
    const l = [...usos.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([cita, n]) => ({ cita, porque: n === 1 ? 'La usa otra regla del proceso' : `La usan ${n} reglas del proceso` }));
    return propio && !usos.has(propio) ? [{ cita: propio, porque: 'Es la del proceso' }, ...l] : l;
  }
}
