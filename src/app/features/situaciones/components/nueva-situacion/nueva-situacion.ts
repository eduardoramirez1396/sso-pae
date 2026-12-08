import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { NuevoAlcance } from '@features/alcances/components/nuevo-alcance/nuevo-alcance';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Situacion } from '../../models/situacion.model';
import { SituacionesService } from '../../services/situaciones.service';

// Agregar una situación sin salir de la regla ni del lienzo.
@Component({
  selector: 'app-nueva-situacion',
  imports: [Icono, NuevoAlcance],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block rounded-xl p-3 scroll-mb-28', '(keydown.escape)': 'cancelar.emit()' },
  template: `
    <form novalidate (submit)="$event.preventDefault(); guardar()">
      <label class="etiqueta" for="ns-nombre">¿Qué puede pasar?</label>
      <input
        #caja
        id="ns-nombre"
        class="campo"
        maxlength="50"
        autocomplete="off"
        placeholder="Huaico, paro, corte de agua"
        [value]="escrito()"
        [attr.aria-invalid]="!!escrito() && !!error()"
        (input)="escrito.set(caja.value)" />
      @if (escrito() && error()) {
        <p class="error-campo" aria-live="polite">{{ error() }}</p>
      } @else if (parecida(); as p) {
        <p class="ayuda" aria-live="polite">{{ p }}</p>
      }
      <span class="etiqueta mt-2.5" id="ns-alcance">¿A qué le pasa?</span>
      <div class="-m-1 grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto p-1" role="group" aria-labelledby="ns-alcance">
        @for (a of alcancesService.lista(); track a.id) {
          <button
            type="button"
            class="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px]"
            [class]="
              alcance() === a.id
                ? 'border-marca-500 bg-marca-50 font-medium text-marca-800'
                : 'border-linea bg-white hover:border-marca-300'
            "
            [attr.aria-pressed]="alcance() === a.id"
            [title]="a.ejemplo"
            (click)="alcance.set(a.id)">
            <app-icono [n]="a.icono" [tam]="16" [class]="alcance() === a.id ? 'text-marca-700' : 'text-tenue'" />
            <span class="min-w-0 flex-1 break-words">{{ a.t }}</span>
          </button>
        }
        @if (!agregando()) {
          <button
            type="button"
            class="flex items-center gap-2 rounded-lg border border-dashed border-marca-300 px-2.5 py-2 text-left text-[13px] text-marca-700 hover:bg-marca-50"
            [class.col-span-2]="alcancesService.lista().length % 2 === 0"
            (click)="agregando.set(true)">
            <app-icono n="mas" [tam]="16" /> Otro
          </button>
        }
      </div>
      @if (agregando()) {
        <app-nuevo-alcance class="mt-2" (listo)="alcance.set($event.id); agregando.set(false)" (cancelar)="agregando.set(false)" />
      }
      <div class="mt-3 flex justify-end gap-2">
        <button type="button" class="btn-fantasma btn-sm" (click)="cancelar.emit()">Cancelar</button>
        <button type="submit" class="btn-suave btn-sm" [disabled]="!!error()">Crear situación</button>
      </div>
    </form>
  `,
})
export class NuevaSituacion {
  private readonly situacionesService = inject(SituacionesService);
  protected readonly alcancesService = inject(AlcancesService);
  private readonly interfazService = inject(InterfazService);

  readonly nombre = input('');
  readonly lista = output<Situacion>();
  readonly cancelar = output<void>();

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  protected readonly agregando = signal(false);
  protected readonly escrito = linkedSignal(() => this.nombre());
  protected readonly alcance = signal(LUGAR);
  protected readonly error = computed(() => this.situacionesService.errorNombre(this.escrito()));
  protected readonly parecida = computed(() => this.situacionesService.parecida(this.escrito()));

  constructor() {
    afterNextRender(() => {
      const c = this.caja().nativeElement;
      c.focus({ preventScroll: true });
      c.form?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  protected guardar(): void {
    if (this.error()) return;
    try {
      this.lista.emit(this.situacionesService.crear({ nombre: this.escrito(), descripcion: '', alcance: this.alcance() }));
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
