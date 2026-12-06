import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Cielo, momentoActual } from './cielo';
import { DePie, Mesa, Persona, Busto } from './escolares';

/**
 * Fondo suave de la consola: el mismo cielo de Sistemas, muy claro, y al pie tres escenas que se turnan
 * (el desayuno, la llegada al colegio y la clase con el profesor). Queda detrás de las tarjetas y no se puede tocar.
 */
@Component({
  selector: 'app-fondo',
  imports: [Cielo, Mesa, DePie, Busto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fondo-consola', '[class]': 'momento()', 'aria-hidden': 'true' },
  template: `
    <div class="fondo-lienzo">
      <app-cielo [momento]="momento()" />
      <svg class="fondo-patio" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" focusable="false">
        <path d="M0 214 L150 132 L226 170 L352 96 L470 168 L560 132 L700 196 L860 112 L962 170 L1070 128 L1190 186 L1330 108 L1448 180 L1600 128 V300 H0Z" class="p-monte" />
        <path d="M0 220 Q200 160 430 208 T880 200 T1290 208 T1600 188 V300 H0Z" class="p-colina" />
        @for (a of arboles; track a.x) {
          <g [attr.transform]="'translate(' + a.x + ' 246) scale(' + a.t + ')'"><rect x="-5" y="-46" width="10" height="46" rx="3" class="p-tronco" /><g class="copa"><circle cy="-70" r="34" class="p-copa1" /><circle cx="24" cy="-54" r="22" class="p-copa1" /><circle cx="-24" cy="-52" r="20" class="p-copa1" /></g></g>
        }
        <path d="M0 246 Q400 230 800 240 T1600 238 V300 H0Z" class="p-suelo" />

        <g class="turno"><g app-mesa></g></g>

        <g class="turno dos">
          <g transform="translate(560 88)">
            <path d="M-46 160 V-26" stroke="#8b93a7" stroke-width="4" stroke-linecap="round" /><g class="bandera"><path d="M-44 -24 h15 v28 h-15z M-14 -24 h15 v28 h-15z" fill="#e01020" /><path d="M-29 -24 h15 v28 h-15z" fill="#fff" /></g>
            <rect y="50" width="480" height="112" rx="3" class="p-muro" /><path d="M-16 52 L28 16 H452 L496 52Z" class="p-techo" /><path d="M160 52 L240 -10 L320 52Z" class="p-techo" /><path d="M188 54 L240 14 L292 54Z" class="p-muro" /><circle cx="240" cy="40" r="10" fill="#fff" stroke="#8b93a7" stroke-width="2.5" /><path d="M240 34 V40 H245" fill="none" stroke="#4d4a5e" stroke-width="2" stroke-linecap="round" />
            <rect x="210" y="84" width="60" height="78" rx="3" class="p-copa2" /><circle cx="260" cy="126" r="3" fill="#fff" />
            <g class="p-ventana"><rect x="30" y="78" width="46" height="38" rx="3" /><rect x="112" y="78" width="46" height="38" rx="3" /><rect x="322" y="78" width="46" height="38" rx="3" /><rect x="404" y="78" width="46" height="38" rx="3" /></g>
          </g>
          <g transform="translate(880 272) scale(.78)"><g app-de-pie [persona]="profesora" [adulto]="true" brazo="saluda"></g></g>
          <g transform="translate(466 280) scale(.8)"><g app-de-pie [persona]="ninos[0]" brazo="saluda" mochila="#f0a93a"></g></g>
          <g transform="translate(650 284) scale(.8)"><g class="salto"><g app-de-pie [persona]="ninos[1]" [falda]="true" mochila="#7a5cc0"></g></g></g>
          <g transform="translate(1060 284) scale(.8)"><g app-de-pie [persona]="ninos[2]"></g></g>
          <g transform="translate(1146 278)"><g class="pelota"><circle r="13" fill="#fff" stroke="#8b93a7" stroke-width="2" /><path d="M0 -6 L6 -1 L4 6 H-4 L-6 -1Z" fill="#4d4a5e" /></g></g>
          <g transform="translate(1232 280) scale(.8)"><g class="salto tarde"><g app-de-pie [persona]="ninos[3]" [falda]="true" brazo="saluda"></g></g></g>
        </g>

        <g class="turno tres">
          <path d="M474 252 L500 60 M766 252 L740 60" stroke="#b98a55" stroke-width="8" stroke-linecap="round" />
          <rect x="460" y="46" width="320" height="158" rx="7" fill="#c9975c" /><rect x="469" y="55" width="302" height="140" rx="3" fill="#3d7d67" />
          <text x="494" y="112" class="tiza">2 + 3 = 5</text>
          <g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M506 150 q-12 -10 -20 4 q-4 18 12 24 q8 2 8 -1 q0 3 8 1 q16 -6 12 -24 q-8 -14 -20 -4 q0 -9 7 -13" /><path class="trazo" d="M568 178 L598 150 L628 178 M576 172 V184 H620 V172 M592 184 V170 H604 V184 M672 150 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 M672 130 v-5 M672 175 v-5 M692 150 h5 M647 150 h5" /></g>
          <g transform="translate(880 276) scale(.84)"><g app-de-pie [persona]="profesor" [adulto]="true" brazo="senala"></g></g>
          @for (c of carpetas; track c.x; let i = $index) {
            <g [attr.transform]="'translate(' + c.x + ' 232) scale(.84)'">
              @if (c.mano) {
                <g class="saludo lento" [style.animation-delay]="-i + 's'"><path d="M33 -20 Q48 -44 43 -84" class="manga" [attr.stroke]="ninos[c.n].ropa" /><circle cx="42" cy="-94" r="8" [attr.fill]="ninos[c.n].piel" /></g>
              }
              <g app-busto [persona]="ninos[c.n]"></g>
              <path d="M-58 8 H58 L68 30 H-68Z" fill="#f3d9b1" /><rect x="-68" y="30" width="136" height="9" rx="3" fill="#d8a66b" /><path d="M-56 39 h11 v30 h-11z M45 39 h11 v30 h-11z" fill="#c08d54" /><path d="M-24 14 L0 18 L24 14 V24 L0 28 L-24 24Z" fill="#fff" stroke="#9fb0cc" stroke-width="1.5" />
            </g>
          }
        </g>
        <path d="M0 294 Q800 288 1600 294 V300 H0Z" class="p-suelo" />
      </svg>
    </div>
  `,
})
export class Fondo {
  protected readonly momento = momentoActual();
  protected readonly arboles = [{ x: 96, t: 1.1 }, { x: 214, t: 0.8 }, { x: 1392, t: 1.15 }, { x: 1510, t: 0.85 }];
  protected readonly profesor: Persona = { piel: '#c98a5e', pelo: '#4b4038', ropa: '#3f6ea8', peinado: 'corto', ojos: 'abiertos', lentes: true, corbata: '#d9404a' };
  protected readonly profesora: Persona = { piel: '#dba47a', pelo: '#3a2823', ropa: '#0c9546', peinado: 'largo', ojos: 'felices' };
  protected readonly ninos: Persona[] = [
    { piel: '#c98a5e', pelo: '#2a211f', ropa: '#c8322f', peinado: 'corto', traje: 'sierra', ojos: 'felices' },
    { piel: '#b97a50', pelo: '#1f1a1c', ropa: '#d9404a', peinado: 'trenzas', ojos: 'felices' },
    { piel: '#dba47a', pelo: '#4a3025', ropa: '#0c9546', peinado: 'rulos', ojos: 'abiertos' },
    { piel: '#a96b45', pelo: '#1f1a1c', ropa: '#17807f', peinado: 'trenzas', traje: 'puno', ojos: 'felices' },
  ];
  protected readonly carpetas = [{ x: 1040, n: 1, mano: true }, { x: 1192, n: 2, mano: false }, { x: 1344, n: 3, mano: true }, { x: 366, n: 0, mano: true }];
}
