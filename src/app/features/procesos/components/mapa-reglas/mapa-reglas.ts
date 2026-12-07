import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { estadoRegla, ultima } from '@features/reglas/utils/version.util';
import { ALTO, ANCHO, trazarMapa } from '../../utils/mapa.util';

// El resultado de una regla entra en la siguiente. Al pasar por una se resaltan sus conexiones.
@Component({
  selector: 'app-mapa-reglas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block overflow-x-auto p-3' },
  template: `
    <div class="relative" [style.width.px]="mapa().ancho" [style.height.px]="mapa().alto">
      <svg class="absolute inset-0" [attr.width]="mapa().ancho" [attr.height]="mapa().alto" fill="none" aria-hidden="true">
        <defs>
          <marker id="punta" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M1 1l5 3-5 3" fill="none" stroke="context-stroke" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          </marker>
        </defs>
        @for (l of mapa().lineas; track l.id) {
          @let viva = sobre() === l.de || sobre() === l.a;
          <path
            [attr.d]="l.d"
            [attr.stroke]="viva ? 'var(--color-marca-600)' : '#94a3b8'"
            [attr.stroke-width]="viva ? 2.4 : 1.6"
            class="transition-all duration-300"
            marker-end="url(#punta)" />
        }
      </svg>
      @for (n of nodos(); track n.codigo) {
        <a
          class="absolute flex flex-col justify-center rounded-xl border bg-white px-3.5 transition-colors duration-300 hover:border-marca-400"
          [class]="n.propia ? 'border-slate-300' : 'border-dashed border-slate-300'"
          [style.left.px]="n.x"
          [style.top.px]="n.y"
          [style.width.px]="ANCHO"
          [style.height.px]="ALTO"
          [routerLink]="['/reglas', n.codigo]"
          (mouseenter)="sobre.set(n.codigo)"
          (mouseleave)="sobre.set('')"
          (focus)="sobre.set(n.codigo)"
          (blur)="sobre.set('')">
          <small class="flex items-center gap-2 text-[12px] text-tenue"
            >{{ n.codigo }}<span [class]="'!py-0 !text-[11px] i-' + n.estado.tono">{{ n.estado.t }}</span></small
          >
          <b class="truncate text-[13.5px] font-semibold">{{ n.nombre }}</b>
          <small class="truncate text-[12.5px] text-tinta-2">{{ n.da }}</small>
        </a>
      }
    </div>
  `,
})
export class MapaReglas {
  private readonly reglasService = inject(ReglasService);

  readonly reglas = input.required<Regla[]>();

  protected readonly ANCHO = ANCHO;
  protected readonly ALTO = ALTO;
  protected readonly sobre = signal('');
  protected readonly mapa = computed(() =>
    trazarMapa(
      this.reglas().filter((r) => r.activa),
      (c) => this.reglasService.regla(c),
    ),
  );
  protected readonly nodos = computed(() =>
    this.mapa().nodos.map((n) => {
      const r = this.reglasService.regla(n.codigo)!;
      const c = ultima(r).contenido;
      return {
        ...n,
        propia: this.reglas().includes(r),
        nombre: c.nombre,
        da: `Da: ${c.salida.nombre}`,
        estado: estadoRegla(r, this.reglasService.hoy()),
      };
    }),
  );
}
