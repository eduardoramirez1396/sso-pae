import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { NuevaSituacion } from '@features/situaciones/components/nueva-situacion/nueva-situacion';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { OPERADORES, operadoresConOtro, operadoresDe } from '../../data/tipos-dato.data';
import { Dato } from '../../models/dato.model';
import { Condicion, Operador } from '../../models/regla.model';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { CampoValor } from '../campo-valor/campo-valor';
import { NuevoDato } from '../nuevo-dato/nuevo-dato';

const OTRO = 'otro:';

@Component({
  selector: 'app-condicion-regla',
  imports: [CampoValor, Icono, NuevaSituacion, NuevoDato, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './condicion-regla.html',
})
export class CondicionRegla {
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);
  private readonly editor = inject(EditorReglaStore);
  protected readonly opcionesService = inject(OpcionesReglaService);

  readonly condicion = input.required<Condicion>();
  readonly union = input.required<'y' | 'o'>();
  readonly primera = input(false);
  readonly error = input('');
  readonly unica = input(false);
  // Se acaba de soltar aquí: se sigue por su valor.
  readonly reciente = input(false);
  readonly corrigiendo = model(false);
  readonly cambio = output<Partial<Condicion>>();
  readonly alternar = output<void>();
  readonly quitar = output<void>();

  protected readonly creando = signal<string | null>(null);
  protected readonly otra = signal('');
  protected readonly dato = computed(() => this.editor.buscar()(this.condicion().dato));
  // Cada comparación se puede hacer con un valor escrito o con otro dato.
  protected readonly operadores = computed<OpcionSelector[]>(() => {
    const d = this.dato();
    if (!d) return [];
    const otros = d.origen === 'situacion' ? [] : operadoresConOtro(d);
    return [
      ...operadoresDe(d).map((o) => ({ valor: o.op, etiqueta: o.t, ...(otros.length ? { grupo: 'Con un valor' } : {}) })),
      ...otros.map((o) => ({ valor: `${OTRO}${o.op}`, etiqueta: `${o.t} otro dato`, grupo: 'Con otro dato' })),
    ];
  });
  protected readonly operador = computed(() => (this.condicion().otro ? OTRO : '') + this.condicion().op);
  protected readonly opciones = computed<OpcionSelector[]>(() => (this.dato()?.opciones ?? []).map((o) => ({ valor: o, etiqueta: o })));
  protected readonly comparables = computed<OpcionSelector[]>(() => {
    const d = this.dato();
    return d ? this.opcionesService.para((x) => x.id !== d.id && x.tipo === d.tipo && !x.varias && x.origen !== 'situacion') : [];
  });
  protected readonly creaOpciones = computed(() => !this.dato()?.origen);
  // No se marca en rojo lo que todavía se está llenando por primera vez.
  protected readonly mostrarError = computed(() => !!this.error() && this.condicion().valores.some((v) => !!v));

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      if (!this.reciente()) return;
      el.classList.add('animar-aparecer');
      el.querySelector<HTMLElement>('[data-valor] input:not([readonly]), [data-valor] button')?.focus({ preventScroll: true });
    });
  }

  protected elegirDato(id: string): void {
    const d = this.editor.buscar()(id);
    const antes = this.dato();
    if (d && antes && d.tipo === antes.tipo && d.tipo !== 'lista') this.cambio.emit({ dato: id });
    else this.cambio.emit({ dato: id, op: d ? OPERADORES[d.tipo][0].op : 'igual', valores: [], otro: undefined });
  }

  protected creado(d: Dato): void {
    this.creando.set(null);
    this.elegirDato(d.id);
  }

  protected conOtra(nombre: string): void {
    this.otra.set('');
    this.cambio.emit({ valores: [...this.condicion().valores, nombre] });
  }

  protected corregido(d: Dato): void {
    this.corrigiendo.set(false);
    const op = OPERADORES[d.tipo].some((o) => o.op === this.condicion().op) ? this.condicion().op : OPERADORES[d.tipo][0].op;
    this.cambio.emit({ op, valores: d.tipo === 'lista' ? this.condicion().valores.filter((v) => d.opciones?.includes(v)) : [] });
  }

  protected elegirOperador(elegido: string): void {
    const c = this.condicion();
    const otro = elegido.startsWith(OTRO);
    const op = otro ? elegido.slice(OTRO.length) : elegido;
    if (otro || c.otro) return this.cambio.emit({ op: op as Operador, otro: otro || undefined, valores: otro && c.otro ? c.valores : [] });
    this.cambio.emit({
      op: op as Operador,
      valores: op === 'entre' ? [c.valores[0] ?? '', ''] : this.dato()?.tipo === 'lista' ? c.valores : c.valores.slice(0, 1),
    });
  }

  protected valor(i: number, v: string): void {
    const l = [...this.condicion().valores];
    l[i] = v;
    this.cambio.emit({ valores: Array.from(l, (x) => x ?? '') });
  }

  protected nuevaOpcion(o: string): void {
    const d = this.dato();
    if (!d) return;
    try {
      const creada = this.datosService.agregarOpcion(d.id, o);
      if (!this.condicion().valores.includes(creada)) this.cambio.emit({ valores: [...this.condicion().valores, creada] });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
