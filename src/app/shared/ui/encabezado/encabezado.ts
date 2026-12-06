import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-encabezado',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Migas de pan" class="mb-2 hidden sm:block">
      <ol class="flex flex-wrap items-center gap-1 text-[12.5px] text-tenue">
        @for (m of interfazService.migas(); track $index; let ultimo = $last) {
          <li class="flex items-center gap-1">
            @if (m.url && !ultimo) {
              <a [routerLink]="m.url.split('?')[0]" [queryParams]="consulta(m.url)" class="hover:text-marca-700 hover:underline">{{
                m.t
              }}</a>
            } @else {
              <span [attr.aria-current]="ultimo ? 'page' : null" class="text-tinta-2">{{ m.t }}</span>
            }
            @if (!ultimo) {
              <app-icono n="chevron-der" [tam]="13" />
            }
          </li>
        }
      </ol>
    </nav>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <h1 class="text-[22px] font-semibold tracking-tight text-tinta">{{ titulo() }}</h1>
      </div>
      <div class="flex flex-wrap gap-2"><ng-content /></div>
    </div>
  `,
})
export class Encabezado {
  protected readonly interfazService = inject(InterfazService);

  readonly titulo = input.required<string>();
  readonly sub = input('');

  protected consulta(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
}
