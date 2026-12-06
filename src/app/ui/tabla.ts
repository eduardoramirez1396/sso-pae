import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { OpcionSelector, Selector } from './selector';
import { NgTemplateOutlet } from '@angular/common';
import { Icono } from './icono';
import { Interfaz, ItemMenu } from '../nucleo/ui-estado';
import { Tono } from '../nucleo/modelo';
import { Exportador } from '../nucleo/exportar';
import { cargaInicial } from './carga';

export interface Columna<T> {
  id: string;
  titulo: string;
  valor: (f: T) => string;
  sub?: (f: T) => string;
  tono?: (f: T) => Tono | null;
  /** Se ve en móvil (máximo 3 columnas visibles; el resto va en el desplegable). */
  movil?: boolean;
  mono?: boolean;
  orden?: (f: T) => number | string;
  /** Muestra la celda como etiquetas. Se ven las primeras 3; el resto se abre en la misma fila con +N más. */
  etiquetas?: (f: T) => { t: string; sub?: string }[];
}

/**
 * Tabla reutilizable: búsqueda, orden, paginación, primera columna y columna de acciones fijas,
 * en móvil se reduce a 3 columnas con fila desplegable, menú ⋮ y clic derecho sobre la fila.
 */
let secuenciaTabla = 0;

@Component({
  selector: 'app-tabla',
  imports: [Icono, NgTemplateOutlet, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pag-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: .25rem; min-width: 2rem; height: 2rem; padding: 0 .5rem;
      border: 1px solid transparent; border-radius: .5rem; color: var(--color-tinta-2); font-size: 13px; font-weight: 500;
      font-variant-numeric: tabular-nums; transition: background-color 160ms, border-color 160ms, color 160ms;
    }
    .pag-btn:hover:not(:disabled):not([aria-current]) { background: var(--color-slate-100); color: var(--color-tinta); }
    .pag-btn:focus-visible { outline: 2px solid var(--color-marca-600); outline-offset: 2px; }
    .pag-btn:disabled { color: var(--color-slate-300); cursor: not-allowed; }
    .pag-btn[aria-current] { border-color: var(--color-linea); background: #fff; color: var(--color-tinta); font-weight: 600; box-shadow: 0 1px 2px rgb(15 23 42 / .07); }
    .pag-btn[aria-pressed='true'] { background: #fff; color: var(--color-tinta); font-weight: 600; box-shadow: 0 1px 2px rgb(15 23 42 / .07); }
  `,
  template: `
    <div class="tarjeta overflow-hidden">
      @if (buscador() || nombreExport()) {
        <div class="flex flex-wrap items-center gap-2 border-b border-linea p-3">
          @if (buscador()) {
            <label class="relative min-w-0 flex-1">
              <span class="solo-lector">Buscar</span>
              <app-icono n="buscar" [tam]="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
              <input class="campo pl-9" type="search" [placeholder]="buscador()" [value]="texto()" (input)="texto.set($any($event.target).value); pagina.set(0)" />
            </label>
          }
          <ng-content select="[filtros]" />
          <div class="flex items-center gap-1 md:hidden">
            <app-selector class="w-40" [compacto]="true" [opciones]="opcionesOrden()" placeholder="Ordenar" etiqueta="Ordenar la lista" [valor]="ordenCol() ?? ''" (valorChange)="ordenCol.set($event || null)" />
            @if (ordenCol()) {
              <button type="button" class="btn-icono size-9" (click)="ordenAsc.set(!ordenAsc())" [attr.aria-label]="ordenAsc() ? 'Orden de menor a mayor. Cambiar' : 'Orden de mayor a menor. Cambiar'">
                <app-icono [n]="ordenAsc() ? 'chevron-arriba' : 'chevron-abajo'" [tam]="16" />
              </button>
            }
          </div>
          <span class="ml-auto text-[12.5px] text-tenue num">{{ filtradas().length }} {{ filtradas().length === 1 ? 'resultado' : 'resultados' }}</span>
          @if (nombreExport()) {
            <button type="button" class="btn btn-sm" aria-haspopup="menu" [disabled]="!filtradas().length" (click)="menuExportar($event)" [title]="'Exportar ' + filtradas().length + ' filas'">
              <app-icono n="descargar" [tam]="15" /><span class="max-sm:hidden">Exportar</span>
            </button>
          }
        </div>
      }
      <div class="overflow-x-auto">
        <table class="w-full border-separate border-spacing-0 text-left text-[13.5px]">
          <thead>
            <tr class="bg-slate-50/80">
              <th class="w-8 border-b border-linea md:hidden" aria-label="Desplegar"></th>
              @for (c of columnas(); track c.id; let primera = $first) {
                <th scope="col" class="border-b border-linea px-3 py-2.5 text-[12px] font-semibold whitespace-nowrap text-tenue" [class.hidden]="!c.movil && !primera" [class.md:table-cell]="!c.movil && !primera" [class.sticky]="primera" [class.left-0]="primera" [class.z-10]="primera" [class.bg-slate-50]="primera">
                  <button type="button" class="inline-flex items-center gap-1 hover:text-tinta" (click)="ordenar(c.id)" [attr.aria-sort]="ordenCol() === c.id ? (ordenAsc() ? 'ascending' : 'descending') : null" [title]="'Ordenar por ' + c.titulo">
                    {{ c.titulo }}
                    <app-icono [n]="ordenCol() === c.id && !ordenAsc() ? 'chevron-abajo' : 'chevron-arriba'" [tam]="13" [class.opacity-25]="ordenCol() !== c.id" />
                  </button>
                </th>
              }
              @if (hayAcciones()) {
                <th scope="col" class="sticky right-0 z-10 w-12 border-b border-l border-linea bg-slate-50 px-2 py-2.5 text-center text-[12px] font-semibold text-tenue">
                  <span class="solo-lector">Acciones</span><app-icono n="puntos" [tam]="14" />
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @if (!listo()) {
              @for (i of [0, 1, 2, 3, 4]; track i) {
                <tr>
                  <td [attr.colspan]="columnas().length + 2" class="border-b border-linea px-4 py-3.5">
                    <div class="flex items-center gap-3">
                      <span class="brillo size-7 shrink-0 rounded-full"></span>
                      <span class="brillo block h-3 rounded" [style.width.%]="30 + ((i * 13) % 25)"></span>
                      <span class="brillo ml-auto hidden h-3 w-1/5 rounded md:block"></span>
                      <span class="brillo hidden h-5 w-16 rounded-full md:block"></span>
                    </div>
                  </td>
                </tr>
              }
            } @else {
            @for (f of visibles(); track idFila()(f)) {
              <tr class="group cursor-pointer transition-colors hover:bg-marca-50/50 focus-within:bg-marca-50/50" tabindex="0" (click)="abrir.emit(f)" (keydown.enter)="abrir.emit(f)" (contextmenu)="menuContextual($event, f)" (keydown.shift.f10)="menuTeclado($event, f)" [attr.aria-label]="columnas()[0].valor(f)">
                <td class="border-b border-linea px-1 md:hidden">
                  <button type="button" class="btn-icono size-8" [attr.aria-expanded]="abierta() === idFila()(f)" aria-label="Ver más datos" (click)="alternar($event, f)">
                    <app-icono [n]="abierta() === idFila()(f) ? 'chevron-arriba' : 'chevron-abajo'" [tam]="16" />
                  </button>
                </td>
                @for (c of columnas(); track c.id; let primera = $first) {
                  <td class="border-b border-linea px-3 py-2.5 align-middle" [class.hidden]="!c.movil && !primera" [class.md:table-cell]="!c.movil && !primera" [class.sticky]="primera" [class.left-0]="primera" [class.bg-white]="primera" [class.group-hover:bg-marca-50]="primera" [class.max-w-[46vw]]="primera">
                    <ng-container *ngTemplateOutlet="celda; context: { $implicit: c, f: f, primera: primera }" />
                  </td>
                }
                @if (hayAcciones()) {
                  <td class="sticky right-0 border-b border-l border-linea bg-white px-1 py-1 text-center group-hover:bg-marca-50">
                    <button type="button" class="btn-icono size-9" [attr.aria-label]="'Acciones para ' + columnas()[0].valor(f)" aria-haspopup="menu" (click)="menuBoton($event, f)">
                      <app-icono n="puntos" [tam]="16" />
                    </button>
                  </td>
                }
              </tr>
              @if (abierta() === idFila()(f)) {
                <tr class="md:hidden">
                  <td [attr.colspan]="columnas().length + 2" class="border-b border-linea bg-slate-50/70 px-4 py-3">
                    <dl class="grid grid-cols-1 gap-2 text-[13px]">
                      @for (c of ocultasMovil(); track c.id) {
                        <div class="flex justify-between gap-3"><dt class="text-tenue">{{ c.titulo }}</dt><dd class="text-right font-medium" [class.mono]="c.mono">{{ c.valor(f) }}</dd></div>
                      }
                    </dl>
                  </td>
                </tr>
              }
            } @empty {
              <tr>
                <td [attr.colspan]="columnas().length + 2" class="px-4 py-10 text-center text-tenue">{{ vacio() }}</td>
              </tr>
            }
            }
          </tbody>
        </table>
      </div>
      @if (listo() && filtradas().length) {
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-linea bg-white px-4 py-2.5 text-[13px]">
          <p class="text-tenue num" aria-live="polite">
            <span class="font-medium text-tinta">{{ desde() }}–{{ hasta() }}</span> de <span class="font-medium text-tinta">{{ filtradas().length }}</span>
          </p>
          <div class="flex items-center gap-6 max-sm:w-full max-sm:justify-between">
            @if (filtradas().length > 10) {
              <div class="flex items-center gap-2 text-tenue max-sm:hidden">
                <span id="filas-{{ uid }}">Filas por página</span>
                <div class="flex gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" [attr.aria-labelledby]="'filas-' + uid">
                  @for (n of TAMANOS(); track n) {
                    <button type="button" class="pag-btn !h-7 !min-w-8" [attr.aria-pressed]="tamPagina() === n" (click)="cambiarTam(n)">{{ n }}</button>
                  }
                </div>
              </div>
            }
            @if (paginas() > 1) {
              <!-- Escritorio: anterior · números · siguiente -->
              <nav class="items-center gap-0.5 max-sm:hidden sm:flex" aria-label="Paginación">
                <button type="button" class="pag-btn pr-2.5" [disabled]="paginaReal() === 0" (click)="ir(paginaReal() - 1)"><app-icono n="chevron-izq" [tam]="15" /> Anterior</button>
                @for (n of numeros(); track $index) {
                  @if (n === null) {
                    <span class="inline-flex w-8 justify-center text-tenue" aria-hidden="true">…</span>
                  } @else {
                    <button type="button" class="pag-btn" [attr.aria-current]="n === paginaReal() ? 'page' : null" [attr.aria-label]="'Página ' + (n + 1)" (click)="ir(n)">{{ n + 1 }}</button>
                  }
                }
                <button type="button" class="pag-btn pl-2.5" [disabled]="paginaReal() >= paginas() - 1" (click)="ir(paginaReal() + 1)">Siguiente <app-icono n="chevron-der" [tam]="15" /></button>
              </nav>
              <!-- Móvil -->
              <nav class="flex w-full items-center justify-between sm:hidden" aria-label="Paginación">
                <button type="button" class="pag-btn" aria-label="Página anterior" [disabled]="paginaReal() === 0" (click)="ir(paginaReal() - 1)"><app-icono n="chevron-izq" [tam]="15" /> Anterior</button>
                <span class="text-tenue num">{{ paginaReal() + 1 }} / {{ paginas() }}</span>
                <button type="button" class="pag-btn" aria-label="Página siguiente" [disabled]="paginaReal() >= paginas() - 1" (click)="ir(paginaReal() + 1)">Siguiente <app-icono n="chevron-der" [tam]="15" /></button>
              </nav>
            }
          </div>
        </div>
      }
    </div>

    <ng-template #celda let-c let-f="f" let-primera="primera">
      @if (c.etiquetas) {
        @let l = c.etiquetas(f);
        @let todas = expandidas().has(idFila()(f));
        <span class="flex flex-wrap items-center gap-1.5 py-0.5">
          @for (x of todas ? l : l.slice(0, 3); track $index) {
            <span class="inline-flex max-w-full items-center gap-1 truncate rounded-md border border-linea bg-slate-50 px-2 py-0.5 text-[12.5px] text-tinta">{{ x.t }}@if (x.sub) {<span class="text-tenue">· {{ x.sub }}</span>}</span>
          }
          @if (l.length > 3) {
            <button type="button" class="rounded-md px-1.5 py-0.5 text-[12.5px] font-medium text-marca-700 hover:bg-marca-50 focus-visible:outline-2 focus-visible:outline-marca-600" [attr.aria-expanded]="todas" (click)="alternarEtiquetas($event, f)">{{ todas ? 'Ver menos' : '+' + (l.length - 3) + ' más' }}</button>
          }
        </span>
      } @else if (c.tono && c.tono(f); as t) {
        <span [class]="'i-' + t">{{ c.valor(f) }}</span>
      } @else {
        <span class="block truncate" [class.font-medium]="primera" [class.text-tinta]="primera" [class.mono]="c.mono">{{ c.valor(f) }}</span>
      }
      @if (c.sub) {
        <span class="block truncate text-[12px] text-tenue">{{ c.sub(f) }}</span>
      }
    </ng-template>
  `,
})
export class Tabla<T> {
  private readonly ui = inject(Interfaz);
  private readonly exportador = inject(Exportador);
  readonly filas = input.required<T[]>();
  readonly columnas = input.required<Columna<T>[]>();
  readonly idFila = input.required<(f: T) => string>();
  readonly acciones = input<((f: T) => ItemMenu[]) | null>(null);
  readonly buscador = input('Buscar');
  readonly vacio = input('No hay datos para mostrar.');
  readonly porPagina = input(10);
  readonly ordenInicial = input<string | null>(null);
  readonly descendente = input(false);
  /** Nombre para exportar. Vacío: el título de la página. null: sin botón Exportar. */
  readonly exportar = input<string | null>('');
  /** Primera carga simulada: filas con brillo mientras llega la respuesta. */
  protected readonly listo = cargaInicial(360);
  readonly accion = output<{ id: string; fila: T }>();
  readonly abrir = output<T>();

  protected readonly texto = signal('');
  protected readonly pagina = signal(0);
  protected readonly abierta = signal<string | null>(null);
  /** Filas con todas sus etiquetas a la vista. */
  protected readonly expandidas = signal<ReadonlySet<string>>(new Set());
  protected readonly ordenCol = signal<string | null>(null);
  protected readonly ordenAsc = signal(true);

  protected readonly hayAcciones = computed(() => !!this.acciones());
  protected readonly uid = `tabla-${++secuenciaTabla}`;
  protected readonly opcionesOrden = computed<OpcionSelector[]>(() => this.columnas().filter((c) => c.titulo).map((c) => ({ valor: c.id, etiqueta: c.titulo })));
  /** 10 · 25 · 50, más el tamaño propio de la tabla si es otro (p. ej. 15). */
  protected readonly TAMANOS = computed(() => [...new Set([10, 25, 50, this.porPagina()])].sort((a, b) => a - b));
  /** Sin buscador (tablas pequeñas dentro de una ficha) no se ofrece exportar, salvo que se pida con un nombre. */
  protected readonly nombreExport = computed(() => {
    const e = this.exportar();
    if (e === null || (!e && !this.buscador())) return '';
    return e || this.ui.titulo() || 'Tabla';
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
  /** Páginas a mostrar; null es …. Siempre la primera y la última, y dos vecinas de la actual. */
  protected readonly numeros = computed<(number | null)[]>(() => {
    const total = this.paginas();
    const p = this.paginaReal();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);
    const ini = Math.max(1, Math.min(p - 1, total - 4));
    const fin = Math.min(total - 2, Math.max(p + 1, 3));
    const medio = Array.from({ length: fin - ini + 1 }, (_, i) => ini + i);
    return [0, ...(ini > 1 ? [null] : []), ...medio, ...(fin < total - 2 ? [null] : []), total - 1];
  });

  constructor() {
    queueMicrotask(() => {
      this.tamPagina.set(this.porPagina());
      if (this.ordenInicial()) {
        this.ordenCol.set(this.ordenInicial());
        this.ordenAsc.set(!this.descendente());
      }
    });
  }

  protected ir(n: number): void {
    this.pagina.set(Math.max(0, Math.min(n, this.paginas() - 1)));
  }

  protected cambiarTam(n: number): void {
    const primera = this.paginaReal() * this.tamPagina();
    this.tamPagina.set(n);
    this.pagina.set(Math.floor(primera / n)); // se queda en la página que contiene la primera fila que veías
  }

  protected menuExportar(e: MouseEvent): void {
    e.stopPropagation();
    const n = this.filtradas().length;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const items: ItemMenu[] = [
      { id: 'csv', etiqueta: 'Descargar para Excel (CSV)', icono: 'descargar' },
      { id: 'copiar', etiqueta: 'Copiar al portapapeles', icono: 'copiar' },
    ];
    this.ui.abrirMenu(r.right, r.bottom + 4, items, (id) => this.exportarComo(id === 'copiar' ? 'copiar' : 'csv'), `${n} ${n === 1 ? 'fila' : 'filas'}${this.texto().trim() ? ' (con tu búsqueda)' : ''}`, e.currentTarget as HTMLElement);
  }

  /** Exporta todas las filas filtradas (no solo la página), con todas las columnas. */
  private exportarComo(forma: 'csv' | 'copiar'): void {
    const cols = this.columnas();
    const encabezados = cols.map((c) => c.titulo);
    const filas = this.filtradas().map((f) => cols.map((c) => [c.valor(f), c.sub?.(f)].filter((x) => x && x !== '—').join(' · ') || c.valor(f)));
    const nombre = this.nombreExport();
    if (forma === 'csv') this.exportador.csv(nombre, encabezados, filas);
    else void this.exportador.copiar(nombre, encabezados, filas);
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
    this.ui.abrirMenu(x, y, items, (id) => this.accion.emit({ id, fila: f }), this.columnas()[0].valor(f), origen);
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
