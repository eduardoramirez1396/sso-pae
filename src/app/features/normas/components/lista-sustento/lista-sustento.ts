import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NormasService } from '../../services/normas.service';
import { UsoNormasService } from '../../services/uso-normas.service';
import { LeerNorma } from '../leer-norma/leer-norma';

// El sustento para leerlo: tal como se guardó, con dónde leer cada norma y si ya no rige.
@Component({
  selector: 'app-lista-sustento',
  imports: [LeerNorma],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="grid gap-1">
      @for (r of lista(); track $index) {
        <li>
          {{ r.t }}
          @if (r.norma; as n) {
            <app-leer-norma [norma]="n" />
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
