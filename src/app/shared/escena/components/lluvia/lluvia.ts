import { ChangeDetectionStrategy, Component } from '@angular/core';
import { GOTAS } from '../../data/cielo.data';

@Component({
  selector: 'app-lluvia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lluvia', 'aria-hidden': 'true' },
  templateUrl: './lluvia.html',
})
export class Lluvia {
  protected readonly gotas = GOTAS;
}
