import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DePie } from '@shared/escena/components/de-pie/de-pie';
import { EQUIPO } from '../fondo.data';
import { ENGRANAJES } from './engranajes.data';

@Component({
  selector: '[app-taller]',
  imports: [DePie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './taller.html',
})
export class Taller {
  protected readonly e = EQUIPO;
  protected readonly engranajes = ENGRANAJES;
}
