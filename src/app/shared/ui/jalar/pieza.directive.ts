import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';
import { PiezaJalada } from './jalar.model';
import { JalarService } from './jalar.service';
import { seguir } from './seguir.util';

// Se jala con el mouse, el dedo o el lápiz. Si solo se toca, cuenta como un clic.
@Directive({
  selector: '[appPieza]',
  host: {
    class: 'touch-none cursor-grab select-none',
    '(pointerdown)': 'bajar($event)',
    '(dragstart)': '$event.preventDefault()',
  },
})
export class Pieza {
  private readonly jalarService = inject(JalarService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly appPieza = input.required<PiezaJalada>();

  private fantasma: HTMLElement | null = null;
  private parar = () => {};

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.parar();
      this.dejar();
    });
  }

  protected bajar(e: PointerEvent): void {
    if (e.button || (this.el as HTMLButtonElement).disabled) return;
    this.parar = seguir(e, {
      empezar: () => this.tomar(),
      mover: (x, y) => {
        this.fantasma!.style.transform = `translate(${x + 10}px, ${y + 8}px)`;
        this.jalarService.mover(x, y);
      },
      soltar: (x, y) => {
        this.dejar();
        this.jalarService.soltar(x, y);
      },
      cancelar: () => {
        this.dejar();
        this.jalarService.cancelar();
      },
    });
  }

  private tomar(): void {
    this.fantasma = document.createElement('div');
    this.fantasma.className = 'pieza-fantasma';
    this.fantasma.textContent = this.appPieza().t;
    document.body.append(this.fantasma);
    this.el.classList.add('pieza-jalada');
    this.jalarService.pieza.set(this.appPieza());
  }

  private dejar(): void {
    this.fantasma?.remove();
    this.fantasma = null;
    this.el.classList.remove('pieza-jalada');
  }
}
