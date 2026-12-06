import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fecha } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Secciones } from '../../components/secciones/secciones';
import { FiltroAutomaticos } from '../../models/listado-accesos.model';
import { ReglaAcceso } from '../../models/regla-acceso.model';
import { ConsultaAccesosService } from '../../services/consulta-accesos.service';

@Component({
  selector: 'app-accesos-automaticos',
  imports: [Encabezado, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accesos-automaticos.html',
})
export class AutomaticosPagina implements OnInit {
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly tipoQ = input<string>(undefined, { alias: 'tipo' });

  protected readonly filtro = linkedSignal<FiltroAutomaticos>(() =>
    ['grupo', 'cargo', 'retirados'].includes(this.tipoQ() ?? '') ? (this.tipoQ() as FiltroAutomaticos) : 'todos',
  );
  protected readonly fecha = fecha;
  private readonly esOrg = computed(() => this.vigilanteService.contexto().rol === 'organizador');
  protected readonly veCargos = computed(() => this.vigilanteService.contexto().permisos.has('perfiles'));
  private readonly todas = computed(() => {
    const l = this.consultaAccesosService.reglas();
    const u = this.vigilanteService.contexto().unidad;
    return this.esOrg() ? l.filter((r) => !r.cargos?.length && r.unidades.length === 1 && r.unidades[0] === u) : l;
  });
  protected readonly filtros = computed(() => {
    const v = this.todas().filter((r) => r.estado === 'vigente');
    return [
      { id: 'todos' as const, t: 'Vigentes', n: v.length },
      { id: 'grupo' as const, t: 'Para un grupo', n: v.filter((r) => !r.cargos?.length).length },
      ...(this.esOrg() ? [] : [{ id: 'cargo' as const, t: 'Por cargo', n: v.filter((r) => r.cargos?.length).length }]),
      { id: 'retirados' as const, t: 'Retirados', n: this.todas().length - v.length },
    ];
  });
  protected readonly lista = computed(() => {
    const f = this.filtro();
    const l = this.todas();
    if (f === 'retirados') return l.filter((r) => r.estado !== 'vigente');
    const v = l.filter((r) => r.estado === 'vigente');
    return f === 'grupo' ? v.filter((r) => !r.cargos?.length) : f === 'cargo' ? v.filter((r) => r.cargos?.length) : v;
  });

  ngOnInit(): void {
    this.interfazService.fijar('Accesos · Automáticos', [MIGA_ADMIN, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos' }]);
  }

  protected puedeCambiar(r: ReglaAcceso): boolean {
    return this.vigilanteService.contexto().permisos.has(r.cargos?.length ? 'cargos' : 'accesos.asignar');
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected appDe(id: string): string {
    const p = this.perfilesService.perfil(id);
    return p ? this.consultaAplicativosService.nombreApp(p.app) : '';
  }

  protected tiposTexto(t: TipoUsuarioId[]): string {
    return t.length ? this.tiposUsuarioService.nombres(t) : 'Todos los tipos';
  }

  protected accesosDe(id: string): number {
    return this.consultaAccesosService.accesosDeRegla(id).length;
  }

  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.accionesService.url(accion, id));
  }
}
