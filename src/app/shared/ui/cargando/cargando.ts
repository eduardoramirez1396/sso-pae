import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-cargando',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2', role: 'status' },
  template: `<span
      class="inline-block animate-spin rounded-full border-2 border-current border-r-transparent"
      [style.width.px]="tam()"
      [style.height.px]="tam()"></span
    ><ng-content />`,
})
export class Cargando {
  readonly tam = input(16);
}
