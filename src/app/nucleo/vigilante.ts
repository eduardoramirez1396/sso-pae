import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { Actor, Idp, PARAMETROS } from './idp';
import { OidcCliente } from './oidc-cliente';
import { Permiso, SegApi } from './seg-api';
import { MIN, Reloj } from './reloj';
import { uuid } from './cripto';

const RUTAS_PROTEGIDAS = ['/inicio', '/admin', '/cuenta', '/credencial', '/notificaciones', '/menu'];

/**
 * Vigila la sesión de este navegador: vencimiento por inactividad o por duración máxima,
 * aviso previo, cierre hecho en otra pestaña o por un administrador, y una sola ventana a la vez.
 */
@Injectable({ providedIn: 'root' })
export class Vigilante {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly reloj = inject(Reloj);
  private readonly router = inject(Router);
  private readonly oidc = inject(OidcCliente);
  private readonly canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sgi-sso-ventanas') : null;
  private readonly idVentana = uuid();
  private iniciado = false;

  readonly otraVentana = signal(false);
  private saliendo = false;

  readonly aviso = computed(() => {
    this.reloj.ahoraSig();
    const s = this.idp.sesionActual();
    if (!s) return null;
    const r = this.idp.restante(s);
    return r.ms <= PARAMETROS.avisoSesionMin * MIN && r.ms > 0 ? r : null;
  });

  readonly restante = computed(() => {
    this.reloj.ahoraSig();
    const s = this.idp.sesionActual();
    return s ? this.idp.restante(s) : null;
  });

  readonly contexto = computed(() => this.seg.contexto(this.idp.personaActual()?.sub));

  constructor() {
    let anterior: string | null = null;
    effect(() => {
      const s = this.idp.sesionActual();
      const actual = s?.sid ?? null;
      if (anterior && !actual && !this.saliendo) {
        const url = this.router.url;
        if (RUTAS_PROTEGIDAS.some((r) => url.startsWith(r))) {
          const motivo = this.idp.motivoUltimoCierre() ?? 'Tu sesión terminó';
          void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo } });
        }
        this.otraVentana.set(false);
      }
      if (actual && actual !== anterior) this.tomar();
      anterior = actual;
    });
  }

  iniciar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    setInterval(() => this.idp.revisarVencimiento(), 1000);
    const tocar = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('[data-sin-actividad]')) return;
      if (this.otraVentana()) return;
      this.idp.tocarActividad();
    };
    document.addEventListener('pointerdown', tocar, { passive: true });
    document.addEventListener('keydown', tocar, { passive: true });
    if (this.canal) {
      this.canal.onmessage = (e: MessageEvent<{ tipo: string; id: string }>) => {
        if (e.data?.tipo === 'tomar' && e.data.id !== this.idVentana && this.aplicaVentanaUnica()) this.otraVentana.set(true);
      };
    }
    this.tomar();
  }

  /** Esta ventana pasa a ser la activa; las demás quedan bloqueadas si la política lo pide. */
  tomar(): void {
    this.otraVentana.set(false);
    this.canal?.postMessage({ tipo: 'tomar', id: this.idVentana });
  }

  /** Cierre global: idp, aviso a cada aplicativo y vuelta al ingreso con el resumen. */
  async cerrarTodo(): Promise<void> {
    this.saliendo = true;
    const r = this.idp.cerrarSesionGlobal();
    for (const c of r.clientes) this.oidc.salirLocal(c);
    this.tomar();
    const apps = r.clientes.map((c) => this.idp.cliente(c)?.nombre ?? c);
    await this.router.navigate(['/sso/ingreso'], { queryParams: { salida: apps.length ? apps.join(', ') : '-' }, replaceUrl: true });
    this.saliendo = false;
  }

  aplicaVentanaUnica(): boolean {
    const p = this.idp.personaActual();
    return !!p && this.idp.politica(p.tipo).ventanaUnica;
  }

  /** Fija el perfil con que la persona trabaja en un aplicativo, sin cerrar la sesión. */
  elegirPerfil(app: string, clave: string) {
    const p = this.idp.personaActual();
    const s = this.idp.sesionActual();
    if (!p || !s) return undefined;
    return this.seg.elegir(p.sub, app, clave, s.sid, { nombre: p.nombre, sub: p.sub });
  }

  actor(): Actor | null {
    const p = this.idp.personaActual();
    if (!p) return null;
    const c = this.seg.contexto(p.sub);
    return { nombre: p.nombre, sub: p.sub, comoOrganizador: c.rol === 'organizador' ? c.unidad : undefined };
  }
}

export const conSesion: CanActivateFn = (_r: ActivatedRouteSnapshot, estado: RouterStateSnapshot) => {
  const idp = inject(Idp);
  const router = inject(Router);
  idp.revisarVencimiento();
  if (idp.sesionActual()) return true;
  return router.createUrlTree(['/sso/ingreso'], { queryParams: { continuar: estado.url } });
};

/** Con varios perfiles en la consola, primero se elige con cuál trabajar. */
export const conPerfil: CanActivateFn = (_r: ActivatedRouteSnapshot, estado: RouterStateSnapshot) => {
  const idp = inject(Idp);
  const seg = inject(SegApi);
  const router = inject(Router);
  const p = idp.personaActual();
  if (p && seg.debeElegir(p.sub, 'consola')) return router.createUrlTree(['/perfil'], { queryParams: { continuar: estado.url } });
  return true;
};

export function conPermiso(permiso: Permiso): CanActivateFn {
  return (r, estado) => {
    const base = conSesion(r, estado);
    if (base !== true) return base;
    const idp = inject(Idp);
    const seg = inject(SegApi);
    const router = inject(Router);
    const p = idp.personaActual()!;
    if (seg.contexto(p.sub).permisos.has(permiso)) return true;
    seg.denegar({ nombre: p.nombre, sub: p.sub }, `entrar a ${estado.url.split('?')[0]}`);
    return router.createUrlTree(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
  };
}
