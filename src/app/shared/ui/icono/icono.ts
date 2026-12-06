import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TRAZOS_ICONO } from './trazos-icono.data';

@Component({
  selector: 'app-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `<svg
    [attr.width]="tam()"
    [attr.height]="tam()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    [attr.stroke-width]="grosor()"
    stroke-linecap="round"
    stroke-linejoin="round"
    [innerHTML]="svg()"></svg>`,
})
export class Icono {
  private readonly san = inject(DomSanitizer);

  readonly n = input.required<string>();
  readonly tam = input(18);
  readonly grosor = input(1.8);

  protected readonly svg = computed<SafeHtml>(() => this.san.bypassSecurityTrustHtml(TRAZOS_ICONO[this.n()] ?? TRAZOS_ICONO['info']));
}
