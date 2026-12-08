import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { ExportadorService } from '@core/exportar/exportador.service';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { cargaInicial } from '../../utils/carga-inicial.util';
import { Icono } from '../icono/icono';
import { OpcionSelector } from '../selector/opcion-selector.model';
import { Selector } from '../selector/selector';
import { Columna } from './columna.model';

let secuenciaTabla = 0;

@Component({
  selector: 'app-tabla',
  imports: [DecimalPipe, Icono, NgTemplateOutlet, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pag-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
      min-width: 2rem;
      height: 2rem;
      padding: 0 0.5rem;
      border: 1px solid transparent;
      border-radius: 0.5rem;
      color: var(--color-tinta-2);
      font-size: 13px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      transition:
        background-color 160ms,
        border-color 160ms,
        color 160ms;
    }
    .pag-btn:hover:not(:disabled):not([aria-current]) {
      background: var(--color-slate-100);
      color: var(--color-tinta);
    }
    .pag-btn:focus-visible {
      outline: 2px solid var(--color-marca-600);
      outline-offset: 2px;
    }
    .pag-btn:disabled {
      color: var(--color-slate-300);
      cursor: not-allowed;
    }
    .pag-btn[aria-current] {
      border-color: var(--color-linea);
      background: #fff;
      color: var(--color-tinta);
      font-weight: 600;
      box-shadow: 0 1px 2px rgb(15 23 42 / 0.07);
    }
    .pag-btn[aria-pressed='true'] {
      background: #fff;
      color: var(--color-tinta);
      font-weight: 600;
      box-shadow: 0 1px 2px rgb(15 23 42 / 0.07);
    }
  `,
  templateUrl: './tabla.html',
})
export class Tabla<T> implements OnInit {
  private readonly interfazService = inject(InterfazService);
  private readonly exportadorService = inject(ExportadorService);

  readonly filas = input.required<T[]>();
  readonly columnas = input.required<Columna<T>[]>();
  readonly idFila = input.required<(f: T) => string>();
  readonly acciones = input<((f: T) => ItemMenu[]) | null>(null);
  readonly buscador = input('Buscar');
  readonly vacio = input('No hay datos para mostrar.');
  readonly porPagina = input(10);
  readonly ordenInicial = input<string | null>(null);
  readonly descendente = input(false);
  readonly exportar = input<string | null>('');
  readonly accion = output<{ id: string; fila: T }>();
  readonly abrir = output<T>();

  protected readonly listo = cargaInicial(360);
  protected readonly texto = signal('');
  protected readonly pagina = signal(0);
  protected readonly abierta = signal<string | null>(null);
  protected readonly expandidas = signal<ReadonlySet<string>>(new Set());
  protected readonly ordenCol = signal<string | null>(null);
  protected readonly ordenAsc = signal(true);
  protected readonly hayAcciones = computed(() => !!this.acciones());
  protected readonly uid = `tabla-${++secuenciaTabla}`;
  protected readonly opcionesOrden = computed<OpcionSelector[]>(() =>
    this.columnas()
      .filter((c) => c.titulo)
      .map((c) => ({ valor: c.id, etiqueta: c.titulo })),
  );
  protected readonly TAMANOS = computed(() => [...new Set([10, 25, 50, this.porPagina()])].sort((a, b) => a - b));
  protected readonly nombreExport = computed(() => {
    const e = this.exportar();
    if (e === null || (!e && !this.buscador())) return '';
    return e || this.interfazService.titulo() || 'Tabla';
  });
  protected readonly ocultasMovil = computed(() => this.columnas().filter((c, i) => i > 0 && !c.movil));
  protected readonly filtradas = computed(() => {
    const t = this.texto().trim().toLowerCase();
    let l = this.filas();
    if (t) l = l.filter((f) => this.columnas().some((c) => `${c.valor(f)} ${c.sub?.(f) ?? ''}`.toLowerCase().includes(t)));
    const col = this.columnas().find((c) => c.id === this.ordenCol());
    if (col) {
      const k = col.orden ?? col.valor;
      l = [...l].sort((a, b) => {
        const x = k(a);
        const y = k(b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
        return this.ordenAsc() ? r : -r;
      });
    }
    return l;
  });
  protected readonly tamPagina = signal(10);
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.filtradas().length / this.tamPagina())));
  protected readonly paginaReal = computed(() => Math.min(this.pagina(), this.paginas() - 1));
  protected readonly visibles = computed(() => {
    const p = this.paginaReal();
    return this.filtradas().slice(p * this.tamPagina(), (p + 1) * this.tamPagina());
  });
  protected readonly desde = computed(() => (this.filtradas().length ? this.paginaReal() * this.tamPagina() + 1 : 0));
  protected readonly hasta = computed(() => Math.min(this.filtradas().length, (this.paginaReal() + 1) * this.tamPagina()));
  protected readonly numeros = computed<(number | null)[]>(() => {
    const total = this.paginas();
    const p = this.paginaReal();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);
    const ini = Math.max(1, Math.min(p - 1, total - 4));
    const fin = Math.min(total - 2, Math.max(p + 1, 3));
    const medio = Array.from({ length: fin - ini + 1 }, (_, i) => ini + i);
    return [0, ...(ini > 1 ? [null] : []), ...medio, ...(fin < total - 2 ? [null] : []), total - 1];
  });

  ngOnInit(): void {
    this.tamPagina.set(this.porPagina());
    if (!this.ordenInicial()) return;
    this.ordenCol.set(this.ordenInicial());
    this.ordenAsc.set(!this.descendente());
  }

  protected ir(n: number): void {
    this.pagina.set(Math.max(0, Math.min(n, this.paginas() - 1)));
  }

  protected cambiarTam(n: number): void {
    const primera = this.paginaReal() * this.tamPagina();
    this.tamPagina.set(n);
    this.pagina.set(Math.floor(primera / n));
  }

  protected menuExportar(e: MouseEvent): void {
    e.stopPropagation();
    const n = this.filtradas().length;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: ItemMenu[] = [
      { id: 'csv', etiqueta: 'Descargar para Excel (CSV)', icono: 'descargar' },
      { id: 'copiar', etiqueta: 'Copiar al portapapeles', icono: 'copiar' },
    ];
    this.interfazService.abrirMenu(
      r.right,
      r.bottom + 4,
      items,
      (id) => this.exportarComo(id === 'copiar' ? 'copiar' : 'csv'),
      `${n} ${n === 1 ? 'fila' : 'filas'}${this.texto().trim() ? ' (con tu búsqueda)' : ''}`,
      e.currentTarget as HTMLElement,
    );
  }

  private exportarComo(forma: 'csv' | 'copiar'): void {
    const cols = this.columnas();
    const encabezados = cols.map((c) => c.titulo);
    const filas = this.filtradas().map((f) =>
      cols.map((c) => c.exporta?.(f) ?? ([c.valor(f), c.sub?.(f)].filter((x) => x && x !== '—').join(' · ') || c.valor(f))),
    );
    const nombre = this.nombreExport();
    if (forma === 'csv') this.exportadorService.csv(nombre, encabezados, filas);
    else void this.exportadorService.copiar(nombre, encabezados, filas);
  }

  protected ordenar(id: string): void {
    if (this.ordenCol() === id) this.ordenAsc.update((v) => !v);
    else {
      this.ordenCol.set(id);
      this.ordenAsc.set(true);
    }
  }

  protected alternarEtiquetas(e: Event, f: T): void {
    e.stopPropagation();
    const id = this.idFila()(f);
    this.expandidas.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  protected alternar(e: Event, f: T): void {
    e.stopPropagation();
    const id = this.idFila()(f);
    this.abierta.set(this.abierta() === id ? null : id);
  }

  private abrirMenu(x: number, y: number, f: T, origen: HTMLElement | null): void {
    const items = this.acciones()?.(f) ?? [];
    if (!items.length) return;
    this.interfazService.abrirMenu(x, y, items, (id) => this.accion.emit({ id, fila: f }), this.columnas()[0].valor(f), origen);
  }

  protected menuBoton(e: MouseEvent, f: T): void {
    e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.abrirMenu(r.right, r.bottom + 4, f, e.currentTarget as HTMLElement);
  }

  protected menuContextual(e: MouseEvent, f: T): void {
    if (!this.hayAcciones()) return;
    e.preventDefault();
    this.abrirMenu(e.clientX, e.clientY, f, e.currentTarget as HTMLElement);
  }

  protected menuTeclado(e: Event, f: T): void {
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.abrirMenu(r.left + 40, r.bottom, f, e.currentTarget as HTMLElement);
  }
}
