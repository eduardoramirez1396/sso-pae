import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, UrlTree } from '@angular/router';
import { fechaHora } from '@core/tiempo/fechas.util';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Icono } from '@shared/ui/icono/icono';
import { MarcoSistemas } from '../../components/marco-sistemas/marco-sistemas';
import { Sistema } from '../../models/sistema.model';
import { MisSistemasService } from '../../services/mis-sistemas.service';

@Component({
  selector: 'app-sistemas',
  imports: [Icono, MarcoSistemas, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tus-sistemas.html',
})
export class TusSistemas {
  protected readonly sesionesService = inject(SesionesService);
  protected readonly misSistemasService = inject(MisSistemasService);
  private readonly router = inject(Router);

  protected readonly columnas = computed(() => {
    const n = this.misSistemasService.lista().length;
    return n <= 4 ? Math.max(1, n) : n <= 6 || n === 9 ? 3 : 4;
  });
  // Para que la persona note si alguien más usó su cuenta.
  protected readonly anterior = computed(() => {
    const s = this.sesionesService
      .sesionesDe(this.sesionesService.personaActual()?.sub ?? '')
      .find((x) => x.sid !== this.sesionesService.sid());
    return s ? `Tu ingreso anterior: ${fechaHora(s.inicio)} · ${s.dispositivo} · ${s.ip}` : '';
  });

  protected enlace(s: Sistema): UrlTree {
    return s.opciones.length > 1
      ? this.router.createUrlTree(['/perfil'], { queryParams: { sistema: s.id } })
      : this.router.parseUrl(s.entrada);
  }
}
