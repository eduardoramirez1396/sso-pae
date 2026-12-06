import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Busto } from '@shared/escena/components/busto/busto';
import { DePie } from '@shared/escena/components/de-pie/de-pie';
import { CARPETAS, NINOS, PROFESOR } from '../fondo.data';

@Component({
  selector: '[app-clase]',
  imports: [Busto, DePie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clase.html',
})
export class Clase {
  protected readonly profesor = PROFESOR;
  protected readonly ninos = NINOS;
  protected readonly carpetas = CARPETAS;
}
