import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { RefsService } from '@core/navegacion/refs.service';
import { volverSeguro } from '@core/navegacion/volver.util';
import { QuePermite } from '@features/aplicativos/components/que-permite/que-permite';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MOTIVOS_ACCION, MOTIVOS_GENERALES } from '../../data/motivos.data';
import { AccionesService } from '../../services/acciones.service';

@Component({
  selector: 'app-confirmar',
  imports: [Encabezado, RouterLink, FormsModule, Icono, Cargando, AreaTexto, QuePermite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmar.html',
})
export class Confirmar implements OnInit {
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly interfazService = inject(InterfazService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly permisosService = inject(PermisosService);
  private readonly router = inject(Router);

  readonly accion = input.required<string>();
  readonly ref = input.required<string>();
  readonly volver = input<string>();

  protected readonly enCuenta = this.router.url.startsWith('/cuenta');
  protected readonly motivo = signal('');
  protected readonly sugerencias = computed(() => this.vista()?.sugerencias ?? MOTIVOS_ACCION[this.accion()] ?? MOTIVOS_GENERALES);
  protected readonly casilla = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly revisado = signal(false);
  private readonly id = signal<string | null>(null);
  protected readonly vista = computed(() => {
    const id = this.id();
    const d = this.accionesService.def(this.accion());
    return id && d ? d.vista(id) : null;
  });

  ngOnInit(): void {
    const d = this.accionesService.def(this.accion());
    const actor = this.vigilanteService.actor();
    const id = d ? this.refsService.resolver(d.tipoRef, this.ref()) : null;
    if (!d || !id) {
      this.refsService.rechazar(this.ref(), actor);
      return;
    }
    if (!actor || !d.autorizado(id, actor.sub)) {
      if (actor) this.permisosService.denegar(actor, `${this.accion()} (pantalla de confirmación)`);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.id.set(id);
    this.revisado.set(true);
    const v = d.vista(id);
    const vol = volverSeguro(this.volver());
    if (v) this.interfazService.fijar(v.titulo, vol ? v.migas.map((m) => (m.url === v.volver ? { ...m, url: vol } : m)) : v.migas);
  }

  protected regreso(porDefecto: string): string {
    return volverSeguro(this.volver()) ?? porDefecto;
  }

  protected ruta(url: string): string {
    return url.split('?')[0];
  }

  protected consulta(url: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(url.split('?')[1] ?? ''));
  }

  protected async confirmar(): Promise<void> {
    const d = this.accionesService.def(this.accion());
    const id = this.id();
    const actor = this.vigilanteService.actor();
    if (!d || !id || !actor) return;
    if (!d.autorizado(id, actor.sub)) {
      this.permisosService.denegar(actor, this.accion());
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.error.set('');
    this.ocupado.set(true);
    const vol = volverSeguro(this.volver());
    await esperar(650);
    try {
      const r = await d.ejecutar(id, this.motivo().trim(), actor);
      this.interfazService.avisar(r.mensaje, 'ok');
      await this.router.navigateByUrl(vol ?? r.ir, { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo aplicar la acción.');
    } finally {
      this.ocupado.set(false);
    }
  }
}
