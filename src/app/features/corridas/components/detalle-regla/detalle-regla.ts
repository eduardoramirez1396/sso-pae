import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { conMiles } from '@features/reglas/utils/valor.util';
import { Icono } from '@shared/ui/icono/icono';
import { ReglaCorrida } from '../../models/corrida.model';
import { CorridaHojaStore } from '../../services/corrida-hoja.store';
import { ColumnasDatos } from '../columnas-datos/columnas-datos';

const PASO = 100;
const CHIPS = 8;
const TODAS = '';
const DISTINTAS = '\u0000distintas';

// Qué le respondió una regla a cada fila del archivo.
@Component({
  selector: 'app-detalle-regla',
  imports: [ColumnasDatos, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block min-w-0 overflow-clip' },
  templateUrl: './detalle-regla.html',
})
export class DetalleRegla {
  protected readonly corrida = inject(CorridaHojaStore);
  private readonly router = inject(Router);

  readonly regla = input.required<ReglaCorrida>();

  protected readonly miles = (n: number) => conMiles(String(n));
  protected readonly codigo = computed(() => this.regla().codigo);
  protected readonly hecha = computed(() => this.corrida.hechas().get(this.codigo()));

  protected readonly vienen = computed(() => this.regla().pide.filter((d) => this.corrida.columnas()[d.id] >= 0));

  protected readonly filtros = computed(() => {
    const h = this.hecha();
    if (!h) return [];
    const l = [{ id: TODAS, t: 'Todas', n: this.corrida.filas().length }];
    if (h.distintas.size) l.push({ id: DISTINTAS, t: 'Distintas al archivo', n: h.distintas.size });
    // Con muchas respuestas distintas, filtrar por una no ayuda.
    if (h.resumen.length > 1 && !h.breve) l.push(...h.resumen.slice(0, CHIPS).map((x) => ({ id: x.texto, t: x.texto, n: x.n })));
    return l;
  });
  // Al cambiar de regla, primero lo que hay que mirar.
  private readonly hayDistintas = computed(() => !!this.hecha()?.distintas.size);
  protected readonly filtro = linkedSignal<string, string>({
    source: this.codigo,
    computation: () => (this.hayDistintas() ? DISTINTAS : TODAS),
  });
  protected readonly filas = computed(() => {
    const h = this.hecha();
    if (!h) return [];
    const f = this.filtros().some((x) => x.id === this.filtro()) ? this.filtro() : TODAS;
    if (f === DISTINTAS) return [...h.distintas];
    const l: number[] = [];
    for (let k = 0; k < h.cual.length; k++) if (f === TODAS || h.respuestas[h.cual[k]].texto === f) l.push(k);
    return l;
  });
  protected readonly cuantas = linkedSignal({ source: this.filas, computation: () => PASO });
  protected readonly visibles = computed(() => {
    const h = this.hecha()!;
    const datos = this.corrida.filas();
    return this.filas()
      .slice(0, this.cuantas())
      .map((k) => ({ k, fila: datos[k], r: h.respuestas[h.cual[k]], distinta: h.distintas.has(k) }));
  });
  protected readonly conMensaje = computed(() => !!this.hecha()?.respuestas.some((x) => x.mensaje && x.valor));

  // Se abre en la regla, donde se ve paso a paso por qué respondió eso.
  protected ver(k: number): void {
    void this.router.navigate(['/reglas', this.codigo()], { queryParams: { caso: this.corrida.comoCaso(this.regla(), k) } });
  }

  protected mas(): void {
    this.cuantas.update((n) => n + PASO * 5);
  }
}
