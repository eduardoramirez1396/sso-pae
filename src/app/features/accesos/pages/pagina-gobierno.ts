import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { PerfilCatalogo } from '@features/aplicativos/models/perfil-catalogo.model';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';

export abstract class PaginaGobierno {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  protected readonly sesionesService = inject(SesionesService);
  protected readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  protected readonly perfilesService = inject(PerfilesService);
  protected readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  protected readonly vigilanteService = inject(VigilanteService);
  protected readonly interfazService = inject(InterfazService);
  protected readonly router = inject(Router);
  protected readonly refsService = inject(RefsService);
  protected readonly accionesService = inject(AccionesService);
  protected readonly relojService = inject(RelojService);
  protected readonly origenesService = inject(OrigenesService);

  protected readonly fecha = fecha;
  protected readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly permisos = computed(() => this.vigilanteService.contexto().permisos);

  protected sistema(app: string): string {
    return this.consultaAplicativosService.nombreApp(app);
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected sistemaDe(perfil: string): string {
    const p = this.perfilesService.perfil(perfil);
    return p ? this.sistema(p.app) : '';
  }

  protected nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? '—';
  }

  protected cargoUnidad(sub: string): string {
    const i = this.consultaUsuariosService.identidad(sub);
    return i ? [i.cargo, i.unidad].filter(Boolean).join(' · ') : '';
  }

  protected tiposTexto(t: TipoUsuarioId[]): string {
    return t.length ? this.tiposUsuarioService.nombres(t) : 'Todos los tipos';
  }

  protected opcionesPerfil(filtro: (p: PerfilCatalogo) => boolean = () => true): OpcionSelector[] {
    return this.perfilesService
      .catalogo()
      .filter(filtro)
      .map((p) => ({
        valor: p.id,
        etiqueta: p.nombre,
        detalle: `Para: ${this.tiposTexto(p.tipos)}${p.privilegiado ? ' · del sistema de seguridad' : ''}`,
        grupo: this.sistema(p.app),
      }))
      .sort((a, b) => (a.grupo ?? '').localeCompare(b.grupo ?? '', 'es') || a.etiqueta.localeCompare(b.etiqueta, 'es'));
  }

  protected verPersona(sub: string): void {
    this.origenesService.verPersona(sub);
  }

  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.origenesService.conVolver(this.accionesService.url(accion, id)));
  }
}
