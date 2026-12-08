import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-elegir-icono',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap gap-2', role: 'group' },
  template: `
    @for (i of opciones(); track i.id) {
      <button
        type="button"
        class="inline-flex size-10 items-center justify-center rounded-xl border disabled:opacity-60"
        [class]="
          valor() === i.id
            ? 'border-marca-500 bg-marca-50 text-marca-700 ring-2 ring-marca-100'
            : 'border-linea text-tinta-2 hover:border-marca-300'
        "
        [disabled]="fijo()"
        [attr.aria-pressed]="valor() === i.id"
        [attr.aria-label]="i.t"
        [title]="i.t"
        (click)="valor.set(i.id)">
        <app-icono [n]="i.id" [tam]="19" />
      </button>
    }
  `,
})
export class ElegirIcono {
  readonly opciones = input.required<{ id: string; t: string }[]>();
  readonly valor = model.required<string>();
  readonly fijo = input(false);
}
