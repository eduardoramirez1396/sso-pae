import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { Icono } from '../icono/icono';

export interface OpcionTarjeta {
  id: string;
  t: string;
  ejemplo: string;
  icono: string;
}

// Elegir uno entre pocos, todos del mismo tamaño y con su ejemplo a la vista.
@Component({
  selector: 'app-opciones-tarjeta',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid auto-rows-fr gap-2 sm:grid-cols-2', role: 'group', '[class]': 'columnas()' },
  template: `
    @for (o of opciones(); track o.id) {
      <button
        type="button"
        class="flex gap-3 rounded-xl border p-3.5 text-left disabled:opacity-60"
        [class]="valor() === o.id ? 'border-marca-500 bg-marca-50 ring-2 ring-marca-100' : 'border-linea bg-white hover:border-marca-300'"
        [class.items-start]="!!o.ejemplo"
        [class.items-center]="!o.ejemplo"
        [disabled]="fijo() && valor() !== o.id"
        [attr.aria-pressed]="valor() === o.id"
        (click)="valor.set(o.id)">
        <app-icono [n]="o.icono" [tam]="22" [class]="valor() === o.id ? 'text-marca-700' : 'text-tenue'" />
        <span class="min-w-0"
          ><b class="block text-[14px]">{{ o.t }}</b
          ><span class="mt-0.5 block text-[12.5px] text-tenue empty:hidden">{{ o.ejemplo }}</span></span
        >
      </button>
    }
    <ng-content />
  `,
})
export class OpcionesTarjeta<T extends string = string> {
  readonly opciones = input.required<(OpcionTarjeta & { id: T })[]>();
  readonly valor = model.required<T>();
  readonly fijo = input(false);
  readonly columnas = input('lg:grid-cols-4');
}
