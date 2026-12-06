import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-campana',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative shrink-0',
    '(document:pointerdown)': 'fuera($event)',
    '(document:keydown.escape)': 'abierta.set(false)',
  },
  templateUrl: './campana.html',
})
export class Campana {
  private readonly sesionesService = inject(SesionesService);
  private readonly notificacionesService = inject(NotificacionesService);
  private readonly relojService = inject(RelojService);

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly abierta = signal(false);
  protected readonly mias = computed(() => {
    const p = this.sesionesService.personaActual();
    return p ? this.notificacionesService.de(p.sub) : [];
  });
  protected readonly sinLeer = computed(() => this.mias().filter((n) => !n.leida).length);

  protected fuera(e: Event): void {
    if (!this.elemento.nativeElement.contains(e.target as Node)) this.abierta.set(false);
  }

  protected leerTodo(): void {
    const p = this.sesionesService.personaActual();
    if (p) this.notificacionesService.marcarLeidas(p.sub);
  }

  protected rel(t: number): string {
    return hace(t, this.relojService.ahoraSig());
  }
}
