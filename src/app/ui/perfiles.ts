import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icono } from './icono';
import { Cargando } from './comunes';
import { OpcionPerfil } from '../nucleo/modelo';

const PALETA = [
  'bg-marca-50 text-marca-700 ring-marca-100',
  'bg-acento-50 text-acento-700 ring-acento-100',
  'bg-amber-50 text-amber-700 ring-amber-100',
  'bg-teal-50 text-teal-700 ring-teal-100',
  'bg-rose-50 text-rose-700 ring-rose-100',
  'bg-violet-50 text-violet-700 ring-violet-100',
];

function tonoDe(o: OpcionPerfil): string {
  if (o.privilegiado) return 'bg-acento-50 text-acento-700 ring-acento-100';
  let h = 0;
  for (const c of o.perfil) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

function iconoDe(o: OpcionPerfil): string {
  if (o.delegacion) return 'usuarios';
  if (o.privilegiado) return 'escudo-check';
  if (o.permisos && o.permisos <= 6) return 'ojo';
  return 'credencial';
}

/** Tarjetas para elegir con qué perfil trabajar. */
@Component({
  selector: 'app-selector-perfil',
  imports: [Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="escalonar grid gap-2.5" [class.sm:grid-cols-2]="opciones().length > 1" role="list">
      @for (o of opciones(); track o.clave) {
        <li>
          <button
            type="button"
            class="tarjeta-perfil group"
            [class.es-actual]="o.clave === actual()"
            [class.es-elegida]="o.clave === ocupado()"
            [disabled]="!!ocupado()"
            (click)="elegido.emit(o.clave)"
            [attr.aria-current]="o.clave === actual() ? 'true' : null"
          >
            <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-105" [class]="tono(o)"><app-icono [n]="icono(o)" [tam]="21" /></span>
            <span class="min-w-0 flex-1 text-left">
              <b class="block text-[14.5px] leading-snug text-balance text-tinta">{{ o.nombre }}</b>
              <span class="mt-0.5 flex items-start gap-1 text-[12.5px] leading-snug text-tinta-2"><app-icono n="ubicacion" [tam]="13" class="mt-px shrink-0 text-tenue" />{{ o.ambito }}</span>
              <span class="mt-1.5 flex flex-wrap gap-1">
                @if (o.privilegiado) {
                  <span class="i-info">Permisos altos</span>
                }
                @if (o.delegacion) {
                  <span class="i-marca">Delegado</span>
                } @else if (o.permisos) {
                  <span class="i-neutra">{{ o.permisos }} permisos</span>
                }
              </span>
            </span>
            <span class="flex size-7 shrink-0 items-center justify-center">
              @if (o.clave === ocupado()) {
                <app-cargando [tam]="18" class="text-marca-600" />
              } @else if (o.clave === actual()) {
                <span class="inline-flex size-6 items-center justify-center rounded-full bg-marca-600 text-white"><app-icono n="check" [tam]="14" /></span>
              } @else {
                <app-icono n="chevron-der" [tam]="18" class="text-tenue transition-transform duration-300 group-hover:translate-x-0.5" />
              }
            </span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class SelectorPerfil {
  readonly opciones = input.required<OpcionPerfil[]>();
  readonly actual = input<string | undefined>();
  readonly ocupado = input<string | null>(null);
  readonly elegido = output<string>();
  protected tono(o: OpcionPerfil): string {
    return tonoDe(o);
  }
  protected icono(o: OpcionPerfil): string {
    return iconoDe(o);
  }
}
