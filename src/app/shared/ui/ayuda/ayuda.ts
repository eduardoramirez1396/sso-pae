import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';

let secuencia = 0;

@Component({
  selector: 'app-ayuda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'ayuda',
    '[class.izq]': "lado() === 'izq'",
    '[class.abierta]': 'abierta()',
    '(document:click)': 'fuera($event)',
    '(keydown.escape)': 'abierta.set(false)',
  },
  template: `<button
      type="button"
      class="ayuda-boton"
      [attr.aria-label]="'¿Qué es ' + (titulo() || 'esto') + '?'"
      [attr.aria-describedby]="id"
      [attr.aria-expanded]="abierta()"
      (click)="alternar($event)">
      ?</button
    ><span class="ayuda-globo" role="tooltip" [id]="id">
      @if (titulo()) {
        <b>{{ titulo() }}</b>
      }
      {{ texto() }}</span
    >`,
})
export class Ayuda {
  private readonly el = inject(ElementRef<HTMLElement>);

  readonly texto = input.required<string>();
  readonly titulo = input('');
  readonly lado = input<'centro' | 'izq'>('centro');

  protected readonly abierta = signal(false);
  protected readonly id = `ayuda-${++secuencia}`;

  protected alternar(e: Event): void {
    e.preventDefault();
    e.stopPropagation();
    this.abierta.update((v) => !v);
  }

  protected fuera(e: Event): void {
    if (this.abierta() && !this.el.nativeElement.contains(e.target as Node)) this.abierta.set(false);
  }
}
