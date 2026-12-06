import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { Permiso } from '@features/permisos/models/permiso.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { EntradaFicha } from '../../models/entrada-ficha.model';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';

@Injectable()
export class UsuarioDetalleStore {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accionesService = inject(AccionesService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);
  private readonly origenesService = inject(OrigenesService);

  private readonly entrada = signal<EntradaFicha | null>(null);
  readonly ref = computed(() => this.entrada()?.ref() ?? '');
  readonly origen = computed(() => {
    const e = this.entrada();
    const app = e?.app();
    return this.origenesService.de(e?.origen() ?? (app ? `/admin/aplicativos/${app}?pestana=personas` : null));
  });
  readonly sub = signal<string | null>(null);
  readonly persona = computed(() => (this.sub() ? this.consultaUsuariosService.identidad(this.sub()!) : undefined));
  readonly actor = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  readonly asignaciones = computed(() => this.consultaAccesosService.asignacionesDe(this.sub() ?? ''));
  readonly delegacion = computed(() => this.responsablesService.delegacionDe(this.sub() ?? ''));
  readonly eventos = computed(() => this.bitacoraService.deSujeto(this.sub() ?? ''));
  readonly puedeAcceso = computed(() => !!this.persona() && this.permisosService.puede(this.actor(), 'accesos.asignar', this.persona()!));

  conectar(entrada: EntradaFicha): void {
    this.entrada.set(entrada);
  }

  aqui(): string {
    return this.origenesService.aqui();
  }

  consulta(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }

  conOrigen(q: Record<string, string> = {}): Record<string, string> {
    return this.origen() ? { ...q, origen: this.aqui() } : q;
  }

  conVolver(url: string): string {
    return this.origen() ? this.origenesService.conVolver(url) : url;
  }

  puede(p: Permiso): boolean {
    return this.permisosService.puede(this.actor(), p);
  }

  rel(t?: number): string {
    return hace(t, this.relojService.ahoraSig());
  }

  appNombre(app: string): string {
    return this.consultaAplicativosService.nombreApp(app);
  }

  ir(accion: string): void {
    void this.router.navigateByUrl(this.conVolver(this.accionesService.url(accion, this.sub()!)));
  }
}
