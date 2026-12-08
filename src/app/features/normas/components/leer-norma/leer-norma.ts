import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ArchivosService } from '@core/archivos/archivos.service';
import { Icono } from '@shared/ui/icono/icono';
import { Norma } from '../../models/norma.model';
import { vigente } from '../../utils/archivo-norma.util';
import { cita } from '../../utils/cita.util';

// Abre el archivo de la norma. Si no tiene, su enlace.
@Component({
  selector: 'app-leer-norma',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (archivo(); as a) {
      <button type="button" class="enlace ml-1 inline-flex items-center gap-1 text-[13px]" [attr.aria-label]="lee()" (click)="abrir()">
        Leer <app-icono n="documento" [tam]="13" />
      </button>
    } @else if (norma().enlace; as url) {
      <a
        class="enlace ml-1 inline-flex items-center gap-1 text-[13px]"
        target="_blank"
        rel="noopener noreferrer"
        [href]="url"
        [attr.aria-label]="lee()"
        >Leer <app-icono n="externo" [tam]="13"
      /></a>
    }
  `,
})
export class LeerNorma {
  private readonly archivosService = inject(ArchivosService);

  readonly norma = input.required<Norma>();

  protected readonly archivo = computed(() => vigente(this.norma()));
  protected readonly lee = computed(() => `Leer ${cita(this.norma())}`);

  protected abrir(): void {
    void this.archivosService.abrir(this.archivo()!);
  }
}
