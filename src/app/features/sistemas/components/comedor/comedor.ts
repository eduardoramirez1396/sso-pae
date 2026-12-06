import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { Mesa } from '@shared/escena/components/mesa/mesa';
import { fiestaActual } from '@shared/escena/utils/fiesta.util';
import { BOLAS_ARBOL, COLORES_NAVIDAD, LUCIERNAGAS } from '../../data/comedor.data';
import { Colibri } from './colibri/colibri';
import { Guirnalda } from './guirnalda/guirnalda';
import { Llama } from './llama/llama';
import { Saludo } from './saludo/saludo';
import { VisitasStore } from './visitas.store';

@Component({
  selector: 'app-comedor',
  imports: [Colibri, Guirnalda, Llama, Mesa, Saludo],
  providers: [VisitasStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'comedor', 'aria-hidden': 'true' },
  templateUrl: './comedor.html',
})
export class Comedor {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  protected readonly visitasStore = inject(VisitasStore);

  readonly luces = input(false);
  readonly lluvia = input(false);
  readonly saluda = input(false);

  protected readonly fiesta = fiestaActual();
  protected readonly saludando = signal(false);
  protected readonly conGuirnalda = computed(() => this.luces() || this.fiesta() === 'navidad' || this.fiesta() === 'patrias');
  protected readonly luciernagas = LUCIERNAGAS;
  protected readonly bolas = BOLAS_ARBOL;
  protected readonly colores = COLORES_NAVIDAD;

  constructor() {
    this.visitasStore.empezar(() => !this.luces() && !this.lluvia());
    afterNextRender(() => this.saludarAlVerse());
  }

  private saludarAlVerse(): void {
    if (!this.saluda() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observador = new IntersectionObserver(
      ([dibujo]) => {
        if (!dibujo.isIntersecting) return;
        observador.disconnect();
        this.saludando.set(true);
      },
      { threshold: 0.5 },
    );
    observador.observe(this.elemento);
    this.destroyRef.onDestroy(() => observador.disconnect());
  }
}
