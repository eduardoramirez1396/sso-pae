import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const CON_MOUSE_Y_MOVIMIENTO = '(hover: hover) and (prefers-reduced-motion: no-preference)';

@Directive({ selector: '[appProfundidad]' })
export class Profundidad {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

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
    this.el.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
    this.el.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
  }
}
