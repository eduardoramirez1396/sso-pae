import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpcionPerfil } from '@features/permisos/models/opcion-perfil.model';
import { Icono } from '@shared/ui/icono/icono';
import { RespuestaPermiso } from '../../../models/respuesta-permiso.model';

@Component({
  selector: 'app-panel-respuesta',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './panel-respuesta.html',
  host: { class: 'contents' },
})
export class PanelRespuesta {
  readonly decision = input.required<RespuestaPermiso | null>();
  readonly alternativa = input.required<OpcionPerfil | undefined>();
  readonly clientId = input.required<string>();
}
