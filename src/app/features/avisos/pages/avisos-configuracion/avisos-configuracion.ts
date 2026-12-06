import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { PaginaGobierno } from '@features/accesos/pages/pagina-gobierno';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { EVENTOS_AVISO } from '../../data/eventos-aviso.data';
import { CanalAviso, EventoAviso } from '../../models/aviso.model';
import { AvisosService } from '../../services/avisos.service';

@Component({
  selector: 'app-avisos',
  imports: [Encabezado, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avisos-configuracion.html',
})
export class AvisosPagina extends PaginaGobierno implements OnInit {
  private readonly avisosService = inject(AvisosService);

  protected readonly EVENTOS = EVENTOS_AVISO;
  protected readonly cfg = signal<Record<EventoAviso, CanalAviso>>(this.actual());
  protected readonly puedeEditar = computed(() => this.permisos().has('notificaciones'));
  protected readonly cambios = computed(
    () =>
      EVENTOS_AVISO.filter(
        (e) =>
          this.cfg()[e.id].sistema !== this.avisosService.canal(e.id).sistema ||
          this.cfg()[e.id].correo !== this.avisosService.canal(e.id).correo,
      ).length,
  );

  ngOnInit(): void {
    this.interfazService.fijar('Notificaciones', [MIGA_ADMIN, { t: 'Notificaciones' }]);
  }

  private actual(): Record<EventoAviso, CanalAviso> {
    return Object.fromEntries(EVENTOS_AVISO.map((e) => [e.id, { ...this.avisosService.canal(e.id) }])) as Record<EventoAviso, CanalAviso>;
  }

  protected cambiar(ev: EventoAviso, canal: keyof CanalAviso, v: boolean): void {
    this.cfg.update((c) => ({ ...c, [ev]: { ...c[ev], [canal]: v } }));
  }

  protected deshacer(): void {
    this.cfg.set(this.actual());
  }

  protected guardar(): void {
    const actor = this.vigilanteService.actor();
    if (!actor) return;
    try {
      const n = this.avisosService.guardarAvisos(this.cfg(), actor);
      this.interfazService.avisar(n ? 'Notificaciones guardadas.' : 'No había cambios.', 'ok');
      this.cfg.set(this.actual());
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
