import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Busto } from '@shared/escena/components/busto/busto';
import { Cielo } from '@shared/escena/components/cielo/cielo';
import { DePie } from '@shared/escena/components/de-pie/de-pie';
import { Mesa } from '@shared/escena/components/mesa/mesa';
import { momentoActual } from '@shared/escena/utils/momento.util';
import { ARBOLES, CARPETAS, NINOS, PROFESOR, PROFESORA } from './fondo.data';

@Component({
  selector: 'app-fondo',
  imports: [Busto, Cielo, DePie, Mesa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fondo-consola', '[class]': 'momento()', 'aria-hidden': 'true' },
  templateUrl: './fondo.html',
})
export class Fondo {
  protected readonly momento = momentoActual();
  protected readonly arboles = ARBOLES;
  protected readonly profesor = PROFESOR;
  protected readonly profesora = PROFESORA;
  protected readonly ninos = NINOS;
  protected readonly carpetas = CARPETAS;
}
