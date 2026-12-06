import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-giro-pae',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'giro-pae', '[style.--t]': 'tam()', 'aria-hidden': 'true' },
  template: `
    <span class="giro-plano p1"><span class="giro-orbita o1"></span></span>
    <span class="giro-plano p2"><span class="giro-orbita o2"></span></span>
    <span class="giro-plano p3"><span class="giro-orbita o3"></span></span>
    <span class="giro-logo"><img src="/marca/pae.png" alt="" width="83" height="48" /></span>
  `,
})
export class GiroPae {
  readonly tam = input('clamp(96px, 30vw, 136px)');
}
