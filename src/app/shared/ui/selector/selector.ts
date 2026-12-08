import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../icono/icono';
import { OpcionSelector } from './opcion-selector.model';

let secuencia = 0;

@Component({
  selector: 'app-selector',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block', '(document:pointerdown)': 'fuera($event)' },
  templateUrl: './selector.html',
})
export class Selector {
  private readonly host = inject(ElementRef<HTMLElement>);

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  readonly opciones = input.required<OpcionSelector[]>();
  readonly multiple = input(false);
  readonly placeholder = input('Buscar…');
  readonly crear = input<string | null>(null);
  readonly verboCrear = input('Crear');
  // Para decir otra cosa según lo escrito: crear un dato o usar un número.
  readonly textoCrear = input<((t: string) => string) | null>(null);
  readonly minimoCrear = input(2);
  readonly creaFuera = input(false);
  readonly compacto = input(false);
  readonly requerido = input(false);
  readonly invalido = input(false);
  readonly deshabilitado = input(false);
  readonly idCampo = input<string>('');
  readonly descrito = input<string>('');
  readonly etiqueta = input('');
  readonly valor = model<string>('');
  readonly valores = model<string[]>([]);
  readonly creado = output<string>();

  protected readonly uid = `sel-${++secuencia}`;
  protected readonly abierto = signal(false);
  protected readonly haciaArriba = signal(false);
  protected readonly altoMax = signal(288);
  protected readonly pos = signal<{ left: number; ancho: number; arriba: number | null; abajo: number | null }>({
    left: 0,
    ancho: 0,
    arriba: 0,
    abajo: null,
  });
  private readonly alMover = (e: Event) => {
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
  protected readonly unica = computed(
    () =>
      this.todas().find((o) => o.valor === this.valor()) ??
      (this.valor() && this.crear() ? { valor: this.valor(), etiqueta: this.valor() } : undefined),
  );
  protected readonly elegidas = computed(() =>
    this.valores().map((v) => this.todas().find((o) => o.valor === v) ?? { valor: v, etiqueta: v }),
  );
  private readonly normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  protected readonly filtradas = computed(() => {
    const t = this.normal(this.texto().trim());
    // Al escribir un número para usarlo, no se busca en los códigos: 2 no es TRA-02.
    const enDetalle = !(this.textoCrear() && /^-?[\d.,]+$/.test(t));
    return this.todas().filter((o) => !t || this.normal(o.etiqueta).includes(t) || (enDetalle && this.normal(o.detalle ?? '').includes(t)));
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
    return !!this.crear() && t.length >= this.minimoCrear() && !this.todas().some((o) => this.normal(o.etiqueta) === this.normal(t));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.escuchar(false));
  }

  private escuchar(si: boolean): void {
    const f = si ? 'addEventListener' : 'removeEventListener';
    document[f]('scroll', this.alMover, true);
    window[f]('resize', this.alRedimensionar);
  }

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
    if (i > 0) setTimeout(() => this.irAElegida());
  }

  // Se abre donde está lo elegido, sin tener que bajar a buscarlo.
  private irAElegida(): void {
    const o = document.getElementById(`${this.uid}-${this.activa()}`);
    const lista = o?.parentElement;
    if (o && lista) lista.scrollTop = o.offsetTop - (lista.clientHeight - o.offsetHeight) / 2;
  }

  private ubicar(): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    const barraAbajo = window.innerWidth < 1024 ? 84 : 16;
    const abajo = window.innerHeight - r.bottom - barraAbajo;
    const arriba = r.top - 76;
    const subir = abajo < 220 && arriba > abajo;
    this.haciaArriba.set(subir);
    this.altoMax.set(Math.round(Math.max(150, Math.min(288, subir ? arriba : abajo))));
    const ancho = Math.min(Math.max(r.width, 260), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8));
    this.pos.set({
      left: Math.round(left),
      ancho: Math.round(ancho),
      arriba: subir ? null : Math.round(r.bottom + 6),
      abajo: subir ? Math.round(window.innerHeight - r.top + 6) : null,
    });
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
    const total = this.filtradas().length + (this.puedeCrear() ? 1 : 0);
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
