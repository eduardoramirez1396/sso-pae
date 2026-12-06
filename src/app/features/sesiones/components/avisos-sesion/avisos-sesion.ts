import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { duracion } from '@core/tiempo/fechas.util';
import { Icono } from '@shared/ui/icono/icono';
import { SesionesService } from '../../services/sesiones.service';
import { VigilanteService } from '../../services/vigilante.service';

@Component({
  selector: 'app-avisos-sesion',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avisos-sesion.html',
})
export class AvisosSesion {
  protected readonly sesionesService = inject(SesionesService);
  protected readonly vigilanteService = inject(VigilanteService);

  protected readonly dur = duracion;
}
