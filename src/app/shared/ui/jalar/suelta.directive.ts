import { computed, Directive, ElementRef, inject, input, output } from '@angular/core';
import { PiezaJalada, Soltada } from './jalar.model';
import { JalarService } from './jalar.service';

// Un lugar donde se puede soltar una pieza. Se marca solo mientras se jala algo que acepta.
@Directive({
  selector: '[appSuelta]',
  host: { 'data-suelta': '', '[class.suelta-lista]': 'lista()', '[class.suelta-encima]': 'encima()' },
})
export class Suelta {
  private readonly jalarService = inject(JalarService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  // Qué piezas recibe.
  readonly appSuelta = input.required<(p: PiezaJalada) => boolean>();
  readonly soltada = output<Soltada>();

  protected readonly lista = computed(() => !!this.jalarService.pieza() && this.appSuelta()(this.jalarService.pieza()!));
  protected readonly encima = computed(() => this.jalarService.encima() === this.el);

  constructor() {
    this.jalarService.registrar(this.el, {
      acepta: (p) => this.appSuelta()(p),
      recibe: (pieza, x, y) => this.soltada.emit({ pieza, x, y }),
    });
  }
}
