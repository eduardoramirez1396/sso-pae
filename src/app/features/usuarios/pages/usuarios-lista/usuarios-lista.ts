import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ResponsablesService } from '@features/responsables/services/responsables.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { Identidad } from '../../models/identidad.model';
import { CredencialesService } from '../../services/credenciales.service';
import { TiposUsuarioService } from '../../services/tipos-usuario.service';
import { accionesDe } from '../../utils/acciones-usuario.util';
import { estadoTexto, estadoTono } from '../../utils/estado-cuenta.util';
import { documentoTexto } from '../../utils/nombre.util';

@Component({
  selector: 'app-identidades',
  imports: [Encabezado, RouterLink, Icono, Tabla, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuarios-lista.html',
})
export class Identidades implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly permisosService = inject(PermisosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly responsablesService = inject(ResponsablesService);

  readonly filtroInicial = input<string>(undefined, { alias: 'filtro' });
  readonly tipoQ = input<string>(undefined, { alias: 'tipo' });
  readonly unidadQ = input<string>(undefined, { alias: 'unidad' });

  protected readonly ctx = this.vigilanteService.contexto;
  protected readonly filtro = signal('todas');
  protected readonly tipo = linkedSignal(() => this.tipoQ() ?? '');
  private readonly visibles = computed(() => {
    const p = this.sesionesService.personaActual();
    return p ? this.permisosService.visiblesPara(p.sub) : [];
  });
  private readonly coincide: Record<string, (i: Identidad) => boolean> = {
    todas: () => true,
    activa: (i) => i.estado === 'activa' && !i.bloqueada,
    pendiente: (i) => i.estado === 'pendiente',
    bloqueada: (i) => i.bloqueada,
    suspendida: (i) => i.estado === 'suspendida',
    baja: (i) => i.estado === 'baja',
    responsable: (i) => !!this.responsablesService.delegacionDe(i.sub),
  };
  protected readonly filtros = computed(() =>
    [
      ['todas', 'Todas'],
      ['activa', 'Activas'],
      ['pendiente', 'Por aprobar'],
      ['bloqueada', 'Bloqueadas'],
      ['suspendida', 'Suspendidas'],
      ['baja', 'De baja'],
      ...(this.ctx().permisos.has('delegaciones') ? [['responsable', 'Responsables de accesos']] : []),
    ].map(([id, t]) => ({ id, t, n: this.visibles().filter(this.coincide[id]).length })),
  );
  protected readonly unidadFiltro = linkedSignal(() => this.unidadQ() ?? '');
  protected readonly opcionesTipo = computed<OpcionSelector[]>(() =>
    this.tiposUsuarioService.tipos().map((t) => ({ valor: t.id, etiqueta: t.nombre })),
  );
  protected readonly unidadesFiltro = computed<OpcionSelector[]>(() =>
    this.unidadesService
      .unidades()
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: this.tiposUnidadService.nombreTipo(u.tipo) })),
  );
  protected readonly filas = computed(() =>
    this.visibles().filter(
      (i) =>
        this.coincide[this.filtro()](i) &&
        (!this.tipo() || i.tipo === this.tipo()) &&
        (!this.unidadFiltro() || i.unidad === this.unidadFiltro()),
    ),
  );
  protected readonly idFila = (i: Identidad) => i.sub;
  protected readonly columnas: Columna<Identidad>[] = [
    {
      id: 'nombre',
      titulo: 'Persona',
      valor: (i) => i.nombre,
      sub: (i) => [i.usuario, documentoTexto(i)].filter(Boolean).join(' · '),
      movil: true,
      orden: (i) => i.nombre,
    },
    { id: 'estado', titulo: 'Estado', valor: (i) => estadoTexto(i), tono: (i) => estadoTono(i), movil: true },
    {
      id: 'tipo',
      titulo: 'Tipo',
      valor: (i) => this.tiposUsuarioService.nombre(i.tipo),
      movil: true,
      orden: (i) => this.tiposUsuarioService.nombre(i.tipo),
    },
    {
      id: 'unidad',
      titulo: 'Unidad',
      valor: (i) => i.unidad,
      sub: (i) => [i.cargo, this.responsablesService.delegacionDe(i.sub) ? 'Responsable de accesos' : ''].filter(Boolean).join(' · '),
      orden: (i) => i.unidad,
    },
    {
      id: 'ingreso',
      titulo: 'Último ingreso',
      valor: (i) => hace(i.ultimoIngreso, this.relojService.ahora()),
      orden: (i) => i.ultimoIngreso ?? 0,
    },
    { id: 'creado', titulo: 'Creada', valor: (i) => fecha(i.creado), sub: (i) => i.creadoPor, orden: (i) => i.creado },
  ];
  protected readonly acciones = (i: Identidad): ItemMenu[] => {
    const a = this.sesionesService.personaActual()!.sub;
    return accionesDe(i, (p, x) => this.permisosService.puede(a, p, x), this.credencialesService.estadoClave(i));
  };

  ngOnInit(): void {
    this.interfazService.fijar('Usuarios', [MIGA_ADMIN, { t: 'Usuarios' }]);
    if (this.filtroInicial() && this.coincide[this.filtroInicial()!]) this.filtro.set(this.filtroInicial()!);
  }

  protected abrir(i: Identidad): void {
    void this.router.navigate(['/admin/identidades', this.refsService.de('identidad', i.sub)]);
  }

  protected alAccion(e: { id: string; fila: Identidad }): void {
    if (e.id === 'ver') this.abrir(e.fila);
    else if (e.id === 'editar') void this.router.navigate(['/admin/identidades', this.refsService.de('identidad', e.fila.sub), 'editar']);
    else if (e.id === 'dar')
      void this.router.navigate(['/admin/accesos/dar'], {
        queryParams: { modo: 'una', persona: this.refsService.de('identidad', e.fila.sub) },
      });
    else void this.router.navigateByUrl(this.accionesService.url(e.id, e.fila.sub));
  }
}
