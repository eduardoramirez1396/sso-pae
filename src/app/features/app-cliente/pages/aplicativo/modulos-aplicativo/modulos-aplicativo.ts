import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModuloApp } from '@features/aplicativos/models/estructura.model';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-modulos-aplicativo',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modulos-aplicativo.html',
  host: { class: 'columna' },
})
export class ModulosAplicativo {
  readonly modulos = input.required<ModuloApp[]>();
  readonly permitidas = input.required<Set<string>>();
  readonly probando = input.required<string | null>();
  readonly ultima = input.required<string | null>();
  readonly probar = output<string>();
}
