import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Brazo, Personaje } from '../../models/personaje.model';
import { Busto } from '../busto/busto';

@Component({
  selector: '[app-de-pie]',
  imports: [Busto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './de-pie.html',
})
export class DePie {
  readonly persona = input.required<Personaje>();
  readonly brazo = input<Brazo>('abajo');
  readonly adulto = input(false);
  readonly falda = input(false);
  readonly mochila = input('');

  protected readonly brazoIzquierdo = computed(() => this.brazo() !== 'senala' && this.brazo() !== 'festeja');
}
