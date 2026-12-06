import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, fecha, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { CLASE_CONEXION } from '../../data/conexion.data';
import { CuentaServicio } from '../../models/cuenta-servicio.model';
import { ConexionesService } from '../../services/conexiones.service';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { ConsultaConexionesService } from '../../services/consulta-conexiones.service';

@Component({
  selector: 'app-pestana-conexiones',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pestana-conexiones.html',
})
/** Conexiones del aplicativo elegido con otros sistemas (SIAF, SEACE, RENIEC…). */
export class PestanaConexiones {
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly conexionesService = inject(ConexionesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly refsService = inject(RefsService);

  readonly app = input.required<string>();
  /** Si es false, solo se listan (para un resumen dentro de otra página). */
  readonly conBoton = input(true);

  protected readonly CLASE_CONEXION = CLASE_CONEXION;
  protected readonly puede = computed(() => this.vigilanteService.contexto().permisos.has('cuentas'));
  protected readonly nombre = computed(() => this.consultaAplicativosService.nombreApp(this.app()));
  protected readonly deBaja = computed(() => this.consultaAplicativosService.cliente(this.app())?.estado === 'inactivo');
  protected readonly texto = signal('');
  protected readonly filtro = signal<'todas' | 'falla' | 'desactivada'>('todas');
  protected readonly probando = signal<string | null>(null);
  private readonly todas = computed(() => {
    this.relojService.ahoraSig();
    return this.consultaConexionesService
      .conexiones()
      .filter((c) => c.aplicativo === this.app())
      .map((c) => ({ c, e: this.consultaConexionesService.estado(c) }));
  });
  protected readonly filtros = computed(() => {
    const n = (id: string) => this.todas().filter((x) => x.e.id === id).length;
    return [
      { id: 'todas' as const, t: 'Todas', n: this.todas().length },
      { id: 'falla' as const, t: 'Con falla', n: n('falla') },
      { id: 'desactivada' as const, t: 'Desactivadas', n: n('desactivada') },
    ];
  });
  protected readonly todasVacia = computed(() => !this.todas().length);
  protected readonly lista = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.todas().filter(
      (x) => (this.filtro() === 'todas' || x.e.id === this.filtro()) && (!t || `${x.c.nombre} ${x.c.destino}`.toLowerCase().includes(t)),
    );
  });

  protected nombreApp(c: CuentaServicio): string {
    return this.consultaAplicativosService.nombreApp(c.aplicativo);
  }

  protected ref(c: CuentaServicio): string {
    return this.refsService.de('cuenta', c.id);
  }

  protected vence(c: CuentaServicio): string {
    const t = c.ultimaRotacion + c.rotarDias * DIA;
    return `${t <= this.relojService.ahora() ? 'Venció' : 'Vence'} el ${fecha(t)}`;
  }

  protected rel(t: number): string {
    return hace(t, this.relojService.ahoraSig());
  }

  protected cambiarClave(c: CuentaServicio): void {
    if (c.claveDada) void this.router.navigate(['/admin/aplicativos/conexiones', this.ref(c)], { queryParams: { campo: 'clave' } });
    else this.ir('rotar-secreto', c.id);
  }

  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.accionesService.url(accion, id));
  }

  protected async probar(c: CuentaServicio): Promise<void> {
    this.probando.set(c.id);
    await esperar(700);
    const r = await this.conexionesService.probar(c.id, this.vigilanteService.actor()!);
    this.probando.set(null);
    this.interfazService.avisar(r.ok ? `${c.nombre} respondió bien.` : `${c.nombre} falló. ${r.detalle}`, r.ok ? 'ok' : 'peligro');
  }
}
