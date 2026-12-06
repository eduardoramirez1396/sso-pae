import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';

/**
 * Barra de carga superior: aparece en cada cambio de pantalla. Además, el botón que se pulsó
 * para cambiar de pantalla muestra su propio giro de carga hasta que la nueva pantalla aparece.
 */
@Component({
  selector: 'app-barra-carga',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]', 'aria-hidden': 'true' },
  template: `<div class="barra-carga" [class.activa]="fase() === 'activa'" [class.fin]="fase() === 'fin'"></div>`,
})
export class BarraCarga {
  protected readonly fase = signal<'quieta' | 'activa' | 'fin'>('quieta');
  private pulsado: { el: HTMLElement; t: number } | null = null;
  private marcado: HTMLElement | null = null;
  private inicio = 0;
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const router = inject(Router);
    const alPulsar = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('.btn, .btn-primario, .btn-suave, .btn-peligro, .btn-peligro-suave, .btn-aviso, .btn-fantasma');
      this.pulsado = el && !el.hasAttribute('data-sin-carga') ? { el, t: performance.now() } : null;
    };
    document.addEventListener('click', alPulsar, true);
    const sub = router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        clearTimeout(this.temporizador);
        this.inicio = performance.now();
        this.fase.set('activa');
        if (this.pulsado && performance.now() - this.pulsado.t < 400) {
          this.marcado = this.pulsado.el;
          this.marcado.classList.add('btn-cargando');
        }
        this.pulsado = null;
      } else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        const espera = Math.max(0, 280 - (performance.now() - this.inicio));
        this.temporizador = setTimeout(() => {
          this.fase.set('fin');
          this.marcado?.classList.remove('btn-cargando');
          this.marcado = null;
          this.temporizador = setTimeout(() => this.fase.set('quieta'), 420);
        }, espera);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      document.removeEventListener('click', alPulsar, true);
    });
  }
}

/**
 * Carga con el logo: tres órbitas de línea fina (rojo, verde y azul del logo) que giran
 * cada una a su ritmo, en sentidos distintos y con el plano inclinado, como envolviéndose.
 * La mitad de atrás de cada órbita pasa por detrás del logo. El tamaño se adapta a la
 * pantalla con `tam` (acepta clamp/min/max).
 */
@Component({
  selector: 'app-giro-pae',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'giro-pae', '[style.--t]': 'tam()', 'aria-hidden': 'true' },
  template: `
    <span class="giro-plano p1"><span class="giro-orbita o1"></span></span>
    <span class="giro-plano p2"><span class="giro-orbita o2"></span></span>
    <span class="giro-plano p3"><span class="giro-orbita o3"></span></span>
    <span class="giro-logo"><img src="/marca/pae.png" alt="" width="83" height="48" /></span>
  `,
})
export class GiroPae {
  readonly tam = input('clamp(96px, 30vw, 136px)');
}

/** Esqueleto con brillo para mientras llegan los datos, con el logo girando al centro. */
@Component({
  selector: 'app-esqueleto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GiroPae],
  host: { class: 'relative block', role: 'status', 'aria-label': 'Cargando' },
  template: `
    @switch (tipo()) {
      @case ('tarjetas') {
        <div class="grid gap-3" [class]="columnas()">
          @for (i of filas(); track i) {
            <div class="tarjeta tarjeta-cuerpo">
              <div class="flex items-center gap-3"><span class="brillo size-10 rounded-xl"></span><span class="flex-1 space-y-2"><span class="brillo block h-3.5 w-2/3 rounded"></span><span class="brillo block h-3 w-1/3 rounded"></span></span></div>
              <span class="brillo mt-4 block h-3 w-full rounded"></span>
              <span class="brillo mt-2 block h-3 w-4/5 rounded"></span>
              <div class="mt-4 flex gap-2"><span class="brillo h-8 w-24 rounded-lg"></span><span class="brillo h-8 w-20 rounded-lg"></span></div>
            </div>
          }
        </div>
      }
      @case ('cifras') {
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          @for (i of filas(); track i) {
            <div class="tarjeta flex items-start gap-3 p-4"><span class="brillo size-10 shrink-0 rounded-xl"></span><span class="flex-1"><span class="brillo block h-3 w-1/2 rounded"></span><span class="brillo mt-2.5 block h-6 w-1/4 rounded"></span><span class="brillo mt-2 block h-2.5 w-2/3 rounded"></span></span></div>
          }
        </div>
      }
      @default {
        <div class="tarjeta overflow-hidden">
          <div class="flex gap-2 border-b border-linea p-3"><span class="brillo h-10 flex-1 rounded-lg"></span><span class="brillo hidden h-10 w-40 rounded-lg sm:block"></span></div>
          @for (i of filas(); track i) {
            <div class="flex items-center gap-3 border-b border-linea px-4 py-3.5 last:border-0">
              <span class="brillo size-8 shrink-0 rounded-full"></span>
              <span class="flex-1 space-y-2"><span class="brillo block h-3 rounded" [style.width.%]="55 + ((i * 17) % 35)"></span><span class="brillo block h-2.5 w-1/4 rounded"></span></span>
              <span class="brillo hidden h-6 w-20 rounded-full sm:block"></span>
            </div>
          }
        </div>
      }
    }
    <div class="esqueleto-centro" [class.chico]="tipo() === 'cifras'" aria-hidden="true">
      <span class="esqueleto-pin"><app-giro-pae tam="var(--t-pin)" /></span>
    </div>
  `,
})
export class Esqueleto {
  readonly tipo = input<'tabla' | 'tarjetas' | 'cifras'>('tabla');
  readonly cantidad = input(6);
  readonly columnas = input('md:grid-cols-2');
  protected filas(): number[] {
    return Array.from({ length: this.cantidad() }, (_, i) => i);
  }
}

/** Simula la espera de la primera respuesta del servicio: falso al inicio, verdadero luego. */
export function cargaInicial(ms = 1700) {
  const listo = signal(false);
  setTimeout(() => listo.set(true), ms);
  return listo.asReadonly();
}
