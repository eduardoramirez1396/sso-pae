import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Personaje } from '../../models/personaje.model';
import { oscurecer } from '../../utils/oscurecer.util';

@Component({
  selector: '[app-busto]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './busto.html',
})
export class Busto {
  readonly persona = input.required<Personaje>();

  protected readonly cuello = computed(() => oscurecer(this.persona().piel, 0.9));
}
