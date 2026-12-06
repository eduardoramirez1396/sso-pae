import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';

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
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        '.btn, .btn-primario, .btn-suave, .btn-peligro, .btn-peligro-suave, .btn-aviso, .btn-fantasma',
      );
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
