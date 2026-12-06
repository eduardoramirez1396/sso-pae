import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, model, output, signal } from '@angular/core';
import { Icono } from './icono';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const partes = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '');
  return m ? { a: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
};
const valida = (a: number, m: number, d: number) => {
  const f = new Date(a, m, d);
  return f.getFullYear() === a && f.getMonth() === m && f.getDate() === d;
};
let secuencia = 0;

/**
 * Campo de fecha con calendario propio (no el del navegador). Se puede escribir dd/mm/aaaa o elegir
 * en el calendario; el título lleva a los años y meses para saltar lejos (útil en la fecha de nacimiento).
 * El valor es AAAA-MM-DD.
 */
@Component({
  selector: 'app-fecha',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block', '(document:pointerdown)': 'fuera($event)' },
  template: `
    <div class="selector !pr-11" [class.abierto]="abierto()" [class.invalido]="invalido() || malEscrita()" [class.apagado]="deshabilitado()">
      <input
        [id]="idCampo() || null"
        class="w-full bg-transparent py-0.5 outline-none placeholder:text-slate-400"
        [value]="texto()"
        [placeholder]="placeholder()"
        [disabled]="deshabilitado()"
        inputmode="numeric"
        maxlength="10"
        autocomplete="off"
        [attr.aria-invalid]="invalido() || null"
        [attr.aria-describedby]="descrito() || null"
        [attr.aria-label]="etiqueta() || null"
        (input)="escribir($event)"
        (keydown.arrowdown)="abrir(); $event.preventDefault()"
        (keydown.escape)="cerrar()"
        (blur)="salio.emit()"
      />
      <button type="button" class="absolute inset-y-0 right-1.5 my-auto inline-flex size-8 items-center justify-center rounded-md text-tenue transition-colors hover:bg-slate-100 hover:text-tinta" [disabled]="deshabilitado()" (click)="abierto() ? cerrar() : abrir()" [attr.aria-label]="abierto() ? 'Cerrar el calendario' : 'Abrir el calendario'" [attr.aria-expanded]="abierto()" [attr.aria-controls]="uid">
        <app-icono n="calendario" [tam]="16" />
      </button>
    </div>
    @if (malEscrita()) {
      <p class="error-campo">{{ malEscrita() }}</p>
    }

    @if (abierto()) {
      <div [id]="uid" role="dialog" aria-label="Calendario" class="lista-selector animar-aparecer !max-h-none !p-3" [style.left.px]="pos().left" [style.width.px]="pos().ancho" [style.top.px]="pos().arriba" [style.bottom.px]="pos().abajo" (keydown.escape)="cerrar()">
        <div class="mb-2 flex items-center justify-between gap-1">
          <button type="button" class="btn-icono size-8" (click)="mover(-1)" [attr.aria-label]="vista() === 'dias' ? 'Mes anterior' : vista() === 'meses' ? 'Año anterior' : 'Años anteriores'"><app-icono n="chevron-izq" [tam]="16" /></button>
          <button type="button" class="rounded-lg px-2.5 py-1 text-[13.5px] font-semibold capitalize transition-colors hover:bg-marca-50 hover:text-marca-700" (click)="subirVista()" [attr.aria-label]="'Cambiar ' + (vista() === 'dias' ? 'mes y año' : 'año')">
            {{ vista() === 'dias' ? mesNombre() + ' ' + anio() : vista() === 'meses' ? anio() : anios()[0] + ' – ' + anios()[anios().length - 1] }}
          </button>
          <button type="button" class="btn-icono size-8" (click)="mover(1)" [attr.aria-label]="vista() === 'dias' ? 'Mes siguiente' : vista() === 'meses' ? 'Año siguiente' : 'Años siguientes'"><app-icono n="chevron-der" [tam]="16" /></button>
        </div>

        @switch (vista()) {
          @case ('dias') {
            <div class="grid grid-cols-7 text-center text-[11px] font-semibold text-tenue">
              @for (d of DIAS; track $index) {
                <span class="py-1">{{ d }}</span>
              }
            </div>
            <div class="grid grid-cols-7 gap-0.5" role="grid">
              @for (c of celdas(); track c.iso) {
                <button
                  type="button"
                  class="h-9 rounded-lg text-[13px] transition-colors disabled:cursor-not-allowed disabled:text-slate-300"
                  [class]="c.iso === valor() ? 'bg-marca-600 font-semibold text-white' : c.hoy ? 'font-semibold text-marca-700 ring-1 ring-marca-200 hover:bg-marca-50' : c.fuera ? 'text-slate-400 hover:bg-slate-50' : 'hover:bg-marca-50'"
                  [disabled]="c.bloqueada"
                  [attr.aria-label]="c.etiqueta"
                  [attr.aria-pressed]="c.iso === valor()"
                  (click)="elegir(c.iso)"
                >{{ c.d }}</button>
              }
            </div>
          }
          @case ('meses') {
            <div class="grid grid-cols-3 gap-1.5">
              @for (m of MESES; track $index) {
                <button type="button" class="h-10 rounded-lg text-[13px] capitalize transition-colors disabled:cursor-not-allowed disabled:text-slate-300" [class]="$index === mes() && anio() === elegida()?.a ? 'bg-marca-600 font-semibold text-white' : 'hover:bg-marca-50'" [disabled]="mesBloqueado($index)" (click)="irMes($index)">{{ m.slice(0, 3) }}</button>
              }
            </div>
          }
          @case ('anios') {
            <div class="grid grid-cols-4 gap-1.5">
              @for (a of anios(); track a) {
                <button type="button" class="h-10 rounded-lg text-[13px] transition-colors disabled:cursor-not-allowed disabled:text-slate-300" [class]="a === elegida()?.a ? 'bg-marca-600 font-semibold text-white' : a === hoyP.a ? 'font-semibold text-marca-700 ring-1 ring-marca-200' : 'hover:bg-marca-50'" [disabled]="anioBloqueado(a)" (click)="irAnio(a)">{{ a }}</button>
              }
            </div>
          }
        }

        @if (!fueraDeRango(hoyIso) || valor()) {
          <div class="mt-2 flex items-center justify-between border-t border-linea pt-2">
            @if (!fueraDeRango(hoyIso)) {
              <button type="button" class="rounded-md px-2 py-1 text-[12.5px] font-medium text-marca-700 hover:bg-marca-50" (click)="elegir(hoyIso)">Hoy</button>
            } @else {
              <span></span>
            }
            @if (valor()) {
              <button type="button" class="rounded-md px-2 py-1 text-[12.5px] text-tenue hover:bg-slate-100 hover:text-tinta" (click)="quitar()">Quitar fecha</button>
            }
          </div>
        }
      </div>
    }
  `,
})
export class CampoFecha {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly valor = model<string>('');
  readonly min = input<string>('');
  readonly max = input<string>('');
  readonly placeholder = input('dd/mm/aaaa');
  readonly idCampo = input('');
  readonly descrito = input('');
  /** Nombre para lectores de pantalla cuando no hay una etiqueta visible. */
  readonly etiqueta = input('');
  readonly invalido = input(false);
  readonly deshabilitado = input(false);
  /** Al salir del campo: sirve para mostrar los errores de formato recién entonces. */
  readonly salio = output<void>();
  /** Año con que abre el calendario si aún no hay fecha (por ejemplo, para una fecha de nacimiento). */
  readonly anioInicial = input<number | null>(null);

  protected readonly uid = `fecha-${++secuencia}`;
  protected readonly MESES = MESES;
  protected readonly DIAS = DIAS;
  protected readonly hoyIso = (() => {
    const h = new Date();
    return iso(h.getFullYear(), h.getMonth(), h.getDate());
  })();
  protected readonly hoyP = partes(this.hoyIso)!;
  protected readonly abierto = signal(false);
  protected readonly vista = signal<'dias' | 'meses' | 'anios'>('dias');
  protected readonly anio = signal(this.hoyP.a);
  protected readonly mes = signal(this.hoyP.m);
  /** Lo que se está escribiendo; si no se escribe, la fecha elegida en dd/mm/aaaa. */
  private readonly escrito = signal<string | null>(null);
  protected readonly elegida = computed(() => partes(this.valor()));
  protected readonly texto = computed(() => {
    const e = this.escrito();
    if (e !== null) return e;
    const p = this.elegida();
    return p ? `${String(p.d).padStart(2, '0')}/${String(p.m + 1).padStart(2, '0')}/${p.a}` : '';
  });
  /** Escrita completa pero imposible (31/02) o fuera de lo permitido. */
  protected readonly malEscrita = computed(() => {
    const e = this.escrito();
    if (!e || e.length < 10) return '';
    const [d, m, a] = e.split('/').map(Number);
    if (!valida(a, m - 1, d)) return 'Esa fecha no existe.';
    const v = iso(a, m - 1, d);
    if (this.min() && v < this.min()) return `Debe ser desde el ${this.min().split('-').reverse().join('/')}.`;
    if (this.max() && v > this.max()) return `Debe ser hasta el ${this.max().split('-').reverse().join('/')}.`;
    return '';
  });
  protected readonly mesNombre = computed(() => MESES[this.mes()]);
  protected readonly anios = computed(() => {
    const desde = Math.floor(this.anio() / 12) * 12;
    return Array.from({ length: 12 }, (_, i) => desde + i);
  });
  protected readonly celdas = computed(() => {
    const a = this.anio();
    const m = this.mes();
    const primero = (new Date(a, m, 1).getDay() + 6) % 7; // lunes primero
    const l: { iso: string; d: number; fuera: boolean; hoy: boolean; bloqueada: boolean; etiqueta: string }[] = [];
    for (let k = 0; k < 42; k++) {
      const f = new Date(a, m, k - primero + 1);
      const v = iso(f.getFullYear(), f.getMonth(), f.getDate());
      l.push({ iso: v, d: f.getDate(), fuera: f.getMonth() !== m, hoy: v === this.hoyIso, bloqueada: this.fueraDeRango(v), etiqueta: `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}` });
    }
    // Sin la última semana si es toda del mes siguiente.
    return l.slice(35).every((c) => c.fuera) ? l.slice(0, 35) : l;
  });
  protected readonly pos = signal<{ left: number; ancho: number; arriba: number | null; abajo: number | null }>({ left: 0, ancho: 300, arriba: 0, abajo: null });
  private readonly alMover = (e: Event) => {
    if (e.target instanceof Node && this.host.nativeElement.querySelector('[role="dialog"]')?.contains(e.target)) return;
    this.ubicar();
  };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.escuchar(false));
  }

  protected fueraDeRango(v: string): boolean {
    return (!!this.min() && v < this.min()) || (!!this.max() && v > this.max());
  }
  protected mesBloqueado(m: number): boolean {
    const a = this.anio();
    return this.fueraDeRango(iso(a, m, new Date(a, m + 1, 0).getDate())) && this.fueraDeRango(iso(a, m, 1));
  }
  protected anioBloqueado(a: number): boolean {
    return (!!this.min() && `${a}-12-31` < this.min()) || (!!this.max() && `${a}-01-01` > this.max());
  }

  protected abrir(): void {
    if (this.deshabilitado()) return;
    const p = this.elegida();
    const base = p ?? (this.anioInicial() ? { a: this.anioInicial()!, m: 0 } : this.max() && this.hoyIso > this.max() ? partes(this.max())! : this.min() && this.hoyIso < this.min() ? partes(this.min())! : this.hoyP);
    this.anio.set(base.a);
    this.mes.set(base.m);
    // Sin fecha y con año inicial lejano (nacimiento), conviene empezar por los años.
    this.vista.set(!p && this.anioInicial() ? 'anios' : 'dias');
    this.ubicar();
    if (!this.abierto()) this.escuchar(true);
    this.abierto.set(true);
  }
  cerrar(): void {
    if (this.abierto()) this.escuchar(false);
    this.abierto.set(false);
  }
  protected fuera(e: PointerEvent): void {
    if (this.abierto() && !this.host.nativeElement.contains(e.target as Node)) {
      this.cerrar();
      this.salio.emit();
    }
  }
  protected elegir(v: string): void {
    if (this.fueraDeRango(v)) return;
    this.escrito.set(null);
    this.valor.set(v);
    this.cerrar();
    this.salio.emit();
  }
  protected quitar(): void {
    this.escrito.set(null);
    this.valor.set('');
    this.cerrar();
  }
  protected mover(n: number): void {
    if (this.vista() === 'dias') {
      const f = new Date(this.anio(), this.mes() + n, 1);
      this.anio.set(f.getFullYear());
      this.mes.set(f.getMonth());
    } else this.anio.update((a) => a + n * (this.vista() === 'anios' ? 12 : 1));
  }
  protected subirVista(): void {
    this.vista.update((v) => (v === 'dias' ? 'meses' : 'anios'));
  }
  protected irAnio(a: number): void {
    this.anio.set(a);
    this.vista.set('meses');
  }
  protected irMes(m: number): void {
    this.mes.set(m);
    this.vista.set('dias');
  }
  /** Escribir dd/mm/aaaa: las barras se ponen solas y la fecha se toma cuando está completa y es válida. */
  protected escribir(e: Event): void {
    const caja = e.target as HTMLInputElement;
    const n = caja.value.replace(/\D/g, '').slice(0, 8);
    const t = n.length > 4 ? `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}` : n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
    caja.value = t;
    this.escrito.set(t);
    if (!n) {
      this.valor.set('');
      return;
    }
    if (n.length === 8) {
      const d = Number(n.slice(0, 2));
      const m = Number(n.slice(2, 4)) - 1;
      const a = Number(n.slice(4));
      if (valida(a, m, d) && !this.fueraDeRango(iso(a, m, d))) {
        const v = iso(a, m, d);
        this.valor.set(v);
        this.escrito.set(null);
        this.anio.set(a);
        this.mes.set(m);
        return;
      }
    }
    // Incompleta o imposible (31/02): queda sin fecha hasta que se corrija.
    this.valor.set('');
  }

  private ubicar(): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    const ancho = Math.min(Math.max(r.width, 288), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8));
    const alto = 360;
    const barraAbajo = window.innerWidth < 1024 ? 84 : 16;
    const abajo = window.innerHeight - r.bottom - barraAbajo;
    const subir = abajo < alto && r.top - 76 > abajo;
    this.pos.set({ left: Math.round(left), ancho: Math.round(ancho), arriba: subir ? null : Math.round(r.bottom + 6), abajo: subir ? Math.round(window.innerHeight - r.top + 6) : null });
  }
  private escuchar(on: boolean): void {
    if (on) {
      window.addEventListener('scroll', this.alMover, true);
      window.addEventListener('resize', this.alMover);
    } else {
      window.removeEventListener('scroll', this.alMover, true);
      window.removeEventListener('resize', this.alMover);
    }
  }
}
