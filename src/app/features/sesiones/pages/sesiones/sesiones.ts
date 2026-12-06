import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { fechaHora, hace, MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Tono } from '@shared/models/tono.model';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { EN_LINEA_MIN, VISTAS_SESION } from '../../data/vistas-sesion.data';
import { Presencia, VistaSesion } from '../../models/presencia.model';
import { Sesion } from '../../models/sesion.model';
import { SesionesService } from '../../services/sesiones.service';
import { describirAmr } from '../../utils/sesion.util';

@Component({
  selector: 'app-sesiones',
  imports: [Encabezado, Tabla, Cifra],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado
      titulo="Sesiones activas"
      sub="Quién está conectado ahora y desde dónde. Puedes anular una sesión o todas las de una persona; los aplicativos se enteran por la lista de anulaciones." />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra
        etiqueta="En línea ahora"
        [valor]="cifras().linea"
        icono="red"
        tono="ok"
        url="/admin/sesiones"
        [q]="{ vista: 'linea' }"
        [nota]="'Con actividad en los últimos ' + EN_LINEA_MIN + ' min'" />
      <app-cifra
        etiqueta="Inactivas"
        [valor]="cifras().inactivas"
        icono="pausa"
        tono="aviso"
        url="/admin/sesiones"
        [q]="{ vista: 'inactivas' }"
        nota="Abiertas, pero sin actividad reciente" />
      <app-cifra
        etiqueta="Sin señal"
        [valor]="cifras().sinSenal"
        icono="movil"
        tono="info"
        url="/admin/sesiones"
        [q]="{ vista: 'sinsenal' }"
        nota="App de campo sin conexión" />
      <app-cifra
        etiqueta="Personas conectadas"
        [valor]="cifras().personas"
        icono="usuarios"
        tono="marca"
        url="/admin/sesiones"
        [q]="{ vista: 'todas' }"
        [nota]="cifras().total + (cifras().total === 1 ? ' sesión abierta' : ' sesiones abiertas')" />
    </div>

    <div class="mt-4">
      <app-tabla
        [filas]="filas()"
        [columnas]="columnas"
        [idFila]="idFila"
        [acciones]="acciones"
        buscador="Buscar por persona o dispositivo"
        ordenInicial="actividad"
        [descendente]="true"
        [vacio]="vacio()"
        (accion)="alAccion($event)"
        (abrir)="verPersona($event)">
        <div filtros class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar sesiones">
          @for (v of VISTAS; track v.id) {
            <button
              type="button"
              class="chip-filtro"
              [class.activo]="vistaSel() === v.id"
              [attr.aria-pressed]="vistaSel() === v.id"
              (click)="vistaSel.set(v.id)">
              {{ v.t }} <span class="num opacity-70">{{ conteo(v.id) }}</span>
            </button>
          }
        </div>
      </app-tabla>
    </div>
  `,
})
export class Sesiones implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly origenesService = inject(OrigenesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly vista = input<string>();

  protected readonly EN_LINEA_MIN = EN_LINEA_MIN;
  protected readonly VISTAS = VISTAS_SESION;
  protected readonly vistaSel = linkedSignal<VistaSesion>(() =>
    VISTAS_SESION.some((v) => v.id === this.vista()) ? (this.vista() as VistaSesion) : 'todas',
  );
  private readonly tic = computed(() => Math.floor(this.relojService.ahoraSig() / 15_000));
  private readonly abiertas = computed(() => {
    this.tic();
    return this.sesionesService.sesiones().filter((s) => s.estado === 'activa');
  });
  protected readonly cifras = computed(() => {
    const l = this.abiertas();
    const p = l.map((s) => this.presencia(s));
    return {
      total: l.length,
      linea: p.filter((x) => x === 'linea').length,
      inactivas: p.filter((x) => x === 'inactiva').length,
      sinSenal: p.filter((x) => x === 'sinsenal').length,
      personas: new Set(l.map((s) => s.sub)).size,
    };
  });
  protected readonly filas = computed(() => this.abiertas().filter((s) => this.enVista(s, this.vistaSel())));
  protected readonly vacio = computed(() =>
    this.vistaSel() === 'todas' ? 'No hay sesiones abiertas.' : 'No hay sesiones con este filtro.',
  );
  protected readonly idFila = (s: Sesion) => s.sid;
  protected readonly columnas: Columna<Sesion>[] = [
    {
      id: 'persona',
      titulo: 'Persona',
      valor: (s) => this.consultaUsuariosService.identidad(s.sub)?.nombre ?? '—',
      sub: (s) =>
        s.sid === this.sesionesService.sid()
          ? 'Tú · esta sesión'
          : this.tiposUsuarioService.nombre(this.consultaUsuariosService.identidad(s.sub)?.tipo ?? 'personal_pae'),
      movil: true,
      orden: (s) => this.consultaUsuariosService.identidad(s.sub)?.nombre ?? '',
    },
    {
      id: 'estado',
      titulo: 'Estado',
      valor: (s) => this.textoPresencia(s),
      tono: (s) => this.tonoPresencia(s),
      movil: true,
      orden: (s) => ['linea', 'inactiva', 'anulando', 'sinsenal'].indexOf(this.presencia(s)),
    },
    {
      id: 'actividad',
      titulo: 'Última actividad',
      valor: (s) => hace(s.ultimaActividad, this.relojService.ahora()),
      orden: (s) => s.ultimaActividad,
    },
    { id: 'dispositivo', titulo: 'Dispositivo', valor: (s) => s.dispositivo, sub: (s) => s.ip, movil: true },
    { id: 'inicio', titulo: 'Inicio', valor: (s) => hace(s.inicio, this.relojService.ahora()), orden: (s) => s.inicio },
    { id: 'amr', titulo: 'Cómo ingresó', valor: (s) => describirAmr(s.amr) },
    { id: 'vence', titulo: 'Vence', valor: (s) => fechaHora(s.venceMax), orden: (s) => s.venceMax },
    {
      id: 'apps',
      titulo: 'Aplicativos',
      valor: (s) => s.clientes.map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c).join(', ') || '—',
    },
  ];
  protected readonly acciones = (s: Sesion): ItemMenu[] => [
    { id: 'persona', etiqueta: 'Ver persona', icono: 'usuario' },
    ...(s.anulacionPendiente ? [{ id: 'reconectar', etiqueta: 'Simular reconexión', icono: 'red' }] : []),
    {
      id: 'anular-sesion',
      etiqueta: 'Anular esta sesión',
      icono: 'x',
      tono: 'peligro' as const,
      deshabilitado: s.sid === this.sesionesService.sid(),
    },
    {
      id: 'cerrar-sesiones',
      etiqueta: 'Anular todas sus sesiones',
      icono: 'salir',
      tono: 'peligro' as const,
      deshabilitado: s.sub === this.sesionesService.personaActual()?.sub,
    },
  ];

  ngOnInit(): void {
    this.interfazService.fijar('Sesiones activas', [MIGA_ADMIN, { t: 'Sesiones activas' }]);
  }

  private presencia(s: Sesion): Presencia {
    if (s.anulacionPendiente) return 'anulando';
    if (s.sinSenal) return 'sinsenal';
    return this.relojService.ahora() - s.ultimaActividad < EN_LINEA_MIN * MIN ? 'linea' : 'inactiva';
  }

  private textoPresencia(s: Sesion): string {
    switch (this.presencia(s)) {
      case 'linea':
        return 'En línea';
      case 'inactiva':
        return `Inactiva · ${hace(s.ultimaActividad, this.relojService.ahora())}`;
      case 'sinsenal':
        return 'Sin señal';
      default:
        return 'Anulación pendiente';
    }
  }

  private tonoPresencia(s: Sesion): Tono {
    const p = this.presencia(s);
    return p === 'linea' ? 'ok' : p === 'sinsenal' ? 'neutra' : 'aviso';
  }

  private enVista(s: Sesion, v: VistaSesion): boolean {
    const p = this.presencia(s);
    return (
      v === 'todas' || (v === 'linea' && p === 'linea') || (v === 'inactivas' && p === 'inactiva') || (v === 'sinsenal' && p === 'sinsenal')
    );
  }

  protected conteo(v: VistaSesion): number {
    return this.abiertas().filter((s) => this.enVista(s, v)).length;
  }

  protected verPersona(s: Sesion): void {
    this.origenesService.verPersona(s.sub);
  }

  protected alAccion(e: { id: string; fila: Sesion }): void {
    if (e.id === 'persona') return this.verPersona(e.fila);
    void this.router.navigateByUrl(
      this.origenesService.conVolver(this.accionesService.url(e.id, e.id === 'cerrar-sesiones' ? e.fila.sub : e.fila.sid)),
    );
  }
}
