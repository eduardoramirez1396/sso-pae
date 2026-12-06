import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ExportadorService } from '@core/exportar/exportador.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { EVENTOS_CAMBIO, PERIODOS_REPORTE } from '../../data/reportes.data';
import { FilaReporte, Reporte } from '../../models/reporte.model';
import { ReportesService } from '../../services/reportes.service';

@Component({
  selector: 'app-reportes',
  imports: [Encabezado, Cifra, Tabla, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reportes.html',
})
export class ReportesPagina implements OnInit {
  private readonly reportesService = inject(ReportesService);
  private readonly exportadorService = inject(ExportadorService);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);

  protected readonly dias = signal(30);
  protected readonly PERIODOS = PERIODOS_REPORTE;
  protected readonly sel = signal('vigentes');
  protected readonly esOrg = this.reportesService.esOrg;
  protected readonly unidad = this.reportesService.unidad;
  protected readonly idFila = (f: FilaReporte) => f.id;
  protected readonly periodoTexto = computed(() => (this.dias() > 365 ? 'Todo el historial' : `Últimos ${this.dias()} días`));
  protected readonly hoy = computed(() => fecha(this.relojService.ahora()));
  private readonly eventos = computed(() => this.reportesService.eventos(this.dias()));
  protected readonly kpi = computed(() => {
    const e = this.eventos();
    return {
      ingresos: e.filter((x) => x.tipo === 'ingreso').length,
      fallidos: e.filter((x) => x.tipo === 'intento_fallido').length,
      bloqueos: e.filter((x) => x.tipo === 'bloqueo').length,
      negados: e.filter((x) => x.resultado === 'denegado').length,
      cambios: e.filter((x) => EVENTOS_CAMBIO.includes(x.tipo)).length,
    };
  });
  protected readonly reportes = computed<Reporte[]>(() => this.reportesService.generar(this.dias()));
  protected readonly actual = computed(() => this.reportes().find((r) => r.id === this.sel()) ?? this.reportes()[0]);
  private readonly cacheCols = new Map<string, Columna<FilaReporte>[]>();

  ngOnInit(): void {
    this.interfazService.fijar('Reportes de auditoría', [MIGA_ADMIN, { t: 'Reportes de auditoría' }]);
  }

  protected columnasDe(r: Reporte): Columna<FilaReporte>[] {
    let c = this.cacheCols.get(r.id);
    if (!c) {
      c = r.cols.map((d) => ({
        id: d.id,
        titulo: d.t,
        movil: d.movil,
        valor: (f: FilaReporte) => f.v[d.id] ?? '—',
        sub: (f: FilaReporte) => f.sub?.[d.id] ?? '',
        tono: (f: FilaReporte) => f.tono?.[d.id] ?? null,
        orden: (f: FilaReporte) => f.ord?.[d.id] ?? f.v[d.id] ?? '',
      }));
      this.cacheCols.set(r.id, c);
    }
    return c;
  }

  protected exportar(r: Reporte): void {
    const filas = r.filas.map((f) => r.cols.map((c) => [f.v[c.id] ?? '', f.sub?.[c.id]].filter(Boolean).join(' · ')));
    this.exportadorService.csv(
      r.t,
      r.cols.map((c) => c.t),
      filas,
      {
        archivo: `reporte-${r.id}-sgi-pae`,
        unidad: this.esOrg() ? this.unidad() : undefined,
        detalle: `Exportó el reporte ${r.t} (${r.filas.length} filas${r.periodo ? `, ${this.periodoTexto().toLowerCase()}` : ''}).`,
        aviso: `Se exportó ${r.t} con ${r.filas.length} filas.`,
      },
    );
  }
}
