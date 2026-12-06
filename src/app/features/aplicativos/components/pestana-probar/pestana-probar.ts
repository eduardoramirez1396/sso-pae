import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { Evaluacion } from '@features/permisos/models/permiso.model';
import { AutorizacionService } from '@features/permisos/services/autorizacion.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { esperar } from '@shared/utils/esperar.util';
import { EstructurasService } from '../../services/estructuras.service';

@Component({
  selector: 'app-pestana-probar',
  imports: [Icono, FormsModule, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pestana-probar.html',
})
export class PestanaProbar {
  private readonly estructurasService = inject(EstructurasService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly autorizacionService = inject(AutorizacionService);
  private readonly vigilanteService = inject(VigilanteService);

  readonly app = input.required<string>();

  protected readonly persona = signal('');
  protected readonly ruta = signal('');
  protected readonly intento = signal(false);
  protected readonly evaluando = signal(false);
  protected readonly resultado = signal<Evaluacion | null>(null);
  protected readonly mods = computed(() => this.estructurasService.estructura(this.app()));
  private readonly subsConAcceso = computed(() => new Set(this.consultaAccesosService.personasCon(this.app()).map((a) => a.sub)));
  protected readonly personas = computed<OpcionSelector[]>(() =>
    [...this.consultaUsuariosService.identidades()]
      .sort((a, b) => Number(this.subsConAcceso().has(b.sub)) - Number(this.subsConAcceso().has(a.sub)))
      .map((i) => ({
        valor: i.sub,
        etiqueta: i.nombre,
        detalle: `${i.usuario} · ${i.unidad}`,
        grupo: this.subsConAcceso().has(i.sub) ? 'Con perfiles aquí' : 'Sin perfiles aquí',
      })),
  );
  protected readonly acciones = computed<OpcionSelector[]>(() =>
    this.mods().flatMap((m) =>
      m.opciones.flatMap((o) =>
        o.acciones.map((a) => ({
          valor: `${m.codigo}/${o.codigo}/${a.codigo}`,
          etiqueta: `${o.nombre} › ${a.nombre}`,
          detalle: `${m.codigo}/${o.codigo}/${a.codigo}`,
          grupo: m.nombre,
        })),
      ),
    ),
  );
  protected readonly texto = computed(
    () =>
      `${this.consultaUsuariosService.identidad(this.persona())?.nombre ?? ''} · ${this.estructurasService.recurso(this.app(), this.ruta()).texto}`,
  );

  protected async evaluar(): Promise<void> {
    this.intento.set(true);
    if (!this.persona() || !this.ruta()) return;
    this.evaluando.set(true);
    this.resultado.set(null);
    await esperar(600);
    this.resultado.set(this.autorizacionService.evaluar(this.persona(), this.app(), this.ruta(), this.vigilanteService.actor()!));
    this.evaluando.set(false);
  }
}
