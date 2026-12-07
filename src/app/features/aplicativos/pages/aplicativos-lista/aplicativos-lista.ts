import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Esqueleto } from '@shared/ui/esqueleto/esqueleto';
import { Icono } from '@shared/ui/icono/icono';
import { cargaInicial } from '@shared/utils/carga-inicial.util';
import { iconoAplicativo, TONO_APP } from '../../data/aspecto-aplicativo.data';
import { ClienteOidc } from '../../models/cliente-oidc.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { ConsultaConexionesService } from '../../services/consulta-conexiones.service';
import { EstructurasService } from '../../services/estructuras.service';
import { PerfilesService } from '../../services/perfiles.service';
import { cifras } from '../../utils/cifras.util';
import { AplicativosListaStore } from './aplicativos-lista.store';
import { PestanaConexiones } from '../../components/pestana-conexiones/pestana-conexiones';
import { OrdenAplicativos } from './orden-aplicativos/orden-aplicativos';

@Component({
  selector: 'app-aplicativos',
  imports: [Encabezado, PestanaConexiones, Esqueleto, Icono, OrdenAplicativos, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aplicativos-lista.html',
  providers: [AplicativosListaStore],
})
export class AplicativosPagina implements OnInit {
  protected readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  protected readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly refsService = inject(RefsService);
  private readonly relojService = inject(RelojService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  protected readonly pagina = inject(AplicativosListaStore);

  protected readonly listo = cargaInicial();
  protected readonly texto = signal('');
  protected readonly filtro = signal<'todos' | 'activo' | 'inactivo'>('todos');
  protected readonly FILTROS = [
    { id: 'todos' as const, t: 'Todos' },
    { id: 'activo' as const, t: 'Activos' },
    { id: 'inactivo' as const, t: 'De baja' },
  ];
  protected readonly fecha = fecha;
  protected readonly icono = iconoAplicativo;
  protected readonly puedeConexiones = computed(() => this.vigilanteService.contexto().permisos.has('cuentas'));
  protected readonly conexionesConsola = computed(() =>
    this.consultaConexionesService.conexiones().some((c) => c.aplicativo === 'consola'),
  );
  protected readonly puedeOrdenar = computed(() => this.vigilanteService.contexto().permisos.has('aplicativos'));
  protected readonly lista = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.consultaAplicativosService
      .clientes()
      .filter(
        (c) =>
          (this.filtro() === 'todos' || c.estado === this.filtro()) && (!t || c.nombre.toLowerCase().includes(t) || c.clientId.includes(t)),
      );
  });

  ngOnInit(): void {
    this.interfazService.fijar('Aplicativos', [MIGA_ADMIN, { t: 'Aplicativos' }]);
  }

  protected tono(c: ClienteOidc): string {
    return TONO_APP[c.color];
  }

  protected empezarOrden(): void {
    this.pagina.orden.set(this.consultaAplicativosService.clientes().map((c) => c.clientId));
    this.pagina.ordenando.set(true);
  }

  protected datos(app: string): [string, number][] {
    const c = cifras(this.estructurasService.estructura(app));
    return [
      ['Módulos', c.modulos],
      ['Opciones', c.opciones],
      ['Acciones', c.acciones],
      ['Perfiles', this.perfilesService.catalogo().filter((p) => p.app === app).length],
      ['Personas', new Set(this.consultaAccesosService.personasCon(app).map((a) => a.sub)).size],
    ];
  }

  protected activar(id: string): void {
    void this.router.navigateByUrl(this.accionesService.url('alternar-aplicativo', id));
  }

  protected falla(app: string): number {
    this.relojService.ahoraSig();
    return this.consultaConexionesService.conFallaDe(app);
  }

  protected ref(id: string): string {
    return this.refsService.de('cliente', id);
  }
}
