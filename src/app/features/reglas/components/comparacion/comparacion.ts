import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Diferencia } from '../../utils/diferencias.util';

// Cómo estaba y cómo queda, lado a lado. Solo lo que cambió.
@Component({
  selector: 'app-comparacion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div role="table" aria-label="Cambios">
      <div
        role="row"
        class="grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-4 pb-2 text-[12.5px] font-semibold text-tenue max-md:hidden md:grid">
        <span role="columnheader">Qué cambió</span><span role="columnheader">{{ antes() }}</span
        ><span role="columnheader">{{ ahora() }}</span>
      </div>
      @for (d of cambios(); track d.campo) {
        <div
          role="row"
          class="grid gap-x-3 gap-y-1.5 border-t border-linea px-4 py-3 text-[13.5px] md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)]">
          <span role="rowheader" class="font-medium">{{ d.campo }}</span>
          <span role="cell" class="rounded-md bg-red-50 px-2.5 py-1.5 text-red-900"
            ><small class="block text-[11.5px] text-red-700 md:hidden">{{ antes() }}</small
            >{{ d.antes }}</span
          >
          <span role="cell" class="rounded-md bg-emerald-50 px-2.5 py-1.5 text-emerald-900"
            ><small class="block text-[11.5px] text-emerald-700 md:hidden">{{ ahora() }}</small
            >{{ d.ahora }}</span
          >
        </div>
      } @empty {
        <p class="border-t border-linea px-4 py-5 text-center text-tenue">No hay cambios.</p>
      }
    </div>
  `,
})
export class Comparacion {
  readonly cambios = input.required<Diferencia[]>();
  readonly antes = input('Antes');
  readonly ahora = input('Después');
}
