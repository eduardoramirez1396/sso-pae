import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { QuePermite } from '@features/aplicativos/components/que-permite/que-permite';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { ESTADO_SOLICITUD } from '../../data/estado-solicitud.data';
import { SolicitudesService } from '../../services/solicitudes.service';

@Component({
  selector: 'app-solicitud-detalle',
  imports: [Encabezado, Icono, Avatar, RouterLink, QuePermite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './solicitud-detalle.html',
})
export class SolicitudDetalle implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly origenesService = inject(OrigenesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly ref = input.required<string>();

  private readonly id = signal('');
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly solicitud = computed(() => this.solicitudesService.solicitud(this.id()));
  protected readonly persona = computed(() => this.consultaUsuariosService.identidad(this.solicitud()?.sub ?? ''));
  protected readonly perfil = computed(() => this.perfilesService.perfil(this.solicitud()?.perfil ?? ''));
  protected readonly app = computed(() => this.consultaAplicativosService.nombreApp(this.perfil()?.app ?? ''));
  protected readonly sinDecidir = computed(() => this.solicitudesService.motivoSinDecidir(this.yo(), this.solicitud()!));
  protected readonly problema = computed(() => this.solicitudesService.problemaAprobar(this.solicitud()!));
  protected readonly estado = computed(() => ESTADO_SOLICITUD[this.solicitud()!.estado]);
  protected readonly tiene = computed(() =>
    this.consultaAccesosService
      .asignacionesDe(this.solicitud()!.sub)
      .filter((a) => a.id !== this.solicitud()!.asignacion)
      .map((a) => {
        const p = this.perfilesService.perfil(a.perfil);
        return {
          id: a.id,
          perfil: p?.nombre ?? a.perfil,
          app: this.consultaAplicativosService.nombreApp(p?.app ?? ''),
          ambito: a.ambito,
        };
      }),
  );
  protected readonly nombreTipo = this.tiposUsuarioService.nombre;
  protected readonly fechaHora = fechaHora;

  ngOnInit(): void {
    const id = this.refsService.resolver('solicitud', this.ref());
    const s = id ? this.solicitudesService.solicitud(id) : undefined;
    if (!s) return this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
    if (!this.solicitudesService.solicitudesVisibles(this.yo()).some((x) => x.id === s.id)) {
      this.permisosService.denegar(
        this.vigilanteService.actor()!,
        'ver una solicitud fuera de su unidad',
        this.consultaUsuariosService.identidad(s.sub),
      );
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.id.set(s.id);
    this.interfazService.fijar(`Solicitud ${s.id}`, [MIGA_ADMIN, { t: 'Por aprobar', url: '/admin/solicitudes' }, { t: s.id }]);
  }

  protected url(accion: string): string {
    return this.accionesService.url(accion, this.id());
  }

  protected nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? '—';
  }

  protected verPersona(sub: string): void {
    this.origenesService.verPersona(sub);
  }
}
