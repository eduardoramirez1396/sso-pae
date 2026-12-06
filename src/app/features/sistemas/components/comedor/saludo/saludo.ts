import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { COLORES_MANGA, ESCOLARES } from '@shared/escena/data/mesa.data';

@Component({
  selector: '[app-saludo]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (n of escolares; track n.x; let i = $index, ultimo = $last) {
      <svg:g [attr.transform]="'translate(' + n.x + ' 222)'">
        <g class="brazo-saludo" [style.--i]="i" (animationend)="ultimo && termino.emit()">
          <path d="M-35 -22 Q-53 -32 -55 -60" class="manga" [attr.stroke]="mangas[i]" />
          <circle cx="-56" cy="-69" r="8" [attr.fill]="n.piel" />
        </g>
      </svg:g>
    }
  `,
})
export class Saludo {
  readonly termino = output<void>();

  protected readonly escolares = ESCOLARES;
  protected readonly mangas = COLORES_MANGA;
}
