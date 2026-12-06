import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Fiesta } from '@shared/escena/models/fiesta.model';
import { BANDERINES, COLORES_NAVIDAD, FOCOS } from '../../../data/comedor.data';

@Component({
  selector: '[app-guirnalda]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guirnalda.html',
})
export class Guirnalda {
  readonly luces = input(false);
  readonly fiesta = input<Fiesta | null>(null);

  protected readonly focos = FOCOS;
  protected readonly banderines = BANDERINES;
  protected readonly colores = COLORES_NAVIDAD;
}
