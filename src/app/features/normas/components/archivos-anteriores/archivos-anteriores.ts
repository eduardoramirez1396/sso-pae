import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Archivo } from '@core/archivos/archivo.model';
import { ArchivosService } from '@core/archivos/archivos.service';
import { ArchivoNorma } from '../../models/norma.model';
import { subido } from '../../utils/archivo-norma.util';

const VISIBLES = 3;

// Los archivos que tuvo la norma: quién subió cada uno y cuándo.
@Component({
  selector: 'app-archivos-anteriores',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta tarjeta-cuerpo @container block' },
  template: `
    <h2 class="seccion-titulo">Archivos anteriores</h2>
    <ul class="mt-1 divide-y divide-linea">
      @for (a of visibles(); track a.id) {
        <li class="flex items-center gap-3 py-2">
          <p class="grid min-w-0 flex-1 gap-x-4 text-[13.5px] @3xl:grid-cols-[minmax(0,1fr)_10rem_minmax(0,1fr)]">
            <span class="truncate" [title]="a.nombre">{{ a.nombre }}</span>
            <span class="text-tenue">{{ a.detalle }}</span>
            <span class="text-tenue">{{ a.subio }}</span>
          </p>
          <button type="button" class="btn btn-sm" [attr.aria-label]="a.abre + ' la versión ' + a.version" (click)="abrir(a)">
            {{ a.abre }}
          </button>
        </li>
      }
    </ul>
    @if (filas().length > visibles().length) {
      <button type="button" class="enlace text-[13.5px]" (click)="todas.set(true)">Ver {{ filas().length - visibles().length }} más</button>
    }
  `,
})
export class ArchivosAnteriores {
  private readonly archivosService = inject(ArchivosService);

  readonly archivos = input.required<ArchivoNorma[]>();

  protected readonly todas = signal(false);
  protected readonly filas = computed(() => [...this.archivos()].reverse().map(subido));
  protected readonly visibles = computed(() => (this.todas() ? this.filas() : this.filas().slice(0, VISIBLES)));

  protected abrir(a: Archivo): void {
    void this.archivosService.abrir(a);
  }
}
