import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-marco-auth',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco-auth.html',
})
export class MarcoAuth {
  readonly ancho = input(false);
}
