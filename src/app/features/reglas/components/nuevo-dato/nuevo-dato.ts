import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Dato, DefinicionDato, TipoDato } from '../../models/dato.model';
import { DatosService } from '../../services/datos.service';
import { DefinicionDatoCampos } from '../definicion-dato/definicion-dato';

@Component({
  selector: 'app-nuevo-dato',
  imports: [DefinicionDatoCampos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block scroll-mt-20 scroll-mb-28 rounded-xl border border-marca-200 bg-marca-50/40 p-3.5' },
  template: `
    <form novalidate (submit)="$event.preventDefault(); guardar()">
      <app-definicion-dato titulo="Nombre del dato" [(def)]="def" />
      <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
        <p class="mr-auto text-[12.5px] text-red-700" aria-live="polite">{{ def().nombre ? error() : '' }}</p>
        <button type="button" class="btn btn-sm" (click)="cancelar.emit()">Cancelar</button>
        <button type="submit" class="btn-suave btn-sm" [disabled]="!!error()">{{ dato() ? 'Guardar dato' : 'Crear dato' }}</button>
      </div>
    </form>
  `,
})
export class NuevoDato {
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);

  readonly nombre = input('');
  readonly tipo = input<TipoDato>('numero');
  readonly dato = input<Dato>();
  readonly listo = output<Dato>();
  readonly cancelar = output<void>();

  protected readonly def = linkedSignal<DefinicionDato>(() => this.dato() ?? { nombre: this.nombre(), tipo: this.tipo() });
  protected readonly error = computed(() => this.datosService.error(this.def(), this.dato()?.id));

  constructor() {
    const anfitrion: HTMLElement = inject(ElementRef).nativeElement;
    const tipo = computed(() => this.def().tipo);
    // Que la barra de guardar no lo tape al abrirse ni al crecer con otro tipo.
    afterRenderEffect(() => {
      tipo();
      anfitrion.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  protected guardar(): void {
    if (this.error()) return;
    try {
      const d = this.dato();
      if (d) {
        this.datosService.corregir(d.id, this.def(), false);
        this.listo.emit(this.datosService.dato(d.id)!);
      } else this.listo.emit(this.datosService.crear(this.def()));
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
