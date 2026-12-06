import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { Icono } from '@shared/ui/icono/icono';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { EstructurasService } from '../../services/estructuras.service';
import { PerfilesService } from '../../services/perfiles.service';
import { cifras } from '../../utils/cifras.util';

@Component({
  selector: 'app-pestana-resumen',
  imports: [Icono, LineaTiempo, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pestana-resumen.html',
})
export class PestanaResumen {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly bitacoraService = inject(BitacoraService);

  readonly app = input.required<string>();

  protected readonly cliente = computed(() => this.consultaAplicativosService.cliente(this.app()));
  protected readonly eventos = computed(() => this.bitacoraService.eventos().filter((e) => e.aplicativo === this.app()));
  protected readonly numeros = computed(() => {
    const c = cifras(this.estructurasService.estructura(this.app()));
    return [
      { t: 'Módulos', n: c.modulos, icono: 'arbol', pestana: 'estructura' },
      { t: 'Opciones', n: c.opciones, icono: 'lista', pestana: 'estructura' },
      { t: 'Acciones', n: c.acciones, icono: 'rayo', pestana: 'estructura' },
      {
        t: 'Perfiles',
        n: this.perfilesService.catalogo().filter((p) => p.app === this.app()).length,
        icono: 'credencial',
        pestana: 'perfiles',
      },
      {
        t: 'Personas',
        n: new Set(this.consultaAccesosService.personasCon(this.app()).map((a) => a.sub)).size,
        icono: 'usuarios',
        pestana: 'personas',
      },
      { t: 'Asignaciones', n: this.consultaAccesosService.personasCon(this.app()).length, icono: 'escudo-check', pestana: 'personas' },
    ];
  });
  protected readonly fh = fechaHora;
}
