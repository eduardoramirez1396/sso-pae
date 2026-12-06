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
import { PestanaEstructura } from '../../components/pestana-estructura/pestana-estructura';
import { PestanaPerfiles } from '../../components/pestana-perfiles/pestana-perfiles';
import { PestanaPersonas } from '../../components/pestana-personas/pestana-personas';
import { PestanaProbar } from '../../components/pestana-probar/pestana-probar';
import { PestanaResumen } from '../../components/pestana-resumen/pestana-resumen';
import { TONO_APP } from '../../data/aspecto-aplicativo.data';
import { ClienteOidc } from '../../models/cliente-oidc.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';

const PESTANAS = [
  { id: 'resumen', t: 'Resumen', icono: 'apps' },
  { id: 'estructura', t: 'Estructura', icono: 'arbol' },
  { id: 'perfiles', t: 'Perfiles y permisos', icono: 'rejilla' },
  { id: 'personas', t: 'Personas', icono: 'usuarios' },
  { id: 'probar', t: 'Probar permiso', icono: 'escudo-check' },
];

@Component({
  selector: 'app-aplicativo-detalle',
  imports: [Encabezado, Icono, RouterLink, Esqueleto, PestanaResumen, PestanaEstructura, PestanaPerfiles, PestanaPersonas, PestanaProbar],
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

  readonly ref = input.required<string>();
  readonly pestana = input<string>();
  readonly perfil = input<string>();

  protected readonly PESTANAS = PESTANAS;
  protected readonly fecha = fecha;
  protected readonly listo = cargaInicial();
  protected readonly cliente = computed(() => {
    const id = this.refsService.resolver('cliente', this.ref());
    return id ? this.consultaAplicativosService.cliente(id) : undefined;
  });
  protected readonly actual = computed(() => (PESTANAS.some((t) => t.id === this.pestana()) ? this.pestana()! : 'resumen'));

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
