import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';

@Component({
  selector: 'app-pasos-alta',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]" aria-label="Pasos para un usuario nuevo">
      @for (p of PASOS; track p.n) {
        @if (p.n > 1) {
          <li aria-hidden="true" class="h-px w-8 bg-linea sm:w-12" [class.!bg-marca-400]="paso() > 1"></li>
        }
        <li class="flex items-center gap-2" [attr.aria-current]="paso() === p.n ? 'step' : null">
          <span
            class="inline-flex size-6 items-center justify-center rounded-full border text-[12px] font-semibold"
            [class]="
              paso() > p.n
                ? 'border-marca-600 bg-marca-600 text-white'
                : paso() === p.n
                  ? 'border-marca-600 text-marca-700 ring-4 ring-marca-100'
                  : 'border-linea text-tenue'
            ">
            @if (paso() > p.n) {
              <app-icono n="check" [tam]="13" />
            } @else {
              {{ p.n }}
            }
          </span>
          <span [class]="paso() === p.n ? 'font-semibold text-tinta' : 'text-tenue'"
            >{{ p.t }}
            @if (paso() > p.n) {
              <span class="solo-lector"> (hecho)</span>
            }
          </span>
        </li>
      }
    </ol>
  `,
})
export class PasosAlta {
  readonly paso = input<1 | 2>(1);

  protected readonly PASOS = [
    { n: 1, t: 'Crear la cuenta' },
    { n: 2, t: 'Qué podrá usar' },
  ];
}
