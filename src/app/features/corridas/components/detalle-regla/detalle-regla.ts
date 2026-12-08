import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CampoValor } from '@features/reglas/components/campo-valor/campo-valor';
import { CasosService } from '@features/reglas/services/casos.service';
import { conMiles } from '@features/reglas/utils/valor.util';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ReglaCorrida } from '../../models/corrida.model';
import { CorridaHojaStore } from '../../services/corrida-hoja.store';

const PASO = 100;
const CHIPS = 8;
const TODAS = '';
const DISTINTAS = '\u0000distintas';

// Qué le respondió una regla a cada fila del archivo.
@Component({
  selector: 'app-detalle-regla',
  imports: [CampoValor, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block min-w-0 overflow-clip' },
  templateUrl: './detalle-regla.html',
})
export class DetalleRegla {
  protected readonly corrida = inject(CorridaHojaStore);
  private readonly casosService = inject(CasosService);
  private readonly router = inject(Router);

  readonly regla = input.required<ReglaCorrida>();

  protected readonly miles = (n: number) => conMiles(String(n));
  protected readonly codigo = computed(() => this.regla().codigo);
  protected readonly hecha = computed(() => this.corrida.hechas().get(this.codigo()));

  protected readonly vienen = computed(() => this.regla().pide.filter((d) => this.corrida.columnas()[d.id] >= 0));
  // Las que conviene que alguien mire: se reconocieron por parecido o las eligió la persona.
  protected readonly elegidas = computed(() => this.vienen().filter((d) => this.corrida.porElegir().has(d.id)));
  protected readonly noVienen = computed(() => this.regla().pide.filter((d) => !(this.corrida.columnas()[d.id] >= 0)));
  // De cuáles está buscando la columna.
  protected readonly buscando = signal<string[]>([]);

  protected readonly filtros = computed(() => {
    const h = this.hecha();
    if (!h) return [];
    const l = [{ id: TODAS, t: 'Todas', n: this.corrida.filas().length }];
    if (h.distintas.size) l.push({ id: DISTINTAS, t: 'Distintas al archivo', n: h.distintas.size });
    // Con muchos números distintos, filtrar por uno no ayuda.
    if (h.resumen.length > 1 && !h.total) l.push(...h.resumen.slice(0, CHIPS).map((x) => ({ id: x.texto, t: x.texto, n: x.n })));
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

  protected opciones(dato: string): OpcionSelector[] {
    const deOtro = new Set(Object.entries(this.corrida.columnas()).flatMap(([id, k]) => (id === dato ? [] : [k])));
    return this.corrida.titulos().flatMap((t, k) => (t && !deOtro.has(k) ? [{ valor: String(k), etiqueta: t }] : []));
  }

  protected buscar(dato: string): void {
    this.buscando.update((l) => [...l, dato]);
  }

  protected elegir(dato: string, columna: string): void {
    this.buscando.update((l) => l.filter((x) => x !== dato));
    this.corrida.elegirColumna(dato, columna ? Number(columna) : -1);
  }

  protected nombre(fila: string[], k: number): string {
    return fila[this.corrida.caso()] || `Fila ${k + 1}`;
  }

  // Se abre en la regla, donde se ve paso a paso por qué respondió eso.
  protected ver(fila: string[], k: number): void {
    const { id } = this.casosService.conDatos(this.codigo(), this.corrida.datosDe(this.regla(), fila), this.nombre(fila, k));
    void this.router.navigate(['/reglas', this.codigo()], { queryParams: { caso: id } });
  }

  protected mas(): void {
    this.cuantas.update((n) => n + PASO * 5);
  }
}
