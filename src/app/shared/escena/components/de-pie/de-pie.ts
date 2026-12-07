import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Personaje } from '../../models/personaje.model';
import { Busto } from '../busto/busto';

@Component({
  selector: '[app-de-pie]',
  imports: [Busto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './de-pie.html',
})
export class DePie {
  readonly persona = input.required<Personaje>();
  readonly falda = input(false);
  // Si no saluda, la escena dibuja el brazo derecho con lo que lleva en la mano.
  readonly saluda = input(false);
}
