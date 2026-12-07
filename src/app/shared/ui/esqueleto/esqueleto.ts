import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { GiroPae } from '../giro-pae/giro-pae';

@Component({
  selector: 'app-esqueleto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GiroPae],
  host: { class: 'relative block', role: 'status', 'aria-label': 'Cargando' },
  templateUrl: './esqueleto.html',
})
export class Esqueleto {
  readonly tipo = input<'tabla' | 'tarjetas' | 'cifras'>('tabla');
  readonly cantidad = input(6);
  readonly columnas = input('md:grid-cols-2');

  protected filas(): number[] {
    return Array.from({ length: this.cantidad() }, (_, i) => i);
  }
}
