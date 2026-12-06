import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { mecer } from './mecer';

/** Chullo y poncho de la sierra, montera y lliclla de Cusco, corona y cushma de la selva, marinera y chalán de la costa norte, bombín y mantón de Puno. */
export type Traje = 'sierra' | 'cusco' | 'selva' | 'marinera' | 'chalan' | 'puno';

export interface Persona {
  piel: string;
  pelo: string;
  ropa: string;
  peinado: 'corto' | 'largo' | 'trenzas' | 'rulos' | 'recogido';
  /** Traje típico. Sin él, lleva el uniforme con cuello blanco. */
  traje?: Traje;
  ojos: 'abiertos' | 'felices';
  come?: boolean;
  lentes?: boolean;
  corbata?: string;
}
interface Escolar extends Persona {
  x: number;
  come: boolean;
  plato: 'arroz' | 'sopa' | 'fruta';
}

/** De la cintura para arriba. La cintura queda en el punto 0,0 y la cabeza llega a -117. */
@Component({
  selector: '[app-busto]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g>
      @let p = persona();
      @if (p.peinado === 'largo') {
        <path d="M-29 -84 Q-30 -117 0 -117 Q30 -117 29 -84 L32 -50 Q22 -44 16 -52 H-16 Q-22 -44 -32 -50Z" [attr.fill]="p.pelo" />
      }
      @if (p.peinado === 'recogido') {
        <circle cy="-114" r="13" [attr.fill]="p.pelo" />
      }
      @if (p.peinado === 'trenzas') {
        <g [attr.fill]="p.pelo"><ellipse cx="-30" cy="-66" rx="7" ry="9" /><ellipse cx="-32" cy="-52" rx="6.5" ry="8.5" /><ellipse cx="-33" cy="-39" rx="5.5" ry="7.5" /><ellipse cx="30" cy="-66" rx="7" ry="9" /><ellipse cx="32" cy="-52" rx="6.5" ry="8.5" /><ellipse cx="33" cy="-39" rx="5.5" ry="7.5" /></g>
      }
      <path d="M-38 12 V-20 Q-38 -50 -12 -53 H12 Q38 -50 38 -20 V12Z" [attr.fill]="p.ropa" />
      @switch (p.traje) {
        @case ('sierra') {
          <path d="M-47 12 L-42 -22 Q-36 -51 -12 -54 H12 Q36 -51 42 -22 L47 12Z" [attr.fill]="p.ropa" /><path d="M-31 -44 L-38 12 h8 L-23 -49Z M31 -44 L38 12 h-8 L23 -49Z" fill="#f4b53d" /><path d="M-20 -50 L-25 12 h4 L-16 -51Z M20 -50 L25 12 h-4 L16 -51Z" fill="#1f8a54" /><path d="M-44 -2 l7 -8 l7 8 l7 -8 l7 8 l8 -8 l8 8 l8 -8 l7 8 l7 -8 l7 8 l7 -8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" />
        }
        @case ('cusco') {
          <path d="M-9 -44 V12 H9 V-44Z" fill="#fbf4e4" /><path d="M-41 12 L-40 -20 Q-38 -50 -14 -54 L2 -24 L-18 12Z M41 12 L40 -20 Q38 -50 14 -54 L-2 -24 L18 12Z" fill="#d42f3a" /><path d="M-20 -52 L-4 -22 L-23 12 M20 -52 L4 -22 L23 12" fill="none" stroke="#f4b53d" stroke-width="4" /><path d="M-27 -48 L-11 -20 L-30 12 M27 -48 L11 -20 L30 12" fill="none" stroke="#1f8a54" stroke-width="3" /><path d="M-33 -42 L-18 -17 L-36 12 M33 -42 L18 -17 L36 12" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 3" /><circle cy="-23" r="5" fill="#dfe5ee" stroke="#8b93a7" stroke-width="1.5" />
        }
        @case ('selva') {
          <path d="M-30 -22 h9 v-8 h9 v8 h8 v-8 h8 v8 h9 v-8 h9 v8 h9 M-37 -2 h8 v-10 h9 v10 h8 v-10 h8 v10 h8 v-10 h8 v10 h9 v-10 h9 v10 h7 M-37 5 H37" fill="none" stroke="#7a3f1d" stroke-width="2.6" />
        }
        @case ('marinera') {
          <path d="M-41 -20 Q-38 -50 -14 -54 Q0 -38 14 -54 Q38 -50 41 -20 Q34 -11 28 -19 Q21 -10 14 -18 Q7 -9 0 -17 Q-7 -9 -14 -18 Q-21 -10 -28 -19 Q-34 -11 -41 -20Z" fill="#fff" stroke="#e7b9c6" stroke-width="2" /><path d="M-35 -27 Q-28 -19 -21 -27 Q-14 -18 -7 -26 Q0 -18 7 -26 Q14 -18 21 -27 Q28 -19 35 -27" fill="none" stroke="#e7b9c6" stroke-width="1.8" /><path d="M-38 1 H38 V12 H-38Z" fill="#d9322f" />
        }
        @case ('chalan') {
          <path d="M0 -42 V12" stroke="#d9d2c0" stroke-width="2" /><path d="M-38 2 H38 V12 H-38Z" fill="#d9322f" />
        }
        @case ('puno') {
          <path d="M-43 12 L-40 -20 Q-38 -50 -14 -54 L0 -20 L14 -54 Q38 -50 40 -20 L43 12Z" [attr.fill]="p.ropa" /><path d="M-14 -54 L0 -20 L14 -54" fill="none" stroke="#f7d774" stroke-width="3.4" /><g fill="#ff8fb5"><circle cx="-25" cy="-25" r="5.4" /><circle cx="25" cy="-25" r="5.4" /><circle cx="-13" cy="-3" r="5" /><circle cx="14" cy="-3" r="5" /></g><g fill="#fff3b8"><circle cx="-25" cy="-25" r="2" /><circle cx="25" cy="-25" r="2" /><circle cx="-13" cy="-3" r="1.9" /><circle cx="14" cy="-3" r="1.9" /></g><path d="M-33 -12 q5 -7 9 0 M33 -12 q-5 -7 -9 0 M-3 5 q3 -6 6 0" fill="none" stroke="#b9e07a" stroke-width="2.4" stroke-linecap="round" />
        }
      }
      <path d="M-8 -66 H8 V-52 Q0 -42 -8 -52Z" [attr.fill]="p.piel" style="filter: brightness(.9)" />
      @if (!p.traje) {
        <path d="M-14 -54 L0 -38 L-7 -32 L-21 -50Z M14 -54 L0 -38 L7 -32 L21 -50Z" fill="#fff" />
      }
      @if (p.traje === 'chalan') {
        <path d="M-17 -55 Q0 -43 17 -55 L14 -47 Q0 -36 -14 -47Z M-5 -42 L-11 -22 L0 -31 L9 -20 L5 -42Z" fill="#d9322f" />
      }
      @if (p.traje === 'selva') {
        <path d="M-16 -52 Q0 -24 16 -52" fill="none" stroke="#c8322f" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 6.2" /><path d="M-20 -51 Q0 -12 20 -51" fill="none" stroke="#3b2a1e" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 6" />
      }
      @if (p.peinado === 'trenzas') {
        <path d="M-36 -33 h6 M30 -33 h6" stroke="#fff" stroke-width="4" stroke-linecap="round" />
      }
      <circle cx="-25" cy="-83" r="5.5" [attr.fill]="p.piel" /><circle cx="25" cy="-83" r="5.5" [attr.fill]="p.piel" />
      <ellipse cy="-84" rx="25.5" ry="27" [attr.fill]="p.piel" />
      @switch (p.peinado) {
        @case ('corto') {
          <path d="M-27 -86 Q-30 -118 2 -117 Q30 -116 27 -86 Q22 -98 10 -101 Q-2 -95 -16 -99 Q-24 -95 -27 -86Z" [attr.fill]="p.pelo" />
        }
        @case ('rulos') {
          <g [attr.fill]="p.pelo"><circle cx="-20" cy="-100" r="11" /><circle cx="-8" cy="-109" r="12" /><circle cx="8" cy="-110" r="12" /><circle cx="20" cy="-100" r="11" /><circle cx="-26" cy="-90" r="7" /><circle cx="26" cy="-90" r="7" /><circle cy="-102" r="9" /></g>
        }
        @default {
          <path d="M-27 -84 Q-29 -117 0 -116 Q29 -117 27 -84 Q20 -99 0 -105 Q-20 -99 -27 -84Z" [attr.fill]="p.pelo" />
        }
      }
      @if (p.ojos === 'abiertos') {
        <circle cx="-9.5" cy="-83" r="2.7" fill="#2a2430" /><circle cx="9.5" cy="-83" r="2.7" fill="#2a2430" />
      } @else {
        <path d="M-14 -82 q4.5 -6 9 0 M5 -82 q4.5 -6 9 0" fill="none" stroke="#2a2430" stroke-width="2.3" stroke-linecap="round" />
      }
      <circle cx="-16" cy="-74" r="4.6" fill="#ee6b5b" opacity=".32" /><circle cx="16" cy="-74" r="4.6" fill="#ee6b5b" opacity=".32" />
      @if (p.come) {
        <ellipse cy="-70" rx="4.2" ry="3.6" fill="#8e2f35" />
      } @else {
        <path d="M-8 -72 Q0 -60 8 -72Z" fill="#8e2f35" />
      }
      @switch (p.traje) {
        @case ('sierra') {
          <path d="M-29 -94 L-33 -68 Q-29 -58 -22 -67 L-21 -90Z M29 -94 L33 -68 Q29 -58 22 -67 L21 -90Z" [attr.fill]="p.ropa" /><path d="M-28 -62 V-46 M28 -62 V-46" stroke="#f4b53d" stroke-width="2.6" stroke-linecap="round" /><circle cx="-28" cy="-43" r="4.2" fill="#1f8a54" /><circle cx="28" cy="-43" r="4.2" fill="#1f8a54" />
          <path d="M-30 -90 Q-32 -124 0 -130 Q32 -124 30 -90 Q15 -98 0 -98 Q-15 -98 -30 -90Z" [attr.fill]="p.ropa" /><path d="M-29 -102 Q0 -114 29 -102 V-95 Q0 -106 -29 -95Z" fill="#f4b53d" /><path d="M-26 -106 l6 -6 l6 4 l7 -6 l7 4 l7 -4 l7 6 l6 -4 l6 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" /><circle cy="-133" r="6.5" fill="#1f8a54" />
        }
        @case ('cusco') {
          <path d="M-37 -105 v9 M-29 -103 v9 M-21 -101 v8 M21 -101 v8 M29 -103 v9 M37 -105 v9" stroke="#f4b53d" stroke-width="3" stroke-linecap="round" /><ellipse cy="-110" rx="42" ry="10" fill="#a81f2a" /><ellipse cy="-114" rx="34" ry="8" fill="#d42f3a" /><path d="M-28 -114 q7 -6 14 0 q7 6 14 0 q7 -6 14 0 q7 6 14 0" fill="none" stroke="#f4b53d" stroke-width="2.6" /><path d="M-25 -97 Q-22 -62 0 -55 Q22 -62 25 -97" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3" />
        }
        @case ('selva') {
          <path d="M14 -104 Q14 -126 27 -140 Q30 -120 21 -102Z" fill="#d9322f" /><path d="M20 -102 Q24 -120 38 -129 Q37 -112 26 -99Z" fill="#2f7fd6" />
          <g fill="#f4b53d"><path d="M-28 -98 q-6 -12 2 -15 q7 5 4 13Z M-14 -103 q-5 -13 3 -15 q7 6 3 14Z M1 -105 q-5 -13 3 -14 q6 6 3 14Z" /></g><g fill="#d9322f"><path d="M-21 -101 q-6 -13 2 -15 q8 6 4 14Z M-7 -104 q-5 -13 3 -15 q7 6 3 14Z M8 -104 q-5 -12 3 -14 q6 6 3 14Z" /></g>
          <path d="M-28 -99 Q0 -113 28 -99 V-90 Q0 -103 -28 -90Z" fill="#e9d3a8" /><path d="M-25 -96 l5 -4 l5 3 l5 -5 l5 4 l5 -4 l5 4 l5 -4 l5 5 l5 -3 l5 4" fill="none" stroke="#7a3f1d" stroke-width="2" />
        }
        @case ('marinera') {
          <circle cx="-26" cy="-73" r="3.8" fill="#f2b632" /><circle cx="26" cy="-73" r="3.8" fill="#f2b632" /><path d="M-26 -70 v5 M26 -70 v5" stroke="#f2b632" stroke-width="2.6" stroke-linecap="round" />
          <g transform="translate(20 -108)"><g fill="#e0303d"><circle cy="-7" r="6" /><circle cx="7" cy="-2" r="6" /><circle cx="4" cy="6" r="6" /><circle cx="-4" cy="6" r="6" /><circle cx="-7" cy="-2" r="6" /></g><circle r="4" fill="#ffd45c" /></g>
        }
        @case ('chalan') {
          <path d="M-25 -103 Q-28 -133 0 -132 Q28 -133 25 -103Z" fill="#f5e7bd" /><path d="M-26 -112 Q0 -106 26 -112 V-103 H-26Z" fill="#3a2f2a" /><path d="M-46 -104 Q-40 -97 0 -97 Q40 -97 46 -104 Q30 -108 0 -108 Q-30 -108 -46 -104Z" fill="#ecd9a0" /><path d="M-25 -108 Q0 -104 25 -108 L26 -113 Q0 -108 -26 -113Z" fill="#3a2f2a" />
        }
        @case ('puno') {
          <path d="M-20 -110 Q-22 -139 0 -139 Q22 -139 20 -110Z" fill="#6a4a37" /><path d="M-20 -117 Q0 -112 20 -117 V-110 H-20Z" fill="#3d2a20" /><path d="M-33 -112 Q-26 -103 0 -103 Q26 -103 33 -112 Q18 -109 0 -109 Q-18 -109 -33 -112Z" fill="#553a2b" />
        }
      }
      @if (p.lentes) {
        <path d="M-17 -83 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0 M2 -83 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0 M-2 -84 h4" fill="none" stroke="#4d4a5e" stroke-width="1.8" />
      }
      @if (p.corbata) {
        <path d="M-5 -40 H5 L3 -33 L7 -6 L0 2 L-7 -6 L-3 -33Z" [attr.fill]="p.corbata" />
      }
    </svg:g>
  `,
})
export class Busto {
  readonly persona = input.required<Persona>();
}

/** De cuerpo entero, con los pies en el punto 0,0. Un brazo puede quedar abajo, saludar o señalar. */
@Component({
  selector: '[app-de-pie]',
  imports: [Busto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g [attr.transform]="adulto() ? 'translate(0 -128)' : 'translate(0 -58)'">
      @let p = persona();
      @if (mochila(); as m) {
        <rect x="-47" y="-46" width="94" height="56" rx="17" [attr.fill]="m" />
      }
      @if (adulto()) {
        <path d="M-31 44 H31 L28 120 H6 L0 66 L-6 120 H-28Z" fill="#3d4663" /><path d="M-38 6 H38 L35 54 H-35Z" [attr.fill]="p.ropa" />
        <ellipse cx="-17" cy="123" rx="15" ry="6" fill="#4a3429" /><ellipse cx="17" cy="123" rx="15" ry="6" fill="#4a3429" />
      } @else if (falda()) {
        <path d="M-20 26 h11 v24 h-11z M9 26 h11 v24 h-11z" [attr.fill]="p.piel" /><path d="M-21 38 h13 v13 h-13z M8 38 h13 v13 h-13z" fill="#fff" /><path d="M-35 6 H35 L42 32 H-42Z" fill="#4b5578" />
        <ellipse cx="-16" cy="53" rx="13" ry="5.5" fill="#39312f" /><ellipse cx="16" cy="53" rx="13" ry="5.5" fill="#39312f" />
      } @else {
        <path d="M-32 6 H32 L28 50 H6 L0 26 L-6 50 H-28Z" fill="#4b5578" /><ellipse cx="-17" cy="53" rx="13" ry="5.5" fill="#39312f" /><ellipse cx="17" cy="53" rx="13" ry="5.5" fill="#39312f" />
      }
      <path d="M-35 -20 Q-47 -4 -43 12" class="manga" [attr.stroke]="p.ropa" [attr.opacity]="brazo() === 'senala' ? 0 : 1" /><circle cx="-43" cy="18" r="7" [attr.fill]="p.piel" [attr.opacity]="brazo() === 'senala' ? 0 : 1" />
      <g app-busto [persona]="p"></g>
      @if (mochila(); as m) {
        <path d="M-24 -50 V4 M24 -50 V4" [attr.stroke]="m" stroke-width="7" />
      }
      @switch (brazo()) {
        @case ('saluda') {
          <g class="saludo"><path d="M34 -24 Q52 -34 55 -62" class="manga" [attr.stroke]="p.ropa" /><circle cx="56" cy="-71" r="8" [attr.fill]="p.piel" /></g>
        }
        @case ('senala') {
          <g class="senala"><path d="M-72 -50 L-128 -86" stroke="#b98a55" stroke-width="4" stroke-linecap="round" /><path d="M-33 -24 L-64 -44" class="manga" [attr.stroke]="p.ropa" /><circle cx="-72" cy="-49" r="8" [attr.fill]="p.piel" /></g>
          <path d="M35 -20 Q47 -4 43 12" class="manga" [attr.stroke]="p.ropa" /><circle cx="43" cy="18" r="7" [attr.fill]="p.piel" />
        }
        @default {
          <path d="M35 -20 Q47 -4 43 12" class="manga" [attr.stroke]="p.ropa" /><circle cx="43" cy="18" r="7" [attr.fill]="p.piel" />
        }
      }
    </svg:g>
  `,
})
export class DePie {
  readonly persona = input.required<Persona>();
  readonly brazo = input<'abajo' | 'saluda' | 'senala'>('abajo');
  readonly adulto = input(false);
  readonly falda = input(false);
  /** Color de la mochila, si lleva. */
  readonly mochila = input('');
}

/** La mesa del comedor con seis escolares comiendo. */
@Component({
  selector: '[app-mesa]',
  imports: [Busto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg:g>
      @for (n of escolares; track n.x; let i = $index) {
        <g [attr.transform]="'translate(' + n.x + ' 222)'">
          <g class="tocable" [attr.data-n]="i" (click)="alegrar(i)">
            <g class="paraguas" [class.abierto]="paraguas()" [style.--i]="i"><path d="M-35 -6 L-8 -200" stroke="#6b5a4d" stroke-width="4" stroke-linecap="round" /><g class="tela" transform="translate(0 -22)"><path d="M-70 -122 Q-64 -180 -8 -184 Q48 -180 56 -122 Q45 -134 33 -122 Q13 -134 -7 -122 Q-27 -134 -47 -122 Q-58 -134 -70 -122Z" [attr.fill]="telas[i]" /><path d="M-47 -122 Q-40 -172 -8 -184 Q20 -172 33 -122 Q13 -134 -7 -122 Q-27 -134 -47 -122Z" fill="#fff" opacity=".28" /><path d="M-8 -184 v-7" stroke="#6b5a4d" stroke-width="4" stroke-linecap="round" /></g></g>
            <g app-busto [persona]="n"></g>
            <g class="paraguas mano" [class.abierto]="paraguas()" [style.--i]="i"><circle cx="-34" cy="-9" r="7.4" [attr.fill]="n.piel" /></g>
            <path class="corazon" d="M0 -128 C-14 -140 -10 -152 -2 -149 Q0 -148 0 -145 Q0 -148 2 -149 C10 -152 14 -140 0 -128Z" />
          </g>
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
            <g [attr.data-n]="i"><g class="cuchara" [style.animation-delay]="i * 0.7 + 's'">
              <path d="M14 -42 L5 -62" stroke="#9aa3b5" stroke-width="3" stroke-linecap="round" /><ellipse cx="4" cy="-65" rx="4.4" ry="3.4" fill="#9aa3b5" />
              <path d="M34 -18 Q50 4 34 -4 L17 -34" fill="none" [attr.stroke]="n.ropa" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" style="filter: brightness(.93)" />
              <circle cx="15" cy="-39" r="7.4" [attr.fill]="n.piel" />
            </g></g>
          }
        </g>
      }
    </svg:g>
  `,
})
export class Mesa {
  private readonly el = inject<ElementRef<SVGElement>>(ElementRef).nativeElement;
  /** Llueve: cada uno abre su paraguas. */
  readonly paraguas = input(false);
  protected readonly telas = ['#f4b53d', '#3f8de0', '#e8584f', '#8a63d2', '#34a56f', '#ef7fb0'];
  protected readonly escolares: Escolar[] = [
    { x: 452, piel: '#c98a5e', pelo: '#2a211f', ropa: '#c8322f', peinado: 'corto', traje: 'sierra', come: true, ojos: 'abiertos', plato: 'sopa' },
    { x: 592, piel: '#b97a50', pelo: '#1f1a1c', ropa: '#2d2a4a', peinado: 'trenzas', traje: 'cusco', come: false, ojos: 'felices', plato: 'arroz' },
    { x: 731, piel: '#b97a50', pelo: '#1f1a1c', ropa: '#e9d3a8', peinado: 'largo', traje: 'selva', come: true, ojos: 'felices', plato: 'arroz' },
    { x: 869, piel: '#dba47a', pelo: '#2a211f', ropa: '#fdf6f3', peinado: 'recogido', traje: 'marinera', come: false, ojos: 'abiertos', plato: 'fruta' },
    { x: 1008, piel: '#a96b45', pelo: '#1f1a1c', ropa: '#fbf8ee', peinado: 'corto', traje: 'chalan', come: false, ojos: 'felices', plato: 'arroz' },
    { x: 1148, piel: '#c98a5e', pelo: '#1f1a1c', ropa: '#17807f', peinado: 'trenzas', traje: 'puno', come: true, ojos: 'abiertos', plato: 'sopa' },
  ];

  /** Al tocarlo se mueve contento y suelta un corazón. */
  protected alegrar(i: number): void {
    this.el.querySelectorAll(`[data-n="${i}"]`).forEach((g) => mecer(g, 3, 1500));
    this.el.querySelector(`[data-n="${i}"] .corazon`)?.animate({ opacity: [0, 1, 1, 0], translate: ['0 -6px', '0 -26px', '0 -44px', '0 -62px'], scale: ['.4', '1.5', '1.4', '1.2'] }, { duration: 1900, easing: 'ease-out' });
  }
}
