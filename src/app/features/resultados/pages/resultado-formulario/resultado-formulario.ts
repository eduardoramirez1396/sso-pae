import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { CorridaHojaStore } from '@features/corridas/services/corrida-hoja.store';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Dato } from '@features/reglas/models/dato.model';
import { DatosService } from '@features/reglas/services/datos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { opcionDato, opcionRegla, porNombre } from '@features/reglas/utils/opciones.util';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { DatosResultado } from '../../models/resultado.model';
import { ResultadosService } from '../../services/resultados.service';

const VACIO: DatosResultado = { nombre: '', por: [], suma: [], cuenta: '' };
const SI_NO = ['Sí', 'No'];

// Crear y editar un resultado, siempre en su propia pantalla.
@Component({
  selector: 'app-resultado-formulario',
  imports: [Encabezado, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-formulario.html',
})
export class ResultadoFormulario {
  private readonly corrida = inject(CorridaHojaStore);
  private readonly resultadosService = inject(ResultadosService);
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();
  // Sin id, es uno nuevo.
  readonly id = input('');

  protected readonly EXCEL = { ver: 'excel' };
  protected readonly actual = computed(() => this.resultadosService.resultado(this.proceso(), this.id()));
  protected readonly volver = computed(() => ['/procesos', this.proceso(), 'corrida']);
  protected readonly d = linkedSignal<DatosResultado>(() => {
    const r = this.actual();
    return r ? { nombre: r.nombre, por: r.por, suma: r.suma, cuenta: r.cuenta, ...(r.solo ? { solo: r.solo } : {}) } : VACIO;
  });
  private readonly todas = computed(() => [
    ...this.reglasService
      .deProceso(this.proceso())
      .filter((r) => r.activa)
      .map((r) => ({ ...opcionRegla(r), grupo: 'Lo que responde una regla' })),
    ...[...this.datosService.lista()].sort(porNombre).map(opcionDato),
  ]);
  protected readonly por = this.todas;
  protected readonly numeros = computed(() => this.conTipo((x) => x.tipo === 'numero'));
  protected readonly listas = computed(() => this.conTipo((x) => (x.tipo === 'lista' && !x.varias) || x.tipo === 'sino'));
  protected readonly valoresSolo = computed<OpcionSelector[]>(() => {
    const x = this.resultadosService.columna(this.d().solo?.dato ?? '');
    return (x?.tipo === 'sino' ? SI_NO : (x?.opciones ?? [])).map((o) => ({ valor: o, etiqueta: o }));
  });

  protected readonly tocado = signal(false);
  protected readonly quitando = signal(false);
  protected readonly error = computed(() => this.resultadosService.errorNombre(this.proceso(), this.d().nombre, this.id()));
  private readonly cambio = computed(() => {
    const r = this.actual();
    const { id: _, ...antes } = r ?? { id: '', ...VACIO };
    return JSON.stringify({ ...VACIO, ...antes }) !== JSON.stringify({ ...VACIO, ...this.d() });
  });
  protected readonly listo = computed(() => !this.error() && this.d().por.length > 0 && this.cambio());

  constructor() {
    effect(() => {
      const p = this.procesosService.proceso(this.proceso());
      if (this.quitando() && !this.actual()) return;
      if (!p || (this.id() && !this.actual())) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      const t = this.actual() ? 'Editar resultado' : 'Nuevo resultado';
      this.interfazService.fijar(t, [
        { t: 'Procesos', url: '/procesos' },
        { t: p.nombre, url: `/procesos/${p.codigo}` },
        { t: 'Corrida', url: `/procesos/${p.codigo}/corrida` },
        { t },
      ]);
    });
  }

  protected poner(c: Partial<DatosResultado>): void {
    this.d.update((d) => ({ ...d, ...c }));
  }

  protected soloDe(dato: string): void {
    this.poner({ solo: dato ? { dato, valores: [] } : undefined });
  }

  protected soloCon(valores: string[]): void {
    this.poner({ solo: { dato: this.d().solo!.dato, valores } });
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (!this.listo()) return;
    const r = this.actual();
    this.hacer(r ? 'Se guardó el resultado.' : 'Se creó el resultado.', () => {
      if (r) this.resultadosService.cambiar(this.proceso(), r.id, this.d());
      // Al volver se ve el que se acaba de crear.
      else this.corrida.elegida.set(this.resultadosService.crear(this.proceso(), this.d()).id);
    });
  }

  protected quitar(): void {
    this.hacer('Se quitó el resultado.', () => this.resultadosService.quitar(this.proceso(), this.id()));
  }

  private conTipo(va: (x: Dato) => boolean): OpcionSelector[] {
    return this.todas().filter((o) => {
      const x = this.resultadosService.columna(o.valor);
      return !!x && va(x);
    });
  }

  private hacer(listo: string, fn: () => void): void {
    try {
      fn();
      this.interfazService.avisar(listo);
      void this.router.navigate(this.volver(), { queryParams: this.EXCEL, replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
