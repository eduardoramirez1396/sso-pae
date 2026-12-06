import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { BorradorAcceso } from '@features/accesos/models/borradores-acceso.model';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { opcionesDe } from '@features/unidades/utils/opciones-unidad.util';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { UsuarioDetalleStore } from '../usuario-detalle.store';

@Component({
  selector: 'app-accesos-usuario',
  imports: [Ayuda, FormsModule, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accesos-usuario.html',
  host: { class: 'contents' },
})
export class AccesosUsuario implements OnInit {
  private readonly responsablesService = inject(ResponsablesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);
  protected readonly ficha = inject(UsuarioDetalleStore);

  protected readonly AYUDA = AYUDA;
  protected readonly fecha = fecha;
  protected readonly perfilNuevo = signal('');
  protected readonly ambitoNuevo = signal('');
  protected readonly puedeDar = computed(
    () => this.ficha.puedeAcceso() && !['baja', 'pendiente'].includes(this.ficha.persona()?.estado ?? ''),
  );
  protected readonly resumenAccesos = computed(() => {
    const l = this.ficha.asignaciones();
    if (!l.length) return 'Todavía nada.';
    const apps = new Set(l.map((a) => this.perfilesService.perfil(a.perfil)?.app)).size;
    const pronto = l.filter((a) => a.hasta && this.venceProntoA(a.hasta)).length;
    return `${l.length} ${l.length === 1 ? 'acceso' : 'accesos'} en ${apps} ${apps === 1 ? 'aplicativo' : 'aplicativos'}${pronto ? ` · ${pronto} ${pronto === 1 ? 'vence' : 'vencen'} pronto` : ''}.`;
  });
  protected readonly otrasApps = computed(() => {
    const i = this.ficha.persona();
    if (!i || !this.puedeDar()) return [];
    const c = this.vigilanteService.contexto();
    const tiene = new Set(this.ficha.asignaciones().map((a) => this.perfilesService.perfil(a.perfil)?.app));
    const dables = this.perfilesService
      .catalogo()
      .filter(
        (p) =>
          !p.privilegiado &&
          p.app !== 'consola' &&
          p.tipos.includes(i.tipo) &&
          (c.rol !== 'organizador' || this.responsablesService.delegable(c.delegacion, p.id)),
      );
    return [...new Set(dables.map((p) => p.app))]
      .filter((a) => !tiene.has(a) && this.consultaAplicativosService.cliente(a)?.estado === 'activo')
      .map((a) => ({ id: a, nombre: this.ficha.appNombre(a), n: dables.filter((p) => p.app === a).length }));
  });
  protected readonly perfilesConsola = computed(() => this.perfilesDisponibles().filter((p) => p.privilegiado || p.app === 'consola'));
  protected readonly opcionesPerfil = computed<OpcionSelector[]>(() =>
    this.perfilesConsola().map((p) => ({ valor: p.id, etiqueta: p.nombre, detalle: p.descripcion, grupo: this.ficha.appNombre(p.app) })),
  );
  protected readonly opcionesAmbito = computed(() => opcionesDe(this.unidadesService.ambitos()));
  protected readonly perfilesDisponibles = computed(() => {
    const i = this.ficha.persona();
    if (!i) return [];
    const c = this.vigilanteService.contexto();
    const ya = new Set(this.ficha.asignaciones().map((a) => a.perfil));
    return this.perfilesService
      .catalogo()
      .filter(
        (p) =>
          p.tipos.includes(i.tipo) &&
          !this.consultaAplicativosService.deBaja(p.app) &&
          !ya.has(p.id) &&
          (c.rol === 'organizador' ? this.responsablesService.delegable(c.delegacion, p.id) : !p.privilegiado || c.rol === 'oficial'),
      );
  });

  ngOnInit(): void {
    this.ambitoNuevo.set(ambitoDe(this.ficha.persona()!.unidad));
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected esPriv(perfil: string): boolean {
    const p = this.perfilesService.perfil(perfil);
    return !!p && (p.privilegiado || p.app === 'consola');
  }

  protected venceProntoA(t: number): boolean {
    return t - this.relojService.ahora() < 15 * DIA;
  }

  protected app(perfil: string): string {
    return this.ficha.appNombre(this.perfilesService.perfil(perfil)?.app ?? '');
  }

  protected quitar(asignacionId: string): void {
    void this.router.navigateByUrl(this.ficha.conVolver(this.accionesService.url('quitar-acceso', asignacionId)));
  }

  protected darAcceso(): void {
    const i = this.ficha.persona()!;
    if (!this.perfilNuevo()) return;
    const b: BorradorAcceso = { sub: i.sub, perfil: this.perfilNuevo(), ambito: this.ambitoNuevo() || ambitoDe(i.unidad) };
    void this.router.navigateByUrl(
      this.ficha.conVolver(this.accionesService.url('dar-acceso', this.borradoresService.guardar('acceso', b))),
    );
  }
}
