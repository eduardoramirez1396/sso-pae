import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { AreaTexto } from './area-texto';
import { MINIMO_MOTIVO } from '../nucleo/motivos';

/** Pide el motivo, en la misma pantalla, antes de activar o desactivar algo. */
@Component({
  selector: 'app-motivo-estado',
  imports: [AreaTexto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block w-full' },
  template: `
    <form (submit)="$event.preventDefault(); confirmar()" (keydown.escape)="cancelar.emit()" novalidate>
      <label class="etiqueta requerido" for="motivo-estado">{{ activar() ? 'Por qué activas ' : 'Por qué desactivas ' }}{{ nombre() }}</label>
      <app-area-texto [valor]="motivo()" [min]="MINIMO" [max]="300" [textos]="ideas()" (elegido)="motivo.set($event)">
        <textarea id="motivo-estado" name="motivo-estado" rows="2" maxlength="300" class="campo !h-auto py-2" [value]="motivo()" (input)="motivo.set($any($event.target).value)" required></textarea>
      </app-area-texto>
      <div class="mt-2 flex justify-end gap-2">
        <button type="button" class="btn btn-sm" (click)="cancelar.emit()">Cancelar</button>
        <button type="submit" class="btn-sm" [class]="activar() ? 'btn-suave' : 'btn-peligro'" [disabled]="motivo().trim().length < MINIMO">{{ activar() ? 'Activar' : 'Desactivar' }}</button>
      </div>
    </form>
  `,
})
export class MotivoEstado {
  readonly activar = input.required<boolean>();
  readonly nombre = input.required<string>();
  readonly ideas = input<string[]>([]);
  readonly confirmado = output<string>();
  readonly cancelar = output<void>();
  protected readonly MINIMO = MINIMO_MOTIVO;
  protected readonly motivo = signal('');

  protected confirmar(): void {
    if (this.motivo().trim().length >= MINIMO_MOTIVO) this.confirmado.emit(this.motivo());
  }
}
