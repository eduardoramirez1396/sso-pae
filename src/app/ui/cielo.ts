import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, model, signal, Signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Reloj } from '../nucleo/reloj';
import { mecer } from './mecer';

export type Momento = 'madrugada' | 'amanecer' | 'dia' | 'atardecer' | 'noche';
const MOMENTOS: Momento[] = ['madrugada', 'amanecer', 'dia', 'atardecer', 'noche'];
const esMomento = (v: string | null): v is Momento => MOMENTOS.includes(v as Momento);
export const esOscuro = (m: Momento): boolean => m === 'noche' || m === 'madrugada';

/** El momento del día según la hora de quien ingresa. */
function momentoDe(ms: number): Momento {
  const h = new Date(ms).getHours();
  return h < 5 ? 'madrugada' : h < 7 ? 'amanecer' : h < 17 ? 'dia' : h < 19 ? 'atardecer' : 'noche';
}

/** El momento de ahora. Para ver otro sin esperar la hora: ?cielo=noche en la dirección. */
export function momentoActual(): Signal<Momento> {
  const pedido = inject(ActivatedRoute).snapshot.queryParamMap.get('cielo');
  const reloj = inject(Reloj);
  return computed(() => (esMomento(pedido) ? pedido : momentoDe(reloj.ahoraSig())));
}

/** Número entre 0 y 1 que siempre es el mismo para la misma semilla: así las estrellas no cambian de sitio. */
const azar = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Al centro van el saludo y las tarjetas: ahí no se ponen estrellas. */
const fueraDelTexto = (e: { x: number; y: number }) => Math.abs(e.x - 50) > 12 || e.y > 86;

/** Cielo de fondo: sol, nubes y aves de día; luna, estrellas y estrellas fugaces de noche. Todo es dibujo, sin imágenes. */
@Component({
  selector: 'app-cielo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cielo', '[class.lloviendo]': 'lluvia()', 'aria-hidden': 'true' },
  template: `
    @for (m of MOMENTOS; track m) {
      <div class="cielo-fondo" [class]="m" [class.activo]="m === momento()"></div>
    }

    @if (oscuro()) {
      <div class="estrellas">
        <div class="constelacion">
          <svg focusable="false">
            @for (e of fijas; track $index) {
              <circle [attr.cx]="e.x + '%'" [attr.cy]="e.y + '%'" [attr.r]="e.r" [attr.opacity]="e.o" fill="#fff" />
            }
          </svg>
          @for (e of vivas; track $index) {
            <svg class="estrella" viewBox="0 0 20 20" focusable="false" [style.left.%]="e.x" [style.top.%]="e.y" [style.width.px]="e.t" [style.animation-delay]="e.d + 's'" [style.animation-duration]="e.s + 's'"><path d="M10 0 Q10.8 9.2 20 10 Q10.8 10.8 10 20 Q9.2 10.8 0 10 Q9.2 9.2 10 0Z" /></svg>
          }
        </div>
        <i class="fugaz"></i><i class="fugaz dos"></i><i class="fugaz tres"></i>
        @if (rafaga()) {
          @for (f of fugaces; track $index) {
            <i class="fugaz rapida" [style.left.%]="f.x" [style.top.%]="f.y" [style.animation-delay]="f.d + 's'"></i>
          }
        }
      </div>
      <svg class="astro luna" viewBox="0 0 120 120" focusable="false" (click)="tocarLuna()">
        <defs>
          <radialGradient id="luz-luna"><stop offset=".45" stop-color="#fff6d8" stop-opacity=".5" /><stop offset="1" stop-color="#fff6d8" stop-opacity="0" /></radialGradient>
          <mask id="creciente"><rect width="120" height="120" fill="#fff" />@if (momento() === 'madrugada') {<circle cx="76" cy="50" r="27" fill="#000" />}</mask>
        </defs>
        <circle class="halo" [attr.cx]="momento() === 'madrugada' ? 52 : 60" [attr.cy]="momento() === 'madrugada' ? 66 : 60" r="60" fill="url(#luz-luna)" />
        @if (momento() === 'madrugada') {
          <circle cx="60" cy="60" r="31.5" class="lado-oscuro" />
        }
        <g mask="url(#creciente)"><circle cx="60" cy="60" r="32" fill="#fdf3cf" /><circle cx="50" cy="50" r="6.5" fill="#efe0ae" /><circle cx="70" cy="66" r="8.5" fill="#efe0ae" /><circle cx="50" cy="74" r="4" fill="#efe0ae" /><circle cx="71" cy="44" r="3.2" fill="#efe0ae" /></g>
      </svg>
    } @else {
      <svg #sol class="astro sol" viewBox="0 0 160 160" focusable="false" (click)="tocarSol(sol)">
        <defs><radialGradient id="luz-sol"><stop offset=".35" stop-color="#fff3c2" stop-opacity=".95" /><stop offset="1" stop-color="#fff3c2" stop-opacity="0" /></radialGradient></defs>
        <circle class="halo" cx="80" cy="80" r="80" fill="url(#luz-sol)" />
        <g class="rayos">
          @for (r of rayos; track r) {
            <rect x="77" y="20" width="6" [attr.height]="r % 60 ? 12 : 18" rx="3" [attr.transform]="'rotate(' + r + ' 80 80)'" />
          }
        </g>
        <circle class="disco" cx="80" cy="80" r="34" />
        <g class="carita"><circle cx="69" cy="76" r="3.4" fill="#7a4a12" /><circle cx="91" cy="76" r="3.4" fill="#7a4a12" /><path d="M67 86 Q80 101 93 86" fill="none" stroke="#7a4a12" stroke-width="3.4" stroke-linecap="round" /><circle cx="61" cy="86" r="4.5" fill="#ff8f55" opacity=".5" /><circle cx="99" cy="86" r="4.5" fill="#ff8f55" opacity=".5" /></g>
      </svg>
    }
    <div class="velo"></div>
    @if (arcoiris()) {
      <svg class="arcoiris" viewBox="0 0 400 200" focusable="false">
        @for (c of colores; track c; let i = $index) {
          <path [attr.d]="'M' + (12 + i * 9) + ' 200 A' + (188 - i * 9) + ' ' + (188 - i * 9) + ' 0 0 1 ' + (388 - i * 9) + ' 200'" fill="none" [attr.stroke]="c" stroke-width="9.5" pathLength="1" />
        }
      </svg>
    }

    @for (n of nubes; track $index) {
      <div #nube class="nube" [class.lejana]="n.lejana" [class.baja]="n.y > 15" [style.--y.rem]="n.y" [style.--x.%]="n.x * 100" [style.--ancho.rem]="n.w" [style.animation-duration]="n.s + 's'" [style.animation-delay]="-n.s * n.x + 's'">
        <svg viewBox="0 0 200 80" focusable="false" (click)="tocarNube(nube)"><path d="M36 78 Q4 78 6 56 Q8 38 30 40 Q34 14 64 16 Q78 0 102 8 Q122 14 124 32 Q146 22 160 38 Q194 36 194 60 Q194 78 166 78Z" /></svg>
        <i></i><i></i><i></i><i></i><i></i><i></i>
      </div>
    }

    @if (!oscuro()) {
      @for (b of bandadas; track $index) {
        <div class="bandada" [style.animation-duration]="b.s + 's'" [style.animation-delay]="b.d + 's'">
          @for (a of b.aves; track $index) {
            <svg class="ave" viewBox="0 0 40 20" focusable="false" [style.left.px]="a.x" [style.top.px]="a.y" [style.width.px]="a.t" [style.animation-delay]="-a.x / 90 + 's'"><path d="M2 5 Q12 1 20 13 Q28 1 38 5 Q28 6 20 17 Q12 6 2 5Z" /></svg>
          }
        </div>
      }
    }
  `,
})
export class Cielo {
  readonly momento = input.required<Momento>();
  /** Se tocó varias veces una nube y está lloviendo. */
  readonly lluvia = model(false);
  protected readonly arcoiris = signal(false);
  protected readonly rafaga = signal(false);
  protected readonly colores = ['#f26d6d', '#f9a857', '#f8de6a', '#7ccf8d', '#6cb4ee', '#9a8be0'];
  protected readonly fugaces = Array.from({ length: 9 }, (_, i) => ({ x: 18 + azar(i + 2000) * 80, y: azar(i + 2100) * 42, d: i * 0.28 }));
  private toques = 0;
  private ultimo = 0;
  private readonly relojes = new Set<ReturnType<typeof setTimeout>>();
  protected readonly MOMENTOS = MOMENTOS;
  protected readonly oscuro = computed(() => esOscuro(this.momento()));
  protected readonly rayos = Array.from({ length: 12 }, (_, i) => i * 30);
  protected readonly fijas = Array.from({ length: 130 }, (_, i) => ({ x: azar(i) * 100, y: azar(i + 200) * 100, r: 0.6 + azar(i + 400) * 1, o: 0.35 + azar(i + 600) * 0.55 })).filter(fueraDelTexto);
  protected readonly vivas = Array.from({ length: 26 }, (_, i) => ({ x: ((i + azar(i + 800)) / 26) * 98, y: azar(i + 1000) * 92, t: 6 + azar(i + 1200) * 12, d: -azar(i + 1400) * 5, s: 2.4 + azar(i + 1600) * 3.4 })).filter(fueraDelTexto);
  /** y: altura en rem; w: ancho en rem; x: qué parte del recorrido ya hizo al abrir; s: segundos en cruzar la pantalla. */
  protected readonly nubes = [
    { y: 6.5, w: 11, x: 0.2, s: 150, lejana: false },
    { y: 11.5, w: 7.5, x: 0.77, s: 210, lejana: false },
    { y: 5, w: 8, x: 0.62, s: 190, lejana: true },
    { y: 17, w: 12, x: 0.84, s: 140, lejana: false },
    { y: 22, w: 8, x: 0.1, s: 180, lejana: true },
  ];
  protected readonly bandadas = [
    { s: 34, d: -5, aves: [{ x: 124, y: 20, t: 36 }, { x: 80, y: 6, t: 31 }, { x: 76, y: 36, t: 31 }, { x: 36, y: 0, t: 27 }, { x: 28, y: 46, t: 27 }] },
    { s: 46, d: -32, aves: [{ x: 56, y: 14, t: 26 }, { x: 18, y: 0, t: 22 }, { x: 12, y: 32, t: 22 }] },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.relojes.forEach(clearTimeout));
  }

  /** Cada toque la sacude y suelta unas gotas. Al tercero seguido, llueve. */
  protected tocarNube(nube: HTMLElement): void {
    mecer(nube, 4, 1900, 0.12);
    nube.querySelectorAll('i').forEach((g, i) => g.animate({ opacity: [0, 0.9, 0.9, 0], translate: ['0 0', '0 1.2rem', '0 3.4rem', '0 6rem'] }, { duration: 1100, delay: 200 + ((i * 5) % 6) * 110, easing: 'ease-in' }));
    const t = performance.now();
    this.toques = t - this.ultimo < 2500 ? this.toques + 1 : 1;
    this.ultimo = t;
    if (this.toques >= 3 && !this.lluvia()) this.llover();
  }
  private llover(): void {
    this.toques = 0;
    this.arcoiris.set(false);
    this.lluvia.set(true);
    this.luego(13_000, () => {
      this.lluvia.set(false);
      if (this.oscuro()) return this.tocarLuna();
      this.arcoiris.set(true);
      this.luego(12_000, () => this.arcoiris.set(false));
    });
  }
  /** Lluvia de estrellas fugaces. */
  protected tocarLuna(): void {
    if (this.rafaga()) return;
    this.rafaga.set(true);
    this.luego(4_500, () => this.rafaga.set(false));
  }
  /** Gira sus rayos y sonríe. */
  protected tocarSol(sol: Element): void {
    sol.querySelector('.rayos')?.animate({ rotate: ['0deg', '180deg'] }, { duration: 3200, easing: 'cubic-bezier(.35,0,.15,1)' });
    mecer(sol, 0, 1800, 0.16);
    sol.querySelector('.carita')?.animate({ opacity: [0, 1, 1, 0] }, { duration: 4200, easing: 'ease-in-out' });
  }
  private luego(ms: number, hacer: () => void): void {
    const r = setTimeout(() => {
      this.relojes.delete(r);
      hacer();
    }, ms);
    this.relojes.add(r);
  }
}

/** Las gotas que caen por delante del comedor mientras llueve. */
@Component({
  selector: 'app-lluvia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lluvia', 'aria-hidden': 'true' },
  template: `
    @for (g of gotas; track $index) {
      <i [style.left.%]="g.x" [style.height.px]="g.t" [style.opacity]="g.o" [style.animation-duration]="g.s + 's'" [style.animation-delay]="-g.d + 's'"></i>
    }
  `,
})
export class Lluvia {
  protected readonly gotas = Array.from({ length: 90 }, (_, i) => ({ x: azar(i + 3000) * 104, t: 13 + azar(i + 3100) * 15, o: 0.35 + azar(i + 3200) * 0.45, s: 0.75 + azar(i + 3300) * 0.55, d: azar(i + 3400) * 2 }));
}
