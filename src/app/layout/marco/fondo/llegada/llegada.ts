import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DePie } from '@shared/escena/components/de-pie/de-pie';
import { NINOS, PROFESORA } from '../fondo.data';

@Component({
  selector: '[app-llegada]',
  imports: [DePie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './llegada.html',
})
export class Llegada {
  protected readonly profesora = PROFESORA;
  protected readonly ninos = NINOS;
}
