import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { ItemNav, MENU } from '../navegacion/navegacion.data';
import { leerMenuOculto } from './menu-oculto.util';

@Injectable()
export class MarcoStore {
  private readonly sesionService = inject(SesionService);
  private readonly reglasService = inject(ReglasService);
  private readonly router = inject(Router);

  readonly menu = signal(false);
  readonly menuOculto = signal(leerMenuOculto());
  readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  readonly items = computed(() => MENU.filter((i) => i.permisos.some((p) => this.sesionService.puede(p))));
  private readonly pendientes = computed(
    () =>
      (this.sesionService.puede('REG/REG/APR') ? this.reglasService.porAprobar().length : 0) +
      (this.sesionService.puede('REG/REG/PUB') ? this.reglasService.porPublicar().length : 0),
  );

  contar(i: ItemNav): number {
    return i.contador === 'aprobar' ? this.pendientes() : 0;
  }

  esActiva(i: ItemNav): boolean {
    const ruta = this.url().split(/[?#]/)[0];
    return [i.url, ...(i.tambien ?? [])].some((u) => ruta === u || ruta.startsWith(u + '/'));
  }
}
