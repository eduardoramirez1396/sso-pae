import { ChangeDetectionStrategy, Component, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { Icono } from '../icono/icono';

// Una lista corta que se escribe a mano: cada una queda a la vista y nada la tapa.
@Component({
  selector: 'app-etiquetas',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="selector !pr-3 focus-within:border-marca-500 focus-within:ring-2 focus-within:ring-marca-100" (click)="caja.focus()">
      @for (v of valores(); track v) {
        <span class="chip-sel animar-aparecer" [class.opacity-60]="repetida() === v">
          {{ v }}
          @if (!fijas().includes(v)) {
            <button
              type="button"
              class="-mr-1 inline-flex size-4 items-center justify-center rounded-full hover:bg-marca-200"
              [attr.aria-label]="'Quitar ' + v"
              (click)="quitar(v)">
              <app-icono n="x" [tam]="11" />
            </button>
          }
        </span>
      }
      <input
        #caja
        class="min-w-44 flex-1 bg-transparent py-0.5 outline-none placeholder:text-slate-400"
        maxlength="60"
        autocomplete="off"
        [id]="idCampo()"
        [placeholder]="valores().length ? otra() : placeholder()"
        [attr.aria-describedby]="idCampo() + '-aviso'"
        (input)="repetida.set('')"
        (keydown.enter)="$event.preventDefault(); agregar()"
        (keydown.backspace)="alBorrar()"
        (blur)="agregar()" />
    </div>
    <p class="error-campo" aria-live="polite" [id]="idCampo() + '-aviso'">{{ repetida() ? repetida() + ' ya está.' : '' }}</p>
  `,
})
export class Etiquetas {
  readonly valores = model.required<string[]>();
  readonly idCampo = input.required<string>();
  readonly placeholder = input('Escribe una y pulsa Enter');
  readonly otra = input('Escribe otra');
  // Las que ya no se pueden quitar.
  readonly fijas = input<string[]>([]);

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  protected readonly repetida = signal('');

  // También al salir del campo, para que no se pierda lo escrito.
  protected agregar(): void {
    const caja = this.caja().nativeElement;
    const v = textoCatalogo(caja.value);
    if (!v) return;
    const ya = this.valores().find((x) => sinTildes(x) === sinTildes(v));
    this.repetida.set(ya ?? '');
    if (!ya) this.valores.set([...this.valores(), v]);
    caja.value = '';
  }

  protected alBorrar(): void {
    const v = this.valores().at(-1);
    if (v && !this.caja().nativeElement.value) this.quitar(v);
  }

  protected quitar(v: string): void {
    if (!this.fijas().includes(v)) this.valores.set(this.valores().filter((x) => x !== v));
  }
}
