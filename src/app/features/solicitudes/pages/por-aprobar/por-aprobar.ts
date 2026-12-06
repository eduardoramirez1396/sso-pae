import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Secciones } from '@features/accesos/components/secciones/secciones';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { EstructurasService } from '@features/aplicativos/services/estructuras.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { TodoListo } from '@shared/escena/components/todo-listo/todo-listo';
import { Tono } from '@shared/models/tono.model';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { ESTADO_SOLICITUD } from '../../data/estado-solicitud.data';
import { PestanaAprobar } from '../../models/pestana-aprobar.model';
import { SolicitudAcceso } from '../../models/solicitud.model';
import { SolicitudesService } from '../../services/solicitudes.service';

@Component({
  selector: 'app-solicitudes',
  imports: [Encabezado, Tabla, Icono, Secciones, Selector, TodoListo, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './por-aprobar.html',
})
export class SolicitudesPagina implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly origenesService = inject(OrigenesService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly vista = input<string>();

  protected readonly pestana = linkedSignal<PestanaAprobar>(
    () => (this.vista() === 'altas' || this.vista() === 'historial' ? this.vista() : 'accesos') as PestanaAprobar,
  );
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly esOrg = computed(() => this.vigilanteService.contexto().rol === 'organizador');
  private readonly visibles = computed(() => this.solicitudesService.solicitudesVisibles(this.yo()));
  protected readonly pendientes = computed(() => this.visibles().filter((s) => s.estado === 'pendiente'));
  protected readonly historial = computed(() => this.visibles().filter((s) => s.estado !== 'pendiente'));
  protected readonly altas = computed(() => this.permisosService.visiblesPara(this.yo()).filter((i) => i.estado === 'pendiente'));
  protected readonly nadaPorAprobar = computed(() => !this.pendientes().length && !this.altas().length);
  protected readonly appSel = signal('');
  protected readonly unidadSel = signal('');
  protected readonly opcionesApp = computed<OpcionSelector[]>(() =>
    [...new Set(this.visibles().map((s) => this.perfilesService.perfil(s.perfil)?.app ?? ''))]
      .filter(Boolean)
      .map((a) => ({ valor: a, etiqueta: this.consultaAplicativosService.nombreApp(a) }))
      .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta)),
  );
  protected readonly opcionesUnidad = computed<OpcionSelector[]>(() =>
    [...new Set(this.visibles().map((s) => s.ambito))].sort().map((u) => ({ valor: u, etiqueta: u })),
  );
  protected readonly pestanas = computed(() => [
    { id: 'accesos' as PestanaAprobar, t: 'Accesos pedidos', icono: 'llave', n: this.pendientes().length },
    { id: 'altas' as PestanaAprobar, t: 'Altas por aprobar', icono: 'usuario-check', n: this.altas().length },
    { id: 'historial' as PestanaAprobar, t: 'Historial', icono: 'historial', n: this.historial().length },
  ]);
  protected readonly idSol = (s: SolicitudAcceso) => s.id;
  protected readonly idIdentidad = (i: Identidad) => i.sub;
  protected readonly colAccesos: Columna<SolicitudAcceso>[] = [
    {
      id: 'persona',
      titulo: 'Quién',
      valor: (s) => this.nombre(s.sub),
      sub: (s) => {
        const i = this.consultaUsuariosService.identidad(s.sub);
        return i ? `${i.cargo || this.tiposUsuarioService.nombre(i.tipo)} · ${i.unidad}` : '';
      },
      movil: true,
      orden: (s) => this.nombre(s.sub),
    },
    { id: 'sistema', titulo: 'Sistema', valor: (s) => this.appDe(s.perfil), sub: (s) => this.modulos(s.perfil), movil: true },
    { id: 'perfil', titulo: 'Perfil', valor: (s) => this.perfilNombre(s.perfil), sub: (s) => `en ${s.ambito}`, movil: true },
    {
      id: 'fecha',
      titulo: 'Pedida',
      valor: (s) => hace(s.creada, this.relojService.ahora()),
      sub: (s) => (s.solicitante === s.sub ? '' : `por ${this.nombre(s.solicitante)}`),
      orden: (s) => s.creada,
    },
    { id: 'decision', titulo: 'Tu decisión', valor: (s) => this.decision(s).t, tono: (s) => this.decision(s).tono, movil: true },
  ];
  protected readonly accAccesos = (s: SolicitudAcceso): ItemMenu[] => {
    const ayuda = this.solicitudesService.motivoSinDecidir(this.yo(), s) || undefined;
    const problema = ayuda ?? (this.solicitudesService.problemaAprobar(s) || undefined);
    return [
      { id: 'ver', etiqueta: 'Ver detalle', icono: 'ojo' },
      { id: 'aprobar-solicitud', etiqueta: 'Aprobar', icono: 'check', deshabilitado: !!problema, ayuda: problema },
      { id: 'rechazar-solicitud', etiqueta: 'Rechazar', icono: 'prohibido', tono: 'peligro', deshabilitado: !!ayuda, ayuda },
    ];
  };
  protected readonly colAltas: Columna<Identidad>[] = [
    { id: 'persona', titulo: 'Persona', valor: (i) => i.nombre, sub: (i) => i.correo, movil: true, orden: (i) => i.nombre },
    { id: 'tipo', titulo: 'Tipo', valor: (i) => this.tiposUsuarioService.nombre(i.tipo), sub: (i) => i.cargo },
    { id: 'unidad', titulo: 'Unidad', valor: (i) => i.unidad, movil: true },
    {
      id: 'fecha',
      titulo: 'Pedida',
      valor: (i) => hace(i.creado, this.relojService.ahora()),
      sub: (i) => `por ${i.creadoPor}`,
      orden: (i) => i.creado,
    },
    {
      id: 'accesos',
      titulo: 'Accesos pedidos',
      valor: (i) =>
        this.consultaAccesosService
          .asignacionesDe(i.sub)
          .map((a) => `${this.appDe(a.perfil)}: ${this.perfilNombre(a.perfil)} en ${a.ambito}`)
          .join('; ') || 'Ninguno',
    },
    { id: 'estado', titulo: 'Estado', valor: () => 'Por aprobar', tono: () => 'info', movil: true },
  ];
  protected readonly accAltas = (_i: Identidad): ItemMenu[] => {
    const puede = this.vigilanteService.contexto().permisos.has('identidades.aprobar');
    const ayuda = puede ? undefined : 'Solo un administrador de accesos aprueba altas';
    return [
      { id: 'aprobar-alta', etiqueta: 'Aprobar alta', icono: 'usuario-check', deshabilitado: !puede, ayuda },
      { id: 'rechazar-alta', etiqueta: 'Rechazar alta', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda },
      { id: 'persona', etiqueta: 'Ver ficha', icono: 'usuario' },
    ];
  };
  protected readonly colHistorial: Columna<SolicitudAcceso>[] = [
    { id: 'decidida', titulo: 'Decidida', valor: (s) => fechaHora(s.decidida ?? s.creada), orden: (s) => s.decidida ?? s.creada },
    {
      id: 'persona',
      titulo: 'Para',
      valor: (s) => this.nombre(s.sub),
      sub: (s) => this.consultaUsuariosService.identidad(s.sub)?.unidad ?? '',
      movil: true,
      orden: (s) => this.nombre(s.sub),
    },
    { id: 'sistema', titulo: 'Sistema', valor: (s) => this.appDe(s.perfil), sub: (s) => this.modulos(s.perfil), movil: true },
    { id: 'perfil', titulo: 'Perfil', valor: (s) => this.perfilNombre(s.perfil), sub: (s) => `en ${s.ambito}` },
    {
      id: 'estado',
      titulo: 'Resultado',
      valor: (s) => ESTADO_SOLICITUD[s.estado][0],
      tono: (s) => ESTADO_SOLICITUD[s.estado][1],
      movil: true,
    },
    {
      id: 'quien',
      titulo: 'Decidió',
      valor: (s) => s.decididaPor ?? '—',
      sub: (s) => (s.decidida ? `en ${Math.max(1, Math.round((s.decidida - s.creada) / 3_600_000))} h` : ''),
    },
  ];

  ngOnInit(): void {
    this.interfazService.fijar('Por aprobar · Pedidos', [MIGA_ADMIN, { t: 'Por aprobar' }, { t: 'Pedidos' }]);
  }

  private nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? '—';
  }

  private perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  private appDe(perfil: string): string {
    return this.consultaAplicativosService.nombreApp(this.perfilesService.perfil(perfil)?.app ?? '');
  }

  private modulos(perfil: string): string {
    return this.estructurasService
      .modulosDe(perfil)
      .map((m) => m.nombre)
      .join(', ');
  }

  private decision(s: SolicitudAcceso): { t: string; tono: Tono } {
    const motivo = this.solicitudesService.motivoSinDecidir(this.yo(), s);
    if (!motivo)
      return this.solicitudesService.problemaAprobar(s) ? { t: 'Solo rechazar', tono: 'aviso' } : { t: 'Te toca decidir', tono: 'ok' };
    if (motivo.startsWith('Es para')) return { t: 'Es para ti', tono: 'neutra' };
    if (motivo.startsWith('La pediste')) return { t: 'La pediste tú', tono: 'neutra' };
    if (motivo.startsWith('La decide')) return { t: 'La decide el Oficial', tono: 'neutra' };
    return { t: 'No te toca', tono: 'neutra' };
  }

  protected filtrar(l: SolicitudAcceso[]): SolicitudAcceso[] {
    return l.filter(
      (s) =>
        (!this.appSel() || this.perfilesService.perfil(s.perfil)?.app === this.appSel()) &&
        (!this.unidadSel() || s.ambito === this.unidadSel()),
    );
  }

  protected verPersona(sub: string): void {
    this.origenesService.verPersona(sub);
  }

  protected ver(s: SolicitudAcceso): void {
    void this.router.navigate(['/admin/solicitudes', this.refsService.de('solicitud', s.id)]);
  }

  protected alAccion(e: { id: string; fila: SolicitudAcceso }): void {
    if (e.id === 'ver') return this.ver(e.fila);
    void this.router.navigateByUrl(this.accionesService.url(e.id, e.fila.id));
  }

  protected alAccionAlta(e: { id: string; fila: Identidad }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    void this.router.navigateByUrl(this.origenesService.conVolver(this.accionesService.url(e.id, e.fila.sub)));
  }
}
