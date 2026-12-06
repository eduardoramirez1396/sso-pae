import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, model, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from './icono';

export interface OpcionSelector {
  valor: string;
  etiqueta: string;
  detalle?: string;
  grupo?: string;
  /** Se ve en la lista pero no se puede elegir: es el motivo, para que nadie piense que falta. */
  bloqueo?: string;
  /** Adónde ir para resolver el bloqueo (ruta con su consulta). */
  enlace?: { t: string; url: string };
}

let secuencia = 0;

/**
 * Selector con buscador. Uno o varios valores; con crear permite agregar lo que no está
 * en la lista desde el mismo selector. Teclado: ↑ ↓ para moverse, Enter para elegir, Esc para cerrar.
 */
@Component({
  selector: 'app-selector',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block', '(document:pointerdown)': 'fuera($event)' },
  template: `
    <div class="selector" [class.compacto]="compacto()" [class.abierto]="abierto()" [class.invalido]="invalido()" [class.apagado]="deshabilitado()" (click)="enfocar()">
      @if (multiple()) {
        @for (o of elegidas(); track o.valor) {
          <span class="chip-sel animar-aparecer">
            {{ o.etiqueta }}
            <button type="button" class="-mr-1 inline-flex size-4 items-center justify-center rounded-full hover:bg-marca-200" (click)="quitar(o.valor, $event)" [attr.aria-label]="'Quitar ' + o.etiqueta"><app-icono n="x" [tam]="11" /></button>
          </span>
        }
      } @else if (unica() && !abierto()) {
        <span class="pointer-events-none absolute inset-y-0 left-3 right-16 flex items-center gap-2 truncate">
          <span class="truncate">{{ unica()!.etiqueta }}</span>
          @if (unica()!.detalle) {
            <small class="truncate text-tenue">{{ unica()!.detalle }}</small>
          }
        </span>
      }
      <input
        #caja
        [id]="idCampo() || null"
        class="min-w-[7rem] flex-1 bg-transparent py-0.5 outline-none placeholder:text-slate-400"
        [class.opacity-0]="!multiple() && !!unica() && !abierto()"
        role="combobox"
        autocomplete="off"
        [attr.aria-expanded]="abierto()"
        [attr.aria-controls]="uid + '-lista'"
        [attr.aria-activedescendant]="abierto() ? uid + '-' + activa() : null"
        [attr.aria-invalid]="invalido() || null"
        [attr.aria-describedby]="descrito() || null"
        [attr.aria-label]="etiqueta() || null"
        [disabled]="deshabilitado()"
        [placeholder]="multiple() && elegidas().length ? '' : unica() ? '' : placeholder()"
        [value]="texto()"
        (focus)="abrir()"
        (input)="escribir($event)"
        (keydown)="tecla($event)"
      />
      <span class="absolute inset-y-0 right-2 flex items-center gap-0.5">
        @if (!multiple() && unica() && !deshabilitado() && !requerido()) {
          <button type="button" class="inline-flex size-6 items-center justify-center rounded-md text-tenue hover:bg-slate-100 hover:text-tinta" (click)="limpiar($event)" aria-label="Quitar selección"><app-icono n="x" [tam]="14" /></button>
        }
        <app-icono n="chevron-abajo" [tam]="16" class="pointer-events-none text-tenue transition-transform duration-300" [class.rotate-180]="abierto()" />
      </span>
    </div>

    @if (abierto()) {
      <ul [id]="uid + '-lista'" role="listbox" [attr.aria-multiselectable]="multiple() || null" class="lista-selector animar-aparecer" [class.hacia-arriba]="haciaArriba()" [style.max-height.px]="altoMax()" [style.left.px]="pos().left" [style.width.px]="pos().ancho" [style.top.px]="pos().arriba" [style.bottom.px]="pos().abajo">
        @for (g of grupos(); track g.nombre) {
          @if (g.nombre) {
            <li role="presentation" class="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-tenue uppercase">{{ g.nombre }}</li>
          }
          @for (o of g.opciones; track o.op.valor) {
            <li
              [id]="uid + '-' + o.i"
              role="option"
              class="opcion-selector"
              [class.activa]="o.i === activa()"
              [class.bloqueada]="!!o.op.bloqueo"
              [attr.aria-disabled]="o.op.bloqueo ? true : null"
              [attr.aria-selected]="esElegida(o.op.valor)"
              (mousedown)="$event.preventDefault()"
              (mouseenter)="activa.set(o.i)"
              (click)="elegir(o.op)"
            >
              <span class="inline-flex size-4 shrink-0 items-center justify-center rounded" [class]="esElegida(o.op.valor) ? 'bg-marca-600 text-white' : multiple() && !o.op.bloqueo ? 'border border-slate-300' : ''">
                @if (esElegida(o.op.valor)) {
                  <app-icono n="check" [tam]="11" />
                }
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate">
                  @for (p of partes(o.op.etiqueta); track $index) {
                    @if (p.m) {
                      <mark class="rounded bg-amber-100 px-px text-inherit">{{ p.t }}</mark>
                    } @else {
                      {{ p.t }}
                    }
                  }
                </span>
                @if (o.op.detalle) {
                  <small class="block truncate text-[11.5px] text-tenue">{{ o.op.detalle }}</small>
                }
                @if (o.op.bloqueo) {
                  <small class="block text-[11.5px] text-amber-800">{{ o.op.bloqueo }}</small>
                }
                @if (o.op.enlace; as e) {
                  <a class="mt-1 inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-marca-700 underline underline-offset-2 hover:text-marca-800" [routerLink]="e.url.split('?')[0]" [queryParams]="consultaDe(e.url)" (click)="$event.stopPropagation(); cerrar()">{{ e.t }} <app-icono n="chevron-der" [tam]="13" /></a>
                }
              </span>
            </li>
          }
        }
        @if (puedeCrear()) {
          <li [id]="uid + '-' + filtradas().length" role="option" class="opcion-selector crear" [class.activa]="activa() === filtradas().length" aria-selected="false" (mousedown)="$event.preventDefault()" (mouseenter)="activa.set(filtradas().length)" (click)="crearNueva()">
            <span class="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-marca-600 text-white"><app-icono n="mas" [tam]="14" /></span>
            <span class="min-w-0 flex-1 truncate">{{ verboCrear() }} {{ crear() }} <b>{{ texto().trim() }}</b></span>
            <kbd class="hidden rounded border border-marca-200 px-1 text-[10.5px] text-marca-700 sm:inline">Enter</kbd>
          </li>
        }
        @if (puedeAgregar()) {
          <li [id]="uid + '-' + filtradas().length" role="option" class="opcion-selector crear" [class.activa]="activa() === filtradas().length" aria-selected="false" (mousedown)="$event.preventDefault()" (mouseenter)="activa.set(filtradas().length)" (click)="agregarNuevo()">
            <span class="inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-marca-600 text-white"><app-icono n="usuario-mas" [tam]="14" /></span>
            <span class="min-w-0 flex-1"><span class="block truncate">{{ filtradas().length ? '¿No es ninguno? ' : 'No está. ' }}Registrar a <b>{{ texto().trim() }}</b></span><small class="block truncate text-[11.5px] text-tenue">{{ agregar() }}</small></span>
            <kbd class="hidden rounded border border-marca-200 px-1 text-[10.5px] text-marca-700 sm:inline">Enter</kbd>
          </li>
        }
        @if (!filtradas().length && !puedeCrear() && !puedeAgregar()) {
          <li class="px-3 py-5 text-center text-[13px] text-tenue">{{ crear() ? 'Escribe el ' + crear() : agregar() ? 'Nadie todavía. Escribe el nombre para registrarlo.' : 'Sin resultados' }}</li>
        }
      </ul>
    }
  `,
})
export class Selector {
  private readonly host = inject(ElementRef<HTMLElement>);
  constructor() {
    inject(DestroyRef).onDestroy(() => this.escuchar(false));
  }
  private escuchar(si: boolean): void {
    const f = si ? 'addEventListener' : 'removeEventListener';
    document[f]('scroll', this.alMover, true);
    window[f]('resize', this.alRedimensionar);
  }
  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  protected readonly uid = `sel-${++secuencia}`;

  readonly opciones = input.required<OpcionSelector[]>();
  readonly multiple = input(false);
  readonly placeholder = input('Buscar…');
  /** Si tiene texto (acción, perfil…), se puede crear lo que no está en la lista. */
  readonly crear = input<string | null>(null);
  /** Palabra del botón para agregar lo escrito: Crear, Usar… */
  readonly verboCrear = input('Crear');
  /** Lo nuevo lo guarda quien usa el selector y fija el valor (no se elige el texto escrito). */
  readonly creaFuera = input(false);
  /** Más bajo, para barras de filtros. */
  readonly compacto = input(false);
  /** Siempre lleva un valor: sin la x para quitarlo. */
  readonly requerido = input(false);
  readonly invalido = input(false);
  readonly deshabilitado = input(false);
  readonly idCampo = input<string>('');
  readonly descrito = input<string>('');
  /** Nombre para lectores de pantalla cuando no hay una etiqueta visible. */
  readonly etiqueta = input('');
  readonly valor = model<string>('');
  readonly valores = model<string[]>([]);
  readonly creado = output<string>();
  /** Si tiene texto, cuando no se encuentra a alguien se ofrece registrarlo (en otra pantalla). Es la ayuda bajo la opción. */
  readonly agregar = input<string | null>(null);
  readonly agregado = output<string>();

  protected readonly abierto = signal(false);
  /** Si abajo no hay espacio, la lista se abre hacia arriba y su alto se ajusta a lo que se ve. */
  protected readonly haciaArriba = signal(false);
  protected readonly altoMax = signal(288);
  /** Posición en pantalla de la lista: se mide al abrir y se recalcula al desplazar o cambiar el tamaño. */
  protected readonly pos = signal<{ left: number; ancho: number; arriba: number | null; abajo: number | null }>({ left: 0, ancho: 0, arriba: 0, abajo: null });
  private readonly alMover = (e: Event) => {
    // El desplazamiento dentro de la propia lista no la mueve.
    if (e.target instanceof Node && this.host.nativeElement.querySelector('.lista-selector')?.contains(e.target)) return;
    this.ubicar();
  };
  private readonly alRedimensionar = () => this.ubicar();
  protected readonly texto = signal('');
  protected readonly activa = signal(0);
  private readonly extras = signal<OpcionSelector[]>([]);

  private readonly todas = computed(() => {
    const base = this.opciones();
    return [...base, ...this.extras().filter((e) => !base.some((b) => b.valor === e.valor))];
  });
  /** Lo elegido; si se escribió a mano (con crear), se muestra tal cual aunque no esté en la lista. */
  protected readonly unica = computed(() => this.todas().find((o) => o.valor === this.valor()) ?? (this.valor() && this.crear() ? { valor: this.valor(), etiqueta: this.valor() } : undefined));
  protected readonly elegidas = computed(() => this.valores().map((v) => this.todas().find((o) => o.valor === v) ?? { valor: v, etiqueta: v }));
  private readonly normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  protected readonly filtradas = computed(() => {
    const t = this.normal(this.texto().trim());
    return this.todas().filter((o) => !t || this.normal(o.etiqueta).includes(t) || this.normal(o.detalle ?? '').includes(t) || this.normal(o.valor).includes(t));
  });
  protected readonly grupos = computed(() => {
    const mapa = new Map<string, { op: OpcionSelector; i: number }[]>();
    this.filtradas().forEach((op, i) => {
      const g = op.grupo ?? '';
      mapa.set(g, [...(mapa.get(g) ?? []), { op, i }]);
    });
    return [...mapa.entries()].map(([nombre, opciones]) => ({ nombre, opciones }));
  });
  protected readonly puedeCrear = computed(() => {
    const t = this.texto().trim();
    return !!this.crear() && t.length >= 2 && !this.todas().some((o) => this.normal(o.etiqueta) === this.normal(t));
  });

  protected readonly puedeAgregar = computed(() => {
    const t = this.texto().trim();
    return !!this.agregar() && !this.crear() && t.length >= 2 && !this.todas().some((o) => this.normal(o.etiqueta) === this.normal(t));
  });

  protected partes(etiqueta: string): { t: string; m: boolean }[] {
    const t = this.texto().trim();
    if (!t) return [{ t: etiqueta, m: false }];
    const i = this.normal(etiqueta).indexOf(this.normal(t));
    if (i < 0) return [{ t: etiqueta, m: false }];
    return [
      { t: etiqueta.slice(0, i), m: false },
      { t: etiqueta.slice(i, i + t.length), m: true },
      { t: etiqueta.slice(i + t.length), m: false },
    ].filter((p) => p.t);
  }
  protected consultaDe(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
  protected esElegida(v: string): boolean {
    return this.multiple() ? this.valores().includes(v) : this.valor() === v;
  }

  protected enfocar(): void {
    if (!this.deshabilitado()) this.caja().nativeElement.focus();
  }
  protected abrir(): void {
    if (this.deshabilitado()) return;
    this.ubicar();
    if (!this.abierto()) this.escuchar(true);
    this.abierto.set(true);
    const i = this.filtradas().findIndex((o) => this.esElegida(o.valor));
    this.activa.set(Math.max(0, i));
  }
  /** Mide el espacio libre arriba y abajo del campo (sin la barra superior ni la inferior del celular). */
  private ubicar(): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    const barraAbajo = window.innerWidth < 1024 ? 84 : 16;
    const abajo = window.innerHeight - r.bottom - barraAbajo;
    const arriba = r.top - 76;
    const subir = abajo < 220 && arriba > abajo;
    this.haciaArriba.set(subir);
    this.altoMax.set(Math.round(Math.max(150, Math.min(288, subir ? arriba : abajo))));
    // En campos angostos la lista se ensancha (mín. 260 px) sin salirse de la pantalla.
    const ancho = Math.min(Math.max(r.width, 260), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8));
    this.pos.set({ left: Math.round(left), ancho: Math.round(ancho), arriba: subir ? null : Math.round(r.bottom + 6), abajo: subir ? Math.round(window.innerHeight - r.top + 6) : null });
  }
  cerrar(): void {
    if (this.abierto()) this.escuchar(false);
    this.abierto.set(false);
    this.texto.set('');
  }
  protected fuera(e: PointerEvent): void {
    if (this.abierto() && !this.host.nativeElement.contains(e.target as Node)) this.cerrar();
  }
  protected escribir(e: Event): void {
    this.texto.set((e.target as HTMLInputElement).value);
    if (!this.abierto()) {
      this.ubicar();
      this.escuchar(true);
    }
    this.abierto.set(true);
    this.activa.set(0);
  }
  protected tecla(e: KeyboardEvent): void {
    const total = this.filtradas().length + (this.puedeCrear() || this.puedeAgregar() ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!this.abierto()) return this.abrir();
      this.activa.set(total ? (this.activa() + 1) % total : 0);
      this.verActiva();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activa.set(total ? (this.activa() - 1 + total) % total : 0);
      this.verActiva();
    } else if (e.key === 'Enter') {
      if (!this.abierto()) return;
      e.preventDefault();
      const o = this.filtradas()[this.activa()];
      if (o) this.elegir(o);
      else if (this.puedeCrear()) this.crearNueva();
      else if (this.puedeAgregar()) this.agregarNuevo();
    } else if (e.key === 'Escape') {
      if (this.abierto()) {
        e.stopPropagation();
        this.cerrar();
      }
    } else if (e.key === 'Backspace' && this.multiple() && !this.texto() && this.valores().length) {
      this.valores.set(this.valores().slice(0, -1));
    } else if (e.key === 'Tab') {
      this.cerrar();
    }
  }
  private verActiva(): void {
    setTimeout(() => document.getElementById(`${this.uid}-${this.activa()}`)?.scrollIntoView({ block: 'nearest' }));
  }
  protected elegir(o: OpcionSelector): void {
    if (o.bloqueo) return;
    if (this.multiple()) {
      const v = this.valores();
      this.valores.set(v.includes(o.valor) ? v.filter((x) => x !== o.valor) : [...v, o.valor]);
      this.texto.set('');
      this.caja().nativeElement.value = '';
      this.caja().nativeElement.focus();
      // Al sumar un chip el campo puede crecer: la lista se vuelve a pegar a él.
      setTimeout(() => this.ubicar());
    } else {
      this.valor.set(o.valor);
      this.cerrar();
      this.caja().nativeElement.blur();
    }
  }
  protected crearNueva(): void {
    const t = this.texto().trim().replace(/\s+/g, ' ');
    if (!t) return;
    // Si quien usa el selector guarda lo nuevo (por ejemplo, en un catálogo), él decide el valor.
    if (this.creaFuera()) {
      this.cerrar();
      this.creado.emit(t);
      return;
    }
    const op: OpcionSelector = { valor: t, etiqueta: t, detalle: 'Nuevo', grupo: 'Creados ahora' };
    this.extras.update((l) => [...l, op]);
    this.creado.emit(t);
    this.elegir(op);
  }
  protected agregarNuevo(): void {
    const t = this.texto().trim().replace(/\s+/g, ' ');
    if (!t) return;
    this.cerrar();
    this.agregado.emit(t);
  }
  protected quitar(v: string, e: Event): void {
    e.stopPropagation();
    this.valores.set(this.valores().filter((x) => x !== v));
  }
  protected limpiar(e: Event): void {
    e.stopPropagation();
    this.valor.set('');
    this.enfocar();
  }
}
