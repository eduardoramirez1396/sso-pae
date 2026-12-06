import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { PendientesService } from '@features/solicitudes/services/pendientes.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { ADMIN, GRUPOS_ADMIN } from '../navegacion/navegacion.data';
import { ItemNav } from '../navegacion/navegacion.model';
import { coincide, visible } from '../navegacion/navegacion.util';
import { leerMenuOculto } from './menu-oculto.util';

@Injectable()
export class MarcoStore {
  private readonly sesionesService = inject(SesionesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly pendientesService = inject(PendientesService);
  private readonly router = inject(Router);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly menu = signal(false);
  readonly menuOculto = signal(leerMenuOculto());
  readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  readonly admin = computed(() => ADMIN.filter((i) => visible(i, this.vigilanteService.contexto().permisos)));
  readonly grupos = computed(() => {
    const p = this.vigilanteService.contexto().permisos;
    return GRUPOS_ADMIN.map((g) => ({ t: g.t, items: g.items.map((i) => visible(i, p)).filter((i): i is ItemNav => !!i) })).filter(
      (g) => g.items.length,
    );
  });
  private readonly porAprobar = computed(() => {
    const yo = this.sesionesService.personaActual()?.sub ?? '';
    return this.pendientesService.porDecidir(yo, this.vigilanteService.contexto().permisos) + this.pendientesService.porRevisar(yo);
  });
  private readonly ruta = computed(() => this.url().split(/[?#]/)[0]);
  readonly portada = computed(() => (this.vigilanteService.contexto().permisos.has('consola') ? '/admin' : '/sistemas'));
  readonly rol = computed(() => {
    const c = this.vigilanteService.contexto();
    return c.rol ? c.rolNombre : this.tipo();
  });
  private readonly tipo = computed(() => {
    const p = this.sesionesService.personaActual();
    return p ? this.tiposUsuarioService.nombre(p.tipo) : '';
  });

  contar(i: ItemNav): number {
    return i.contador === 'aprobar' ? this.porAprobar() : 0;
  }

  activa(i: ItemNav): string {
    return coincide(i, this.ruta()) ? '!bg-marca-50 !text-marca-700 font-semibold' : '';
  }
}
