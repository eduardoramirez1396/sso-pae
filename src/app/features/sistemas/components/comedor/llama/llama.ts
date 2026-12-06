import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, output, viewChild } from '@angular/core';
import { CAMINO_LLAMA, MS_LLAMA } from '../../../data/visitas.data';

@Component({
  selector: '[app-llama]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './llama.html',
})
export class Llama {
  private readonly cuerpo = viewChild.required<ElementRef<SVGElement>>('cuerpo');

  readonly termino = output<void>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const paseo = this.cuerpo().nativeElement.animate({ transform: CAMINO_LLAMA }, { duration: MS_LLAMA, fill: 'both' });
      paseo.onfinish = () => this.termino.emit();
      destroyRef.onDestroy(() => paseo.cancel());
    });
  }
}
