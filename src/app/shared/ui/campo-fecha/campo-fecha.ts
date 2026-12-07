import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, model, output, signal } from '@angular/core';
import { Icono } from '../icono/icono';
import { DIAS, iso, MESES, partes, valida } from './campo-fecha.util';

let secuencia = 0;

@Component({
  selector: 'app-fecha',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block', '(document:pointerdown)': 'fuera($event)' },
  templateUrl: './campo-fecha.html',
})
export class CampoFecha {
  readonly valor = model<string>('');
  readonly min = input<string>('');
  readonly max = input<string>('');
  readonly placeholder = input('dd/mm/aaaa');
  readonly idCampo = input('');
  readonly descrito = input('');
  readonly etiqueta = input('');
  readonly invalido = input(false);
  readonly deshabilitado = input(false);
  readonly salio = output<void>();
  readonly anioInicial = input<number | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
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
  private readonly escrito = signal<string | null>(null);
  protected readonly elegida = computed(() => partes(this.valor()));
  protected readonly texto = computed(() => {
    const e = this.escrito();
    if (e !== null) return e;
    const p = this.elegida();
    return p ? `${String(p.d).padStart(2, '0')}/${String(p.m + 1).padStart(2, '0')}/${p.a}` : '';
  });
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
    const primero = (new Date(a, m, 1).getDay() + 6) % 7;
    const l: { iso: string; d: number; fuera: boolean; hoy: boolean; bloqueada: boolean; etiqueta: string }[] = [];
    for (let k = 0; k < 42; k++) {
      const f = new Date(a, m, k - primero + 1);
      const v = iso(f.getFullYear(), f.getMonth(), f.getDate());
      l.push({
        iso: v,
        d: f.getDate(),
        fuera: f.getMonth() !== m,
        hoy: v === this.hoyIso,
        bloqueada: this.fueraDeRango(v),
        etiqueta: `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`,
      });
    }
    return l.slice(35).every((c) => c.fuera) ? l.slice(0, 35) : l;
  });
  protected readonly pos = signal<{ left: number; ancho: number; arriba: number | null; abajo: number | null }>({
    left: 0,
    ancho: 300,
    arriba: 0,
    abajo: null,
  });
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
    const base =
      p ??
      (this.anioInicial()
        ? { a: this.anioInicial()!, m: 0 }
        : this.max() && this.hoyIso > this.max()
          ? partes(this.max())!
          : this.min() && this.hoyIso < this.min()
            ? partes(this.min())!
            : this.hoyP);
    this.anio.set(base.a);
    this.mes.set(base.m);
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
    this.pos.set({
      left: Math.round(left),
      ancho: Math.round(ancho),
      arriba: subir ? null : Math.round(r.bottom + 6),
      abajo: subir ? Math.round(window.innerHeight - r.top + 6) : null,
    });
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
