import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Mesa } from './escolares';

/** Niños comiendo en el comedor de su escuela. Es un dibujo: no descarga nada y aparece junto con la página. */
@Component({
  selector: 'app-comedor',
  imports: [Mesa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'comedor', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" focusable="false">
      <path d="M0 214 L150 112 L226 160 L352 66 L470 158 L560 112 L700 196 L860 92 L962 160 L1070 108 L1190 186 L1330 88 L1448 170 L1600 108 V300 H0Z" class="p-monte" />
      <path d="M352 66 L312 96 L334 92 L350 102 L368 90 L392 94Z M860 92 L824 120 L846 114 L862 124 L880 112 L896 114Z M1330 88 L1292 118 L1314 112 L1332 122 L1350 110 L1364 115Z" class="p-nieve" />
      <path d="M0 220 Q200 150 430 204 T880 196 T1290 204 T1600 182 V300 H0Z" class="p-colina" />

      <!-- Escuela -->
      <g transform="translate(150 132)">
        <path d="M128 -42 V36" stroke="#8b93a7" stroke-width="3" stroke-linecap="round" />
        <path d="M129 -42 h12 v22 h-12z M153 -42 h12 v22 h-12z" fill="#e01020" /><path d="M141 -42 h12 v22 h-12z" fill="#fff" />
        <rect x="0" y="30" width="200" height="72" rx="3" class="p-muro" />
        <path d="M-10 32 L24 6 H176 L210 32Z" class="p-techo" />
        <rect x="84" y="56" width="32" height="46" rx="2" class="p-copa2" />
        <g class="p-ventana"><rect x="16" y="50" width="24" height="22" rx="2" /><rect x="50" y="50" width="24" height="22" rx="2" /><rect x="126" y="50" width="24" height="22" rx="2" /><rect x="160" y="50" width="24" height="22" rx="2" /></g>
      </g>
      <!-- Árboles -->
      <g transform="translate(1330 236)"><rect x="-5" y="-46" width="10" height="46" rx="3" class="p-tronco" /><circle cy="-70" r="34" class="p-copa1" /><circle cx="24" cy="-54" r="22" class="p-copa1" /><circle cx="-24" cy="-52" r="20" class="p-copa1" /></g>
      <g transform="translate(1432 244)"><rect x="-4" y="-34" width="8" height="34" rx="3" class="p-tronco" /><circle cy="-52" r="25" class="p-copa2" /><circle cx="17" cy="-40" r="16" class="p-copa2" /><circle cx="-17" cy="-40" r="15" class="p-copa2" /></g>
      <g transform="translate(86 246)"><rect x="-4" y="-34" width="8" height="34" rx="3" class="p-tronco" /><circle cy="-52" r="25" class="p-copa1" /><circle cx="17" cy="-40" r="16" class="p-copa1" /><circle cx="-17" cy="-40" r="15" class="p-copa1" /></g>

      <path d="M0 246 Q400 226 800 238 T1600 236 V300 H0Z" class="p-suelo" />

      @if (luces()) {
        <!-- Guirnalda de focos sobre la mesa -->
        <g class="guirnalda">
          <defs><radialGradient id="luz-foco"><stop offset=".1" stop-color="#ffd977" stop-opacity=".75" /><stop offset="1" stop-color="#ffd977" stop-opacity="0" /></radialGradient></defs>
          <path d="M338 252 V34 M1262 252 V34" stroke="#8a6a4c" stroke-width="6" stroke-linecap="round" />
          <path d="M338 38 Q800 92 1262 38" fill="none" stroke="#77729a" stroke-width="2" />
          @for (f of focos; track f.x; let i = $index) {
            <g [attr.transform]="'translate(' + f.x + ' ' + f.y + ')'"><circle class="resplandor" cy="7" r="30" fill="url(#luz-foco)" [style.animation-delay]="-i * 0.6 + 's'" /><path d="M-2.5 -2 h5 v4 h-5z" fill="#2b2f4d" /><circle cy="7" r="5" fill="#ffe9a8" /></g>
          }
        </g>
      }

      <g app-mesa [paraguas]="lluvia()"></g>
      <path d="M0 294 Q800 286 1600 294 V300 H0Z" class="p-suelo" />
      @if (luces()) {
        @for (l of luciernagas; track l.x; let i = $index) {
          <circle class="luciernaga" [attr.cx]="l.x" [attr.cy]="l.y" r="2.6" [style.animation-delay]="-i * 1.3 + 's'" />
        }
      }
    </svg>
  `,
})
export class Comedor {
  /** De noche se encienden los focos, las ventanas de la escuela y las luciérnagas. */
  readonly luces = input(false);
  readonly lluvia = input(false);
  /** Repartidos sobre la curva del cable. */
  protected readonly focos = Array.from({ length: 13 }, (_, i) => {
    const t = (i + 0.7) / 13.4;
    const punto = (a: number, c: number, b: number) => Math.round((1 - t) ** 2 * a + 2 * (1 - t) * t * c + t ** 2 * b);
    return { x: punto(338, 800, 1262), y: punto(38, 92, 38) };
  });
  protected readonly luciernagas = [{ x: 250, y: 262 }, { x: 60, y: 232 }, { x: 520, y: 284 }, { x: 700, y: 288 }, { x: 930, y: 286 }, { x: 1100, y: 284 }, { x: 1300, y: 256 }, { x: 1390, y: 208 }, { x: 1510, y: 252 }];
}
