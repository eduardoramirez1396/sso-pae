import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { fechaCorta } from '@features/reglas/utils/valor.util';
import { Icono } from '@shared/ui/icono/icono';
import { SituacionesService } from '../../services/situaciones.service';
import { enCurso, textoAmbitos } from '../../utils/situacion.util';

// Mientras dura una situación especial, se ve en todos los lugares donde cambia las reglas.
@Component({
  selector: 'app-aviso-situacion',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid gap-2 empty:hidden' },
  template: `
    @for (x of activas(); track x.id) {
      <a
        class="flex items-center gap-3 rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 text-sky-950 hover:bg-sky-100"
        [routerLink]="['/situaciones', x.id]">
        <app-icono n="lluvia" [tam]="22" class="text-sky-700" />
        <span class="min-w-0 flex-1"
          ><b>{{ x.nombre }}</b> en {{ x.donde }}<small class="block text-[13px] text-sky-900">{{ x.detalle }}</small></span
        >
        <app-icono n="chevron-der" [tam]="16" />
      </a>
    }
  `,
})
export class AvisoSituacion {
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);

  protected readonly activas = computed(() =>
    this.situacionesService.activas().map((s) => {
      const a = enCurso(s, this.situacionesService.hoy())!;
      const n = this.reglasService.cambianCon(s.nombre).length;
      return {
        id: s.id,
        nombre: s.nombre,
        donde: textoAmbitos(a),
        detalle: `${n} ${n === 1 ? 'regla cambia' : 'reglas cambian'} ${a.hasta ? `hasta el ${fechaCorta(a.hasta)}` : 'mientras dure'}.`,
      };
    }),
  );
}
