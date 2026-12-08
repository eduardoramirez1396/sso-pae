import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '@shared/ui/icono/icono';

const PESTANAS = [
  { t: 'Datos', url: '/datos', icono: 'lista', para: 'Lo que los sistemas mandan para que las reglas decidan.' },
  { t: 'Categorías', url: '/categorias', icono: 'capas', para: 'Para agrupar las reglas de cualquier proceso.' },
  { t: 'Normas', url: '/normas', icono: 'documento', para: 'Las que respaldan las reglas. Se eligen en el sustento.' },
  { t: 'A qué le pasa', url: '/alcances', icono: 'lluvia', para: 'Lo que una situación puede afectar. Se elige al crearla.' },
  { t: 'Feriados', url: '/feriados', icono: 'calendario', para: 'Los días que no se cuentan como hábiles.' },
];

// Lo que se registra una vez y sirve para todos los procesos.
@Component({
  selector: 'app-pestanas-catalogo',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mt-3 flex flex-wrap items-center gap-x-4 gap-y-2' },
  template: `
    <nav class="inline-flex max-w-full overflow-x-auto rounded-xl bg-slate-100 p-1" aria-label="Catálogos">
      @for (p of PESTANAS; track p.url) {
        <a
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13.5px] max-sm:px-2.5"
          [class]="p.url === actual() ? 'bg-white font-semibold text-marca-700 shadow-sm' : 'text-tinta-2'"
          [routerLink]="p.url"
          [attr.aria-current]="p.url === actual() ? 'page' : null">
          <app-icono [n]="p.icono" [tam]="15" class="max-sm:!hidden" /> {{ p.t }}
        </a>
      }
    </nav>
    <p class="text-[13.5px] text-tinta-2">{{ para() }}</p>
  `,
})
export class PestanasCatalogo {
  readonly actual = input.required<string>();

  protected readonly PESTANAS = PESTANAS;
  protected readonly para = computed(() => PESTANAS.find((p) => p.url === this.actual())?.para);
}
