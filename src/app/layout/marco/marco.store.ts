import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { ItemNav, MENU } from '../navegacion/navegacion.data';
import { leerMenuOculto } from './menu-oculto.util';

const ultimaRuta = (r: ActivatedRouteSnapshot): ActivatedRouteSnapshot => (r.firstChild ? ultimaRuta(r.firstChild) : r);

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
  // Al armar reglas el menú se guarda y todo el ancho queda para trabajar.
  readonly amplio = computed(() => !!this.url() && !!ultimaRuta(this.router.routerState.snapshot.root).data['amplio']);
  readonly items = computed(() => MENU.filter((i) => i.permisos.some((p) => this.sesionService.puede(p))));
  private readonly pendientes = computed(
    () =>
      (this.sesionService.puede('REG/REG/APR') ? this.reglasService.porAprobar().filter((r) => !this.reglasService.esMia(r)).length : 0) +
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
