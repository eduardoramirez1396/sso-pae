import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Personaje } from '../../models/personaje.model';

@Component({
  selector: '[app-busto]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './busto.html',
})
export class Busto {
  readonly persona = input.required<Personaje>();
}
