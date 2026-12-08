import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { NormasService } from '../../services/normas.service';
import { UsoNormasService } from '../../services/uso-normas.service';

// El sustento para leerlo: tal como se guardó, con dónde leer cada norma y si ya no rige.
@Component({
  selector: 'app-lista-sustento',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="grid gap-1">
      @for (r of lista(); track $index) {
        <li>
          {{ r.t }}
          @if (r.norma?.enlace; as url) {
            <a class="enlace ml-1 inline-flex items-center gap-1 text-[13px]" target="_blank" rel="noopener noreferrer" [href]="url"
              >Leer <app-icono n="externo" [tam]="13"
            /></a>
          }
          @if (r.norma?.estado === 'derogada') {
            <span class="i-peligro ml-1">Ya no rige</span>
          }
        </li>
      } @empty {
        <li>—</li>
      }
    </ul>
  `,
})
export class ListaSustento {
  private readonly normasService = inject(NormasService);
  private readonly usoNormasService = inject(UsoNormasService);

  readonly texto = input.required<string>();

  protected readonly lista = computed(() =>
    this.usoNormasService.leer(this.texto()).map((r) => ({
      t: [r.texto, r.parte].filter(Boolean).join(', '),
      norma: this.normasService.norma(r.norma ?? ''),
    })),
  );
}
