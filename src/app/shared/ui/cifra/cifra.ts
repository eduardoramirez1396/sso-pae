import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-cifra',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <a
      [routerLink]="url()"
      [queryParams]="q()"
      class="tarjeta flex h-full items-start gap-3 p-4 transition-colors hover:border-marca-200 hover:bg-marca-50/40">
      <span class="inline-flex size-10 items-center justify-center rounded-xl" [class]="color()"
        ><app-icono [n]="icono()" [tam]="20"
      /></span>
      <span class="min-w-0">
        <span class="block text-[12.5px] text-tenue">{{ etiqueta() }}</span>
        <span class="block text-[24px] leading-tight font-semibold text-tinta num">{{ valor() }}</span>
        @if (nota()) {
          <span class="mt-0.5 block text-[12px] leading-snug text-tenue">{{ nota() }}</span>
        }
      </span>
    </a>
  `,
})
export class Cifra {
  readonly etiqueta = input.required<string>();
  readonly valor = input.required<string | number>();
  readonly icono = input('info');
  readonly nota = input('');
  readonly url = input('/admin');
  readonly q = input<Record<string, string> | null>(null);
  readonly tono = input<'marca' | 'ok' | 'aviso' | 'peligro' | 'info'>('marca');

  protected readonly color = computed(
    () =>
      ({
        marca: 'bg-marca-50 text-marca-700',
        ok: 'bg-emerald-50 text-emerald-700',
        aviso: 'bg-amber-50 text-amber-700',
        peligro: 'bg-red-50 text-red-700',
        info: 'bg-sky-50 text-sky-700',
      })[this.tono()],
  );
}
