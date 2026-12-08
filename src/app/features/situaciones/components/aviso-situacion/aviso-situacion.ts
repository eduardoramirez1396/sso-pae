import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Icono } from '@shared/ui/icono/icono';
import { SituacionesService } from '../../services/situaciones.service';
import { activasDe } from '../../utils/situacion.util';

// Mientras dura una situación especial, se ve en todos los lugares donde cambia las reglas.
@Component({
  selector: 'app-aviso-situacion',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid auto-rows-fr gap-2 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]', '[class.hidden]': '!activas().length' },
  template: `
    @for (x of activas(); track x.id) {
      <a
        class="flex items-center gap-3 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-sky-950 hover:bg-sky-100"
        [routerLink]="['/situaciones', x.id]">
        <app-icono [n]="x.icono" [tam]="20" class="text-sky-700" />
        <span class="min-w-0 flex-1"
          ><b>{{ x.nombre }}</b
          ><small class="block text-[13px] text-sky-900">{{ x.detalle }} {{ x.donde }}</small></span
        >
        <app-icono n="chevron-der" [tam]="16" />
      </a>
    }
  `,
})
export class AvisoSituacion {
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly reglasService = inject(ReglasService);

  protected readonly activas = computed(() =>
    this.situacionesService.activas().map((s) => {
      const n = this.reglasService.cambianCon(s.nombre).length;
      return {
        id: s.id,
        nombre: s.nombre,
        icono: this.alcancesService.de(s.alcance).icono,
        donde: this.situacionesService.donde(s, activasDe(s, this.situacionesService.hoy())),
        detalle: n === 1 ? '1 regla cambia' : `${n} reglas cambian`,
      };
    }),
  );
}
