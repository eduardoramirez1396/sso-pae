import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { describirAmr } from '@features/sesiones/utils/sesion.util';
import { Icono } from '@shared/ui/icono/icono';
import { accionesDe } from '../../../utils/acciones-usuario.util';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-sesiones-usuario',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sesiones-usuario.html',
  host: { class: 'columna' },
})
export class SesionesUsuario {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly sesiones = computed(() =>
    this.sesionesService.sesionesDe(this.ficha.sub() ?? '').filter((s) => s.estado === 'activa'),
  );
  protected readonly puedeCerrarTodas = computed(() => {
    const i = this.ficha.persona();
    return !!i && accionesDe(i, (p, x) => this.permisosService.puede(this.ficha.actor(), p, x)).some((a) => a.id === 'cerrar-sesiones');
  });

  protected amr(s: Sesion): string {
    return describirAmr(s.amr);
  }

  protected anular(sid: string): void {
    void this.router.navigateByUrl(this.ficha.conVolver(this.accionesService.url('anular-sesion', sid)));
  }
}
