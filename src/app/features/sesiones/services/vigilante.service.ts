import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Actor } from '@core/auditoria/actor.model';
import { PARAMETROS, RUTA_SISTEMAS } from '@core/config/sistema.config';
import { uuid } from '@core/cripto/aleatorio.util';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { OidcClienteService } from '@features/app-cliente/services/oidc-cliente.service';
import { enPuente } from '@features/autenticacion/utils/puente.util';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from './sesiones.service';

const RUTAS_PROTEGIDAS = [RUTA_SISTEMAS, '/perfil', '/admin', '/cuenta', '/solicitudes'];

@Injectable({ providedIn: 'root' })
export class VigilanteService {
  private readonly sesionesService = inject(SesionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);
  private readonly oidcClienteService = inject(OidcClienteService);

  private readonly canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sgi-sso-ventanas') : null;
  private readonly idVentana = uuid();
  private iniciado = false;
  readonly otraVentana = signal(false);
  private saliendo = false;
  readonly aviso = computed(() => {
    this.relojService.ahoraSig();
    const s = this.sesionesService.sesionActual();
    if (!s) return null;
    const r = this.sesionesService.restante(s);
    return r.ms <= PARAMETROS.avisoSesionMin * MIN && r.ms > 0 ? r : null;
  });
  readonly restante = computed(() => {
    this.relojService.ahoraSig();
    const s = this.sesionesService.sesionActual();
    return s ? this.sesionesService.restante(s) : null;
  });
  // Mientras no elija con qué perfil entra a la consola, no puede hacer nada en ella.
  readonly contexto = computed(() => {
    const p = this.sesionesService.personaActual();
    return this.permisosService.contexto(p && !this.permisosService.debeElegir(p.sub, 'consola') ? p.sub : undefined);
  });

  constructor() {
    let anterior: string | null = null;
    effect(() => {
      const s = this.sesionesService.sesionActual();
      const actual = s?.sid ?? null;
      if (anterior && !actual && !this.saliendo) {
        const url = this.router.url;
        if (RUTAS_PROTEGIDAS.some((r) => url.startsWith(r))) {
          const motivo = this.sesionesService.motivoUltimoCierre() ?? 'Tu sesión terminó';
          void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo } });
        }
        this.otraVentana.set(false);
      }
      if (actual && actual !== anterior) this.tomar();
      anterior = actual;
    });
  }

  iniciar(): void {
    if (this.iniciado || enPuente()) return;
    this.iniciado = true;
    setInterval(() => this.sesionesService.revisarVencimiento(), 1000);
    const tocar = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('[data-sin-actividad]')) return;
      if (this.otraVentana()) return;
      this.sesionesService.tocarActividad();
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

  tomar(): void {
    // El puente vive dentro de otro sistema: no es una ventana de la persona.
    if (enPuente()) return;
    this.otraVentana.set(false);
    this.canal?.postMessage({ tipo: 'tomar', id: this.idVentana });
  }

  async cerrarTodo(): Promise<void> {
    this.saliendo = true;
    const r = this.sesionesService.cerrarSesionGlobal();
    for (const c of r.clientes) this.oidcClienteService.salirLocal(c);
    this.tomar();
    const apps = r.clientes.map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c);
    await this.router.navigate(['/sso/ingreso'], { queryParams: { salida: apps.length ? apps.join(', ') : '-' }, replaceUrl: true });
    this.saliendo = false;
  }

  aplicaVentanaUnica(): boolean {
    const p = this.sesionesService.personaActual();
    return !!p && this.politicasService.politica(p.tipo).ventanaUnica;
  }

  elegirPerfil(app: string, clave: string) {
    const p = this.sesionesService.personaActual();
    const s = this.sesionesService.sesionActual();
    if (!p || !s) return undefined;
    return this.permisosService.elegir(p.sub, app, clave, s.sid, { nombre: p.nombre, sub: p.sub });
  }

  actor(): Actor | null {
    const p = this.sesionesService.personaActual();
    if (!p) return null;
    const c = this.permisosService.contexto(p.sub);
    return { nombre: p.nombre, sub: p.sub, comoOrganizador: c.rol === 'organizador' ? c.unidad : undefined };
  }
}
