import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Norma } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { leerCita } from '../../utils/cita.util';
import { CamposNorma } from '../campos-norma/campos-norma';

// Agregar una norma al catálogo sin salir de la regla.
@Component({
  selector: 'app-nueva-norma',
  imports: [CamposNorma],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block scroll-mt-20 scroll-mb-28 rounded-xl border border-marca-200 bg-marca-50/40 p-3.5' },
  template: `
    <app-campos-norma [(valor)]="norma" (keydown.enter)="$event.preventDefault(); guardar()" />
    <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
      <p class="mr-auto min-w-0 flex-1 text-[12.5px] text-tinta-2" aria-live="polite">{{ error() }}</p>
      <button type="button" class="btn btn-sm" (click)="cancelar.emit()">Cancelar</button>
      <button type="button" class="btn-suave btn-sm" [disabled]="!!error()" (click)="guardar()">Crear norma</button>
    </div>
  `,
})
export class NuevaNorma {
  private readonly normasService = inject(NormasService);
  private readonly interfazService = inject(InterfazService);

  // Lo que se escribió en el buscador: de ahí salen el tipo y el número.
  readonly texto = input('');
  readonly lista = output<Norma>();
  readonly cancelar = output<void>();

  protected readonly norma = linkedSignal(() => leerCita(this.texto()));
  protected readonly error = computed(() => this.normasService.error(this.norma()));

  protected async guardar(): Promise<void> {
    if (this.error()) return;
    try {
      this.lista.emit(await this.normasService.crear(this.norma()));
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
