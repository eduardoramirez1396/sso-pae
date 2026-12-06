import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionPerfil } from '../../models/opcion-perfil.model';
import { iconoDe, tonoDe } from '../../utils/aspecto-perfil.util';

@Component({
  selector: 'app-selector-perfil',
  imports: [Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selector-perfil.html',
})
export class SelectorPerfil {
  readonly opciones = input.required<OpcionPerfil[]>();
  readonly actual = input<string | undefined>();
  readonly ocupado = input<string | null>(null);
  readonly elegido = output<string>();

  protected readonly tono = tonoDe;
  protected readonly icono = iconoDe;
}
