import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, output, viewChild } from '@angular/core';
import { MS_COLIBRI, VUELO_COLIBRI } from '../../../data/visitas.data';

@Component({
  selector: '[app-colibri]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './colibri.html',
})
export class Colibri {
  private readonly cuerpo = viewChild.required<ElementRef<SVGElement>>('cuerpo');

  readonly termino = output<void>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const vuelo = this.cuerpo().nativeElement.animate(VUELO_COLIBRI, { duration: MS_COLIBRI, fill: 'both' });
      vuelo.onfinish = () => this.termino.emit();
      destroyRef.onDestroy(() => vuelo.cancel());
    });
  }
}
