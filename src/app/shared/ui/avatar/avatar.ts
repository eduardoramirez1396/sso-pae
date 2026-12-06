import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `@if (foto()) {
      <img
        [src]="foto()"
        alt=""
        class="rounded-full bg-slate-100 object-cover ring-1 ring-white"
        [style.width.px]="tam()"
        [style.height.px]="tam()" />
    } @else {
      <span
        class="inline-flex items-center justify-center rounded-full font-semibold ring-1 ring-white"
        [class]="color()"
        [style.width.px]="tam()"
        [style.height.px]="tam()"
        [style.font-size.px]="tam() * 0.38"
        >{{ iniciales() }}</span
      >
    }`,
})
export class Avatar {
  readonly nombre = input.required<string>();
  readonly foto = input<string | undefined>();
  readonly tam = input(36);

  protected readonly color = computed(() => {
    const paleta = [
      'bg-marca-100 text-marca-700',
      'bg-sky-100 text-sky-700',
      'bg-teal-100 text-teal-700',
      'bg-amber-100 text-amber-800',
      'bg-rose-100 text-rose-700',
      'bg-emerald-100 text-emerald-700',
      'bg-indigo-100 text-indigo-700',
      'bg-orange-100 text-orange-700',
    ];
    let h = 0;
    for (const c of this.nombre()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return paleta[h % paleta.length];
  });
  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase(),
  );
}
