import { ChangeDetectionStrategy, Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map, NEVER } from 'rxjs';
import { Cielo } from '@shared/escena/components/cielo/cielo';
import { Mesa } from '@shared/escena/components/mesa/mesa';
import { momentoActual } from '@shared/escena/utils/momento.util';
import { Clase } from './clase/clase';
import { ARBOLES } from './fondo.data';
import { Llegada } from './llegada/llegada';

const ESCENAS = 3;
const MS_POR_ESCENA = 25_000;

@Component({
  selector: 'app-fondo',
  imports: [Cielo, Clase, Llegada, Mesa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fondo-consola', '[class]': 'momento()', 'aria-hidden': 'true' },
  templateUrl: './fondo.html',
})
export class Fondo {
  private readonly sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly momento = momentoActual();
  protected readonly turno = toSignal(this.sinMovimiento ? NEVER : interval(MS_POR_ESCENA).pipe(map((n) => (n + 1) % ESCENAS)), {
    initialValue: 0,
  });
  protected readonly arboles = ARBOLES;
}
