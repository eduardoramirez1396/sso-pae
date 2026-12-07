import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Esqueleto } from '@shared/ui/esqueleto/esqueleto';
import { Icono } from '@shared/ui/icono/icono';
import { cargaInicial } from '@shared/utils/carga-inicial.util';
import { PestanaConexiones } from '../../components/pestana-conexiones/pestana-conexiones';
import { PestanaEstructura } from '../../components/pestana-estructura/pestana-estructura';
import { PestanaPerfiles } from '../../components/pestana-perfiles/pestana-perfiles';
import { PestanaPersonas } from '../../components/pestana-personas/pestana-personas';
import { PestanaProbar } from '../../components/pestana-probar/pestana-probar';
import { PestanaResumen } from '../../components/pestana-resumen/pestana-resumen';
import { iconoAplicativo, TONO_APP } from '../../data/aspecto-aplicativo.data';
import { ClienteOidc } from '../../models/cliente-oidc.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { ConsultaConexionesService } from '../../services/consulta-conexiones.service';

const PESTANAS = [
  { id: 'resumen', t: 'Resumen', icono: 'apps' },
  { id: 'estructura', t: 'Estructura', icono: 'arbol' },
  { id: 'perfiles', t: 'Perfiles y permisos', icono: 'rejilla' },
  { id: 'personas', t: 'Personas', icono: 'usuarios' },
  { id: 'probar', t: 'Probar permiso', icono: 'escudo-check' },
  { id: 'conexiones', t: 'Conexiones', icono: 'servidor' },
];

@Component({
  selector: 'app-aplicativo-detalle',
  imports: [
    Encabezado,
    Icono,
    RouterLink,
    Esqueleto,
    PestanaConexiones,
    PestanaResumen,
    PestanaEstructura,
    PestanaPerfiles,
    PestanaPersonas,
    PestanaProbar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aplicativo-detalle.html',
})
export class AplicativoDetalle implements OnInit {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  protected readonly origenesService = inject(OrigenesService);
  private readonly refsService = inject(RefsService);
  private readonly interfazService = inject(InterfazService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly consultaConexionesService = inject(ConsultaConexionesService);

  readonly ref = input.required<string>();
  readonly pestana = input<string>();
  readonly perfil = input<string>();

  /** Conexiones con otros sistemas: solo para quien las administra (permiso cuentas). */
  protected readonly pestanas = computed(() =>
    PESTANAS.filter((t) => t.id !== 'conexiones' || this.vigilanteService.contexto().permisos.has('cuentas')),
  );
  protected readonly fallan = computed(() => {
    const c = this.cliente();
    return c ? this.consultaConexionesService.conFallaDe(c.clientId) : 0;
  });
  protected readonly fecha = fecha;
  protected readonly icono = iconoAplicativo;
  protected readonly listo = cargaInicial();
  protected readonly cliente = computed(() => {
    const id = this.refsService.resolver('cliente', this.ref());
    return id ? this.consultaAplicativosService.cliente(id) : undefined;
  });
  protected readonly actual = computed(() => (this.pestanas().some((t) => t.id === this.pestana()) ? this.pestana()! : 'resumen'));

  ngOnInit(): void {
    const c = this.cliente();
    if (!c) {
      this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
      return;
    }
    this.interfazService.fijar(c.nombre, [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre }]);
  }

  protected tono(c: ClienteOidc): string {
    return TONO_APP[c.color];
  }

  protected alternar(id: string): void {
    void this.router.navigateByUrl(this.accionesService.url('alternar-aplicativo', id));
  }
}
