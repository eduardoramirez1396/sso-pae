import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { COLORES_MANGA, COLORES_PARAGUAS, ESCOLARES, FLORES_MAESTRA, MAESTRA } from '../../data/mesa.data';
import { fiestaActual } from '../../utils/fiesta.util';
import { mecer } from '../../utils/mecer.util';
import { Busto } from '../busto/busto';
import { DetalleFiesta } from '../detalle-fiesta/detalle-fiesta';
import { Paneton } from '../paneton/paneton';
import { Taza } from '../taza/taza';

@Component({
  selector: '[app-mesa]',
  imports: [Busto, DetalleFiesta, Paneton, Taza],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mesa.html',
})
export class Mesa {
  private readonly el = inject<ElementRef<SVGElement>>(ElementRef).nativeElement;

  readonly paraguas = input(false);

  protected readonly telas = COLORES_PARAGUAS;
  protected readonly mangas = COLORES_MANGA;
  protected readonly escolares = ESCOLARES;
  protected readonly maestra = MAESTRA;
  protected readonly flores = FLORES_MAESTRA;
  protected readonly fiesta = fiestaActual();

  protected alegrar(i: number): void {
    this.el.querySelectorAll(`[data-n="${i}"]`).forEach((g) => mecer(g, 3, 1500));
    this.el
      .querySelector(`[data-n="${i}"] .corazon`)
      ?.animate(
        { opacity: [0, 1, 1, 0], translate: ['0 -6px', '0 -26px', '0 -44px', '0 -62px'], scale: ['.4', '1.5', '1.4', '1.2'] },
        { duration: 1900, easing: 'ease-out' },
      );
  }
}
