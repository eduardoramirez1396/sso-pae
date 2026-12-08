import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoVisible } from '@features/reglas/utils/version.util';
import { Icono } from '@shared/ui/icono/icono';
import { Lado, LADOS } from '../../utils/ruta.util';

export interface Nodo {
  codigo: string;
  nombre: string;
  proceso: string;
  estado: EstadoVisible;
  // Las que tiene previstas, juntas las que le pasan a lo mismo.
  situaciones: { icono: string; cuantas: number; nombres: string }[];
}

// vale: se puede soltar aquí · noVale: no se puede · cambia: le afecta la situación elegida · apagada: no tiene que ver.
export type ModoNodo = '' | 'vale' | 'encima' | 'noVale' | 'cambia' | 'apagada';

const MODOS: Record<ModoNodo, string> = {
  '': 'border-slate-300 hover:border-marca-400',
  vale: 'border-marca-400 ring-4 ring-marca-100',
  encima: 'border-marca-600 bg-marca-50 ring-4 ring-marca-200',
  noVale: 'border-slate-200 opacity-45',
  cambia: 'border-sky-500 bg-sky-50 ring-4 ring-sky-100',
  apagada: 'border-slate-200 opacity-45',
};

@Component({
  selector: 'app-nodo-regla',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'nodo absolute top-0 left-0 block' },
  template: `
    @let n = nodo();
    <a
      class="flex size-full flex-col justify-center rounded-xl border-[1.5px] bg-white px-3.5 transition-[border-color,box-shadow,opacity,background-color] duration-300 select-none"
      [class]="MODOS[modo()]"
      [class.border-dashed]="n.proceso"
      [routerLink]="['/reglas', n.codigo]"
      (dragstart)="$event.preventDefault()"
      (pointerdown)="agarrar.emit($event)">
      <span class="flex h-5 items-center gap-1.5 text-[12px] text-tenue">
        <span class="shrink-0">{{ n.codigo }}</span>
        @for (s of n.situaciones; track s.icono) {
          <span class="inline-flex shrink-0 items-center gap-0.5 text-sky-700" [title]="'Prevé ' + s.nombres"
            ><app-icono [n]="s.icono" [tam]="14" />{{ s.cuantas > 1 ? s.cuantas : '' }}</span
          >
        }
        <span class="ml-auto truncate !py-0 !text-[11px]" [class]="'i-' + n.estado.tono" [title]="n.estado.t">{{
          n.estado.corto ?? n.estado.t
        }}</span>
      </span>
      <b class="mt-0.5 line-clamp-2 text-[13.5px] leading-[1.25] font-semibold">{{ n.nombre }}</b>
      @if (n.proceso) {
        <small class="truncate text-[12px] text-tenue">{{ n.proceso }}</small>
      }
    </a>
    @if (elegir(); as t) {
      <button
        type="button"
        class="absolute inset-0 rounded-xl"
        [attr.aria-label]="t"
        [disabled]="!!bloqueo()"
        [title]="bloqueo() || t"
        (click)="elegida.emit()"></button>
    } @else if (conecta()) {
      @for (l of LADOS; track l.id) {
        <button
          type="button"
          [class]="'punto-salida ' + l.id"
          [class.marcado]="llega() === l.id"
          title="Jala hasta la regla que usa este resultado"
          [tabindex]="l.id === 'derecha' ? 0 : -1"
          [attr.aria-label]="'Conectar ' + n.nombre + ' con otra regla' + (l.id === 'derecha' ? '' : ', ' + l.t.toLowerCase())"
          (pointerdown)="jalar.emit({ e: $event, lado: l.id })"
          (click)="tocar.emit({ e: $event, lado: l.id })"></button>
      }
    }
  `,
})
export class NodoRegla {
  readonly nodo = input.required<Nodo>();
  readonly modo = input<ModoNodo>('');
  readonly conecta = input(false);
  // Mientras se elige una regla, toda la ficha es el botón.
  readonly elegir = input('');
  readonly bloqueo = input('');
  // El punto por el que entraría la línea si se suelta ahora.
  readonly llega = input<Lado>();

  readonly agarrar = output<PointerEvent>();
  // Se jala de cualquiera de sus cuatro puntos.
  readonly jalar = output<{ e: PointerEvent; lado: Lado }>();
  readonly tocar = output<{ e: MouseEvent; lado: Lado }>();
  readonly elegida = output<void>();

  protected readonly MODOS = MODOS;
  protected readonly LADOS = LADOS;
}
