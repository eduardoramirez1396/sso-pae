import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Regla } from '@features/reglas/models/regla.model';
import { AccionesReglaService } from '@features/reglas/services/acciones-regla.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { reglasUsadas } from '@features/reglas/utils/contexto.util';
import { textoToma } from '@features/reglas/utils/describir.util';
import { estadoRegla, ultima } from '@features/reglas/utils/version.util';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { LienzoReglas } from '../../components/lienzo-reglas/lienzo-reglas';
import { ProcesosService } from '../../services/procesos.service';

const VISTAS = [
  { id: 'conexiones', t: 'Cómo se conectan', icono: 'conexion' },
  { id: 'lista', t: 'Lista', icono: 'lista' },
  { id: 'historial', t: 'Historial', icono: 'historial' },
] as const;
type Vista = (typeof VISTAS)[number]['id'];

@Component({
  selector: 'app-proceso-detalle',
  imports: [Encabezado, HistorialCambios, Icono, LienzoReglas, RouterLink, Selector, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './proceso-detalle.html',
})
export class ProcesoDetalle {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  protected readonly accionesService = inject(AccionesReglaService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();
  readonly ver = input<string>();

  protected readonly actual = computed(() => this.procesosService.proceso(this.proceso()));
  protected readonly VISTAS = VISTAS;
  // La vista va en la dirección: al volver de una regla se sigue donde estaba.
  protected readonly vista = computed<Vista>(
    () => VISTAS.find((v) => v.id === this.ver())?.id ?? (innerWidth < 768 ? 'lista' : 'conexiones'),
  );
  protected readonly sistema = signal('');
  protected readonly estado = signal('');
  protected readonly categoria = signal('');
  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/REG') && !!this.actual()?.activo);
  protected readonly puedeEditar = computed(() => this.sesionService.puede('REG/PRO/MOD'));

  protected readonly todas = computed(() => this.reglasService.deProceso(this.proceso()));
  protected readonly activas = computed(() => this.todas().filter((r) => r.activa).length);
  protected readonly urls = computed(() => [`/procesos/${this.proceso()}`, ...this.todas().map((r) => `/reglas/${r.codigo}`)]);
  protected readonly reglas = computed(() =>
    this.todas().filter(
      (r) =>
        (!this.sistema() || ultima(r).contenido.sistemas.includes(this.sistema())) &&
        (!this.categoria() || ultima(r).contenido.categoria === this.categoria()) &&
        (!this.estado() || this.estadoDe(r).t === this.estado()),
    ),
  );
  protected readonly sistemas = computed<OpcionSelector[]>(() =>
    [...new Set(this.todas().flatMap((r) => ultima(r).contenido.sistemas))].map((id) => ({
      valor: id,
      etiqueta: this.catalogosService.nombreSistema(id),
    })),
  );
  protected readonly categorias = computed<OpcionSelector[]>(() =>
    this.reglasService.categorias(this.proceso()).map((c) => ({ valor: c, etiqueta: c })),
  );
  protected readonly estados = computed<OpcionSelector[]>(() =>
    [...new Set(this.todas().map((r) => this.estadoDe(r).t))].map((t) => ({ valor: t, etiqueta: t })),
  );
  protected readonly columnas: Columna<Regla>[] = [
    { id: 'nombre', titulo: 'Regla', valor: (r) => ultima(r).contenido.nombre, sub: (r) => r.codigo },
    { id: 'categoria', titulo: 'Categoría', valor: (r) => ultima(r).contenido.categoria || '—' },
    { id: 'usa', titulo: 'Se apoya en', valor: (r) => reglasUsadas(ultima(r).contenido).join(', ') || '—' },
    {
      id: 'sistema',
      titulo: 'Sistema',
      valor: (r) => ultima(r).contenido.sistemas.map(this.catalogosService.nombreSistema).join(', '),
    },
    { id: 'responde', titulo: 'Responde', valor: (r) => ultima(r).contenido.salida.nombre, sub: (r) => this.resumen(r) },
    { id: 'estado', titulo: 'Estado', movil: true, valor: (r) => this.estadoDe(r).t, tono: (r) => this.estadoDe(r).tono },
  ];
  protected readonly menu = (r: Regla) => this.accionesService.menu(r);
  protected readonly idFila = (r: Regla) => r.codigo;

  constructor() {
    effect(() => {
      const p = this.actual();
      if (p) this.interfazService.fijar(p.nombre, [{ t: 'Procesos', url: '/procesos' }, { t: p.nombre }]);
      else void this.router.navigate(['/procesos'], { replaceUrl: true });
    });
  }

  private estadoDe(r: Regla) {
    return estadoRegla(r, this.reglasService.hoy());
  }

  private resumen(r: Regla): string {
    const c = ultima(r).contenido;
    if (c.tipo === 'parametro') return textoToma(c, c) || 'Sin valor';
    if (c.tipo === 'formula') return 'Con una fórmula';
    return `${c.items.length} ${c.items.length === 1 ? 'ítem' : 'ítems'}`;
  }

  protected mirar(ver: Vista): void {
    void this.router.navigate([], { queryParams: { ver }, replaceUrl: true });
  }

  protected abrir(r: Regla): void {
    void this.router.navigate(['/reglas', r.codigo]);
  }
}
