import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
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

/** Botón de la barra superior para cambiar de perfil sin cerrar sesión. */
@Component({
  selector: 'app-cambio-perfil',
  imports: [Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative min-w-0' },
  template: `
    <button
      type="button"
      class="flex h-[38px] max-w-[38vw] min-w-0 items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-left transition-colors sm:max-w-72"
      [class]="claro() ? 'bg-white/15 text-white hover:bg-white/25' : 'border border-linea bg-white hover:bg-slate-50'"
      (click)="abierto.set(!abierto())"
      [attr.aria-expanded]="abierto()"
      aria-haspopup="true"
      [attr.aria-label]="'Perfil actual: ' + (activa()?.nombre ?? '') + '. Cambiar de perfil'"
    >
      <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-full" [class]="claro() ? 'bg-white/20' : tono()">
        @if (ocupado()) {
          <app-cargando [tam]="14" />
        } @else {
          <app-icono n="cambiar" [tam]="15" />
        }
      </span>
      <span class="min-w-0 leading-tight">
        <b class="block truncate text-[12.5px]" [attr.title]="activa()?.nombre">{{ activa()?.nombre }}</b>
        <small class="block truncate text-[11px]" [class]="claro() ? 'text-white/80' : 'text-tenue'">{{ activa()?.ambito }}</small>
      </span>
      <app-icono n="chevron-abajo" [tam]="14" class="shrink-0 transition-transform duration-300 max-sm:hidden" [class.rotate-180]="abierto()" />
    </button>
    @if (abierto()) {
      <div class="fixed inset-0 z-30" (click)="abierto.set(false)"></div>
      <div class="animar-aparecer absolute z-40 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-linea bg-white p-2 text-tinta" [class]="derecha() ? 'right-0' : 'left-0'" role="menu">
        <p class="px-2 pt-1 pb-2 text-[12px] font-semibold text-tenue">Cambiar de perfil</p>
        <ul class="space-y-1">
          @for (o of opciones(); track o.clave) {
            <li>
              <button type="button" role="menuitemradio" [attr.aria-checked]="o.clave === actual()" class="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-slate-50 disabled:opacity-60" [class.bg-marca-50]="o.clave === actual()" [disabled]="!!ocupado()" (click)="cambiar(o.clave)">
                <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg ring-1" [class]="tonoDe(o)"><app-icono [n]="iconoDe(o)" [tam]="16" /></span>
                <span class="min-w-0 flex-1"><b class="block text-[13px] leading-snug">{{ o.nombre }}</b><small class="block text-[11.5px] leading-snug text-tenue">{{ o.ambito }}</small></span>
                @if (o.clave === ocupado()) {
                  <app-cargando [tam]="15" class="text-marca-600" />
                } @else if (o.clave === actual()) {
                  <app-icono n="check" [tam]="16" class="text-marca-700" />
                }
              </button>
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class CambioPerfil {
  readonly opciones = input.required<OpcionPerfil[]>();
  readonly actual = input<string | undefined>();
  readonly ocupado = input<string | null>(null);
  readonly claro = input(false);
  readonly derecha = input(true);
  readonly cambio = output<string>();
  protected readonly abierto = signal(false);
  protected readonly activa = computed(() => this.opciones().find((o) => o.clave === this.actual()));
  protected readonly tono = computed(() => {
    const a = this.activa();
    return a ? tonoDe(a).replace(/ring-\S+/, '') : 'bg-marca-50 text-marca-700';
  });
  protected tonoDe(o: OpcionPerfil): string {
    return tonoDe(o);
  }
  protected iconoDe(o: OpcionPerfil): string {
    return iconoDe(o);
  }
  protected cambiar(clave: string): void {
    if (clave === this.actual()) {
      this.abierto.set(false);
      return;
    }
    this.cambio.emit(clave);
    setTimeout(() => this.abierto.set(false), 650);
  }
}
