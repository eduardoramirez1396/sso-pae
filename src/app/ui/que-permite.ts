import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SegApi } from '../nucleo/seg-api';

/** Lo que deja hacer un perfil, por módulo: para saber qué se pide o qué se aprueba. */
@Component({
  selector: 'app-que-permite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (modulos().length) {
      <ul class="divide-y divide-linea rounded-xl border border-linea">
        @for (m of modulos(); track m.nombre) {
          <li class="px-3.5 py-2.5">
            <b class="text-[13.5px]">{{ m.nombre }}</b>
            <dl class="mt-1 space-y-1 text-[13px]">
              @for (o of m.opciones; track o.nombre) {
                <div class="sm:flex sm:gap-3"><dt class="text-tinta-2 sm:w-44 sm:shrink-0">{{ o.nombre }}</dt><dd>{{ o.acciones.join(', ') }}</dd></div>
              }
            </dl>
          </li>
        }
      </ul>
    } @else {
      <p class="rounded-xl border border-linea px-3.5 py-2.5 text-[13.5px]">{{ descripcion() }}</p>
    }
  `,
})
export class QuePermite {
  private readonly seg = inject(SegApi);
  readonly perfil = input.required<string>();
  protected readonly modulos = computed(() => this.seg.modulosDe(this.perfil()));
  protected readonly descripcion = computed(() => this.seg.perfil(this.perfil())?.descripcion ?? '');
}
