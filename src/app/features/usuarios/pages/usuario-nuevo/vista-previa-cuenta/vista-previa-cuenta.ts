import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Politica } from '@features/politicas/models/politica.model';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { AccesoAutomatico } from '../../../models/acceso-automatico.model';

@Component({
  selector: 'app-vista-previa-cuenta',
  imports: [Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vista-previa-cuenta.html',
  host: { class: 'contents' },
})
export class VistaPreviaCuenta {
  readonly nombre = input.required<string>();
  readonly foto = input.required<string>();
  readonly cargo = input.required<string>();
  readonly unidad = input.required<string>();
  readonly documento = input.required<string>();
  readonly usuario = input.required<string>();
  readonly correo = input.required<string>();
  readonly correoPersonal = input.required<string>();
  readonly externo = input.required<boolean>();
  readonly tipo = input.required<string>();
  readonly modalidad = input.required<string>();
  readonly automaticos = input.required<AccesoAutomatico[]>();
  readonly puedeAsignar = input.required<boolean>();
  readonly porAprobar = input.required<boolean>();
  readonly politica = input.required<Politica>();
}
