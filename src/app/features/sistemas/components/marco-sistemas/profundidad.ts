import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const CON_MOUSE_Y_MOVIMIENTO = '(hover: hover) and (prefers-reduced-motion: no-preference)';
const CAPAS = '.astro, .constelacion, .nube, .p-monte, .p-nieve';

@Directive({ selector: '[appProfundidad]' })
export class Profundidad {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private x = '';
  private y = '';

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!matchMedia(CON_MOUSE_Y_MOVIMIENTO).matches) return;
      const mover = (e: PointerEvent) => this.mover(e);
      this.el.addEventListener('pointermove', mover, { passive: true });
      destroyRef.onDestroy(() => this.el.removeEventListener('pointermove', mover));
    });
  }

  private mover(e: PointerEvent): void {
    const x = (e.clientX / innerWidth - 0.5).toFixed(2);
    const y = (e.clientY / innerHeight - 0.5).toFixed(2);
    if (x === this.x && y === this.y) return;
    this.x = x;
    this.y = y;
    for (const capa of this.el.querySelectorAll<HTMLElement | SVGElement>(CAPAS)) {
      capa.style.setProperty('--mx', x);
      capa.style.setProperty('--my', y);
    }
  }
}
