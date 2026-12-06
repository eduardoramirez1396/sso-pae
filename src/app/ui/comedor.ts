import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Escolar {
  x: number;
  piel: string;
  pelo: string;
  ropa: string;
  peinado: 'corto' | 'largo' | 'trenzas' | 'rulos';
  come: boolean;
  ojos: 'abiertos' | 'felices';
  plato: 'arroz' | 'sopa' | 'fruta';
}

/** Niños comiendo en el comedor de su escuela. Es un dibujo: no descarga nada y aparece junto con la página. */
@Component({
  selector: 'app-comedor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'comedor', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" focusable="false">
      <circle cx="1250" cy="84" r="38" fill="#fbe3a4" />
      <path d="M0 214 L150 112 L226 160 L352 66 L470 158 L560 112 L700 196 L860 92 L962 160 L1070 108 L1190 186 L1330 88 L1448 170 L1600 108 V300 H0Z" fill="#e3f1e8" />
      <path d="M352 66 L312 96 L334 92 L350 102 L368 90 L392 94Z M860 92 L824 120 L846 114 L862 124 L880 112 L896 114Z M1330 88 L1292 118 L1314 112 L1332 122 L1350 110 L1364 115Z" fill="#fff" />
      <path d="M0 220 Q200 150 430 204 T880 196 T1290 204 T1600 182 V300 H0Z" fill="#cde9d6" />

      <!-- Escuela -->
      <g transform="translate(150 132)">
        <path d="M128 -42 V36" stroke="#8b93a7" stroke-width="3" stroke-linecap="round" />
        <path d="M129 -42 h12 v22 h-12z M153 -42 h12 v22 h-12z" fill="#e01020" /><path d="M141 -42 h12 v22 h-12z" fill="#fff" />
        <rect x="0" y="30" width="200" height="72" rx="3" fill="#fff" />
        <path d="M-10 32 L24 6 H176 L210 32Z" fill="#d9674e" />
        <rect x="84" y="56" width="32" height="46" rx="2" fill="#3aab69" />
        <g fill="#bfe0f5"><rect x="16" y="50" width="24" height="22" rx="2" /><rect x="50" y="50" width="24" height="22" rx="2" /><rect x="126" y="50" width="24" height="22" rx="2" /><rect x="160" y="50" width="24" height="22" rx="2" /></g>
      </g>
      <!-- Árboles -->
      <g transform="translate(1330 236)"><rect x="-5" y="-46" width="10" height="46" rx="3" fill="#a5764d" /><circle cy="-70" r="34" fill="#69c28d" /><circle cx="24" cy="-54" r="22" fill="#69c28d" /><circle cx="-24" cy="-52" r="20" fill="#69c28d" /></g>
      <g transform="translate(1432 244)"><rect x="-4" y="-34" width="8" height="34" rx="3" fill="#a5764d" /><circle cy="-52" r="25" fill="#3aab69" /><circle cx="17" cy="-40" r="16" fill="#3aab69" /><circle cx="-17" cy="-40" r="15" fill="#3aab69" /></g>
      <g transform="translate(86 246)"><rect x="-4" y="-34" width="8" height="34" rx="3" fill="#a5764d" /><circle cy="-52" r="25" fill="#69c28d" /><circle cx="17" cy="-40" r="16" fill="#69c28d" /><circle cx="-17" cy="-40" r="15" fill="#69c28d" /></g>

      <path d="M0 246 Q400 226 800 238 T1600 236 V300 H0Z" fill="#a6dcb8" />

      <!-- Escolares -->
      @for (n of escolares; track n.x) {
        <g [attr.transform]="'translate(' + n.x + ' 222)'">
          @if (n.peinado === 'largo') {
            <path d="M-29 -84 Q-30 -117 0 -117 Q30 -117 29 -84 L32 -50 Q22 -44 16 -52 H-16 Q-22 -44 -32 -50Z" [attr.fill]="n.pelo" />
          }
          @if (n.peinado === 'trenzas') {
            <g [attr.fill]="n.pelo"><ellipse cx="-30" cy="-66" rx="7" ry="9" /><ellipse cx="-32" cy="-52" rx="6.5" ry="8.5" /><ellipse cx="-33" cy="-39" rx="5.5" ry="7.5" /><ellipse cx="30" cy="-66" rx="7" ry="9" /><ellipse cx="32" cy="-52" rx="6.5" ry="8.5" /><ellipse cx="33" cy="-39" rx="5.5" ry="7.5" /></g>
          }
          <path d="M-38 12 V-20 Q-38 -50 -12 -53 H12 Q38 -50 38 -20 V12Z" [attr.fill]="n.ropa" />
          <path d="M-8 -66 H8 V-52 Q0 -42 -8 -52Z" [attr.fill]="n.piel" style="filter: brightness(.9)" />
          <path d="M-14 -54 L0 -38 L-7 -32 L-21 -50Z M14 -54 L0 -38 L7 -32 L21 -50Z" fill="#fff" />
          @if (n.peinado === 'trenzas') {
            <path d="M-36 -33 h6 M30 -33 h6" stroke="#fff" stroke-width="4" stroke-linecap="round" />
          }
          <circle cx="-25" cy="-83" r="5.5" [attr.fill]="n.piel" /><circle cx="25" cy="-83" r="5.5" [attr.fill]="n.piel" />
          <ellipse cy="-84" rx="25.5" ry="27" [attr.fill]="n.piel" />
          @switch (n.peinado) {
            @case ('corto') {
              <path d="M-27 -86 Q-30 -118 2 -117 Q30 -116 27 -86 Q22 -98 10 -101 Q-2 -95 -16 -99 Q-24 -95 -27 -86Z" [attr.fill]="n.pelo" />
            }
            @case ('rulos') {
              <g [attr.fill]="n.pelo"><circle cx="-20" cy="-100" r="11" /><circle cx="-8" cy="-109" r="12" /><circle cx="8" cy="-110" r="12" /><circle cx="20" cy="-100" r="11" /><circle cx="-26" cy="-90" r="7" /><circle cx="26" cy="-90" r="7" /><circle cy="-102" r="9" /></g>
            }
            @default {
              <path d="M-27 -84 Q-29 -117 0 -116 Q29 -117 27 -84 Q20 -99 0 -105 Q-20 -99 -27 -84Z" [attr.fill]="n.pelo" />
            }
          }
          @if (n.ojos === 'abiertos') {
            <circle cx="-9.5" cy="-83" r="2.7" fill="#2a2430" /><circle cx="9.5" cy="-83" r="2.7" fill="#2a2430" />
          } @else {
            <path d="M-14 -82 q4.5 -6 9 0 M5 -82 q4.5 -6 9 0" fill="none" stroke="#2a2430" stroke-width="2.3" stroke-linecap="round" />
          }
          <circle cx="-16" cy="-74" r="4.6" fill="#ee6b5b" opacity=".32" /><circle cx="16" cy="-74" r="4.6" fill="#ee6b5b" opacity=".32" />
          @if (n.come) {
            <ellipse cy="-70" rx="4.2" ry="3.6" fill="#8e2f35" />
          } @else {
            <path d="M-8 -72 Q0 -60 8 -72Z" fill="#8e2f35" />
          }
        </g>
      }

      <!-- Mesa -->
      <path d="M372 228 H1228 L1254 258 H346Z" fill="#f3d9b1" />
      <rect x="346" y="258" width="908" height="12" rx="3" fill="#d8a66b" />
      <path d="M394 270 h16 v30 h-16z M1190 270 h16 v30 h-16z M792 270 h16 v30 h-16z" fill="#c08d54" />

      @for (n of escolares; track n.x; let i = $index) {
        <g [attr.transform]="'translate(' + n.x + ' 222)'">
          <!-- Plato -->
          <ellipse cy="24" rx="31" ry="8" fill="#000" opacity=".07" />
          @switch (n.plato) {
            @case ('arroz') {
              <ellipse cy="20" rx="31" ry="8.5" fill="#fff" /><path d="M-22 19 Q-16 3 -2 6 Q4 10 4 20 Q-10 24 -22 19Z" fill="#fff6dc" /><path d="M2 20 Q4 8 14 9 Q24 12 22 19 Q12 24 2 20Z" fill="#c9733f" /><circle cx="-4" cy="17" r="2.4" fill="#3aab69" /><circle cx="2" cy="14" r="2.4" fill="#f08a3c" /><circle cx="-10" cy="12" r="2.2" fill="#3aab69" />
            }
            @case ('sopa') {
              <path d="M-27 10 H27 Q25 29 8 30 H-8 Q-25 29 -27 10Z" fill="#fff" /><ellipse cy="10" rx="27" ry="6.5" fill="#f2b84b" /><circle cx="-9" cy="10" r="2.6" fill="#3aab69" /><circle cx="8" cy="11.5" r="2.6" fill="#f08a3c" /><circle cx="1" cy="8" r="2.2" fill="#fff3cf" />
              <path class="vapor" d="M-8 0 q-5 -7 0 -13 q5 -6 0 -13" /><path class="vapor" style="animation-delay: 1.4s" d="M8 0 q-5 -7 0 -13 q5 -6 0 -13" />
            }
            @case ('fruta') {
              <ellipse cy="20" rx="31" ry="8.5" fill="#fff" /><circle cx="-9" cy="10" r="10" fill="#dd3b3b" /><path d="M-9 1 q1 -5 5 -6" stroke="#7a4a2b" stroke-width="2" fill="none" stroke-linecap="round" /><path d="M2 18 Q18 18 24 4 Q28 18 14 23 Q6 25 2 18Z" fill="#f6c83a" />
            }
          }
          <!-- Vaso de leche -->
          <g transform="translate(56 0)"><path d="M-9 -4 H9 L7 24 H-7Z" fill="#dff0fa" /><path d="M-8.4 3 H8.4 L7 24 H-7Z" fill="#fff" /></g>
          <!-- Brazo -->
          @if (n.come) {
            <g class="cuchara" [style.animation-delay]="i * 0.7 + 's'">
              <path d="M14 -42 L5 -62" stroke="#9aa3b5" stroke-width="3" stroke-linecap="round" /><ellipse cx="4" cy="-65" rx="4.4" ry="3.4" fill="#9aa3b5" />
              <path d="M34 -18 Q50 4 34 -4 L17 -34" fill="none" [attr.stroke]="n.ropa" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" style="filter: brightness(.93)" />
              <circle cx="15" cy="-39" r="7.4" [attr.fill]="n.piel" />
            </g>
          }
        </g>
      }
      <path d="M0 294 Q800 286 1600 294 V300 H0Z" fill="#a6dcb8" />
    </svg>
  `,
})
export class Comedor {
  protected readonly escolares: Escolar[] = [
    { x: 452, piel: '#c98a5e', pelo: '#2a211f', ropa: '#3562c0', peinado: 'corto', come: true, ojos: 'abiertos', plato: 'sopa' },
    { x: 592, piel: '#b97a50', pelo: '#1f1a1c', ropa: '#d9404a', peinado: 'trenzas', come: false, ojos: 'felices', plato: 'arroz' },
    { x: 731, piel: '#dba47a', pelo: '#4a3025', ropa: '#0c9546', peinado: 'rulos', come: true, ojos: 'felices', plato: 'arroz' },
    { x: 869, piel: '#c98a5e', pelo: '#2a211f', ropa: '#f0a93a', peinado: 'largo', come: false, ojos: 'abiertos', plato: 'fruta' },
    { x: 1008, piel: '#a96b45', pelo: '#1f1a1c', ropa: '#3562c0', peinado: 'corto', come: false, ojos: 'felices', plato: 'arroz' },
    { x: 1148, piel: '#dba47a', pelo: '#33241f', ropa: '#d9404a', peinado: 'largo', come: true, ojos: 'abiertos', plato: 'sopa' },
  ];
}
