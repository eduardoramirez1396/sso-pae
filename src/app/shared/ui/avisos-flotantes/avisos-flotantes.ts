import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-avisos',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed inset-x-3 top-3 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:w-96"
      aria-live="polite"
      role="status">
      @for (a of interfazService.avisos(); track a.id) {
        <div
          class="animar-aparecer pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white p-3"
          [class]="borde(a.tono)">
          <span class="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full" [class]="fondo(a.tono)"
            ><app-icono [n]="icono(a.tono)" [tam]="16"
          /></span>
          <div class="min-w-0 flex-1">
            <p class="font-medium text-tinta">{{ a.texto }}</p>
            @if (a.detalle) {
              <p class="text-[12.5px] text-tenue">{{ a.detalle }}</p>
            }
          </div>
          <button type="button" class="btn-icono size-7" aria-label="Cerrar aviso" (click)="interfazService.cerrarAviso(a.id)">
            <app-icono n="x" [tam]="15" />
          </button>
        </div>
      }
    </div>
  `,
})
export class Avisos {
  protected readonly interfazService = inject(InterfazService);

  protected icono(t: string): string {
    return t === 'peligro' ? 'alerta' : t === 'aviso' ? 'alerta' : t === 'ok' ? 'check' : 'info';
  }

  protected borde(t: string): string {
    return t === 'peligro' ? 'border-red-200' : t === 'aviso' ? 'border-amber-200' : t === 'ok' ? 'border-emerald-200' : 'border-sky-200';
  }

  protected fondo(t: string): string {
    return t === 'peligro'
      ? 'bg-red-50 text-red-700'
      : t === 'aviso'
        ? 'bg-amber-50 text-amber-700'
        : t === 'ok'
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-sky-50 text-sky-700';
  }
}
