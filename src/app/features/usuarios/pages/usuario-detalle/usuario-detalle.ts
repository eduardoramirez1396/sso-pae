import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { LineaTiempo } from '@features/bitacora/components/linea-tiempo/linea-tiempo';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { MIGA_USUARIOS } from '../../data/migas.data';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { ACCIONES_CLAVE, accionesDe } from '../../utils/acciones-usuario.util';
import { AccesosUsuario } from './accesos-usuario/accesos-usuario';
import { ActividadUsuario } from './actividad-usuario/actividad-usuario';
import { ComoIngresa } from './como-ingresa/como-ingresa';
import { DatosCuenta } from './datos-cuenta/datos-cuenta';
import { GuiaVuelta } from './guia-vuelta/guia-vuelta';
import { ResponsableUnidad } from './responsable-unidad/responsable-unidad';
import { SesionesUsuario } from './sesiones-usuario/sesiones-usuario';
import { UsuarioDetalleStore } from './usuario-detalle.store';

@Component({
  selector: 'app-identidad-detalle',
  imports: [
    AccesosUsuario,
    ActividadUsuario,
    ComoIngresa,
    DatosCuenta,
    Encabezado,
    GuiaVuelta,
    Icono,
    LineaTiempo,
    ResponsableUnidad,
    RouterLink,
    SesionesUsuario,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuario-detalle.html',
  providers: [UsuarioDetalleStore],
})
export class IdentidadDetalle implements OnInit {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly refsService = inject(RefsService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  protected readonly ficha = inject(UsuarioDetalleStore);

  readonly ref = input.required<string>();
  readonly origenQ = input<string | undefined>(undefined, { alias: 'origen' });
  readonly appOrigen = input<string | undefined>(undefined, { alias: 'app' });

  protected readonly fh = fechaHora;
  protected readonly principales = computed(() => {
    const i = this.ficha.persona();
    return i
      ? accionesDe(i, (p, x) => this.permisosService.puede(this.ficha.actor(), p, x))
          .filter((a) => !['ver', 'dar', 'cerrar-sesiones', 'editar', ...ACCIONES_CLAVE].includes(a.id))
          .slice(0, 3)
      : [];
  });
  protected readonly puedeDelegar = computed(() => {
    const i = this.ficha.persona();
    return (
      !!i &&
      i.tipo === 'personal_pae' &&
      i.estado === 'activa' &&
      this.permisosService.puede(this.ficha.actor(), 'delegaciones', i) &&
      !this.consultaAccesosService.esPrivilegiada(i.sub)
    );
  });

  constructor() {
    this.ficha.conectar({ ref: this.ref, origen: this.origenQ, app: this.appOrigen });
  }

  ngOnInit(): void {
    const sub = this.refsService.resolver('identidad', this.ref());
    const i = sub ? this.consultaUsuariosService.identidad(sub) : undefined;
    if (!i) return this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
    if (
      !this.permisosService.puede(this.ficha.actor(), 'identidades.ver', i) ||
      !this.permisosService.visiblesPara(this.ficha.actor()).some((x) => x.sub === sub)
    ) {
      this.permisosService.denegar(this.vigilanteService.actor()!, 'ver un usuario fuera de su alcance', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.ficha.sub.set(sub);
    const o = this.ficha.origen();
    this.interfazService.fijar(i.nombre, o ? [MIGA_ADMIN, ...o.migas, { t: i.nombre }] : [MIGA_ADMIN, MIGA_USUARIOS, { t: i.nombre }]);
  }
}
