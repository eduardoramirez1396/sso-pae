import { computed, inject, Injectable } from '@angular/core';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { cuentaHabiles } from '@features/reglas/utils/contexto.util';
import { ultima } from '@features/reglas/utils/version.util';

// Las reglas que cambian de respuesta si cambia un feriado.
@Injectable({ providedIn: 'root' })
export class UsoFeriadosService {
  private readonly reglasService = inject(ReglasService);

  readonly reglas = computed(() =>
    this.reglasService
      .lista()
      .filter((r) => r.activa && cuentaHabiles(ultima(r).contenido, this.reglasService.fuente, [r.codigo]))
      .map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
}
