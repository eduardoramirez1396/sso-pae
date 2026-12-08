import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Alcance } from '../../models/alcance.model';
import { AlcancesService } from '../../services/alcances.service';
import { iconoPara } from '../../utils/alcance.util';

// Agregar uno sin salir de la situación. No es un formulario porque ya está dentro de otro.
@Component({
  selector: 'app-nuevo-alcance',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block', '(keydown.escape)': '$event.stopPropagation(); cancelar.emit()' },
  template: `
    <div class="flex items-center gap-2">
      <label class="relative min-w-0 flex-1">
        <app-icono [n]="icono()" [tam]="17" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-marca-700" />
        <input
          #caja
          class="campo !pl-10"
          maxlength="30"
          autocomplete="off"
          aria-label="¿A qué más le puede pasar?"
          placeholder="Vehículo, ruta, almacén"
          [value]="nombre()"
          [attr.aria-invalid]="!!nombre() && !!error()"
          (input)="nombre.set(caja.value)"
          (keydown.enter)="$event.preventDefault(); agregar()" />
      </label>
      <button type="button" class="btn-suave" [disabled]="!!error()" (click)="agregar()">Agregar</button>
      <button type="button" class="btn-icono -mx-1" aria-label="Cancelar" (click)="cancelar.emit()"><app-icono n="x" [tam]="16" /></button>
    </div>
    @if (nombre() && error()) {
      <p class="error-campo" aria-live="polite">{{ error() }}</p>
    }
  `,
})
export class NuevoAlcance {
  private readonly alcancesService = inject(AlcancesService);
  private readonly interfazService = inject(InterfazService);

  readonly listo = output<Alcance>();
  readonly cancelar = output<void>();

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  protected readonly nombre = signal('');
  protected readonly icono = computed(() => iconoPara(this.nombre()));
  protected readonly error = computed(() => this.alcancesService.error(this.nombre()));

  constructor() {
    afterNextRender(() => this.caja().nativeElement.focus({ preventScroll: true }));
  }

  protected agregar(): void {
    if (this.error()) return;
    try {
      this.listo.emit(this.alcancesService.crear({ nombre: this.nombre() }));
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
