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
  viewChild,
} from '@angular/core';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { ultima } from '@features/reglas/utils/version.util';

@Component({
  selector: 'app-renombrar-regla',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer absolute z-30 block', '(keydown.escape)': 'cancelado.emit()' },
  template: `
    <form
      class="rounded-xl border-[1.5px] border-marca-500 bg-white p-3 shadow-lg ring-4 ring-marca-100 scroll-mb-4 max-lg:scroll-mb-24"
      novalidate
      (submit)="$event.preventDefault(); !error() && nuevo.emit(nombre().trim())">
      <label class="etiqueta" for="rn-nombre">Nombre de {{ codigo() }}</label>
      <input
        #caja
        id="rn-nombre"
        class="campo"
        maxlength="80"
        autocomplete="off"
        [value]="nombre()"
        [attr.aria-invalid]="!!error()"
        (input)="nombre.set(caja.value)" />
      <p class="error-campo" aria-live="polite">{{ error() }}</p>
      <div class="mt-2 flex justify-end gap-2">
        <button type="button" class="btn-fantasma btn-sm" (click)="cancelado.emit()">Cancelar</button>
        <button type="submit" class="btn-primario btn-sm" [disabled]="!!error() || nombre().trim() === actual()">Guardar</button>
      </div>
    </form>
  `,
})
export class RenombrarRegla {
  private readonly reglasService = inject(ReglasService);

  readonly codigo = input.required<string>();
  readonly nuevo = output<string>();
  readonly cancelado = output<void>();

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  private readonly regla = computed(() => this.reglasService.regla(this.codigo())!);
  protected readonly actual = computed(() => ultima(this.regla()).contenido.nombre);
  protected readonly nombre = linkedSignal(() => this.actual());
  protected readonly error = computed(() => this.reglasService.errorNombre(this.nombre(), this.regla().proceso, this.codigo()));

  constructor() {
    afterNextRender(() => {
      const c = this.caja().nativeElement;
      c.focus({ preventScroll: true });
      c.select();
      c.form?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
}
