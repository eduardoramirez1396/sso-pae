import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: '[app-taza]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g>
      <path d="M9 8 q10 -1 9 6 q-1 7 -10 6" fill="none" stroke="#b3262c" stroke-width="3.4" />
      <path d="M-11 2 H11 L9 25 H-9Z" fill="#d9322f" />
      <path d="M-10.2 11 l4 3.4 l4 -3.4 l4 3.4 l4 -3.4 l4 3.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" />
      <ellipse cy="2" rx="11" ry="3.4" fill="#f3e3d3" />
      <ellipse cy="2.4" rx="8.8" ry="2.4" fill="#5b3324" />
    </svg:g>
  `,
})
export class Taza {}
