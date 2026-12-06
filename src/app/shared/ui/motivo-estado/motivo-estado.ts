import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MINIMO_MOTIVO } from '../../utils/motivo.util';
import { AreaTexto } from '../area-texto/area-texto';

@Component({
  selector: 'app-motivo-estado',
  imports: [AreaTexto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer block w-full' },
  templateUrl: './motivo-estado.html',
})
export class MotivoEstado {
  readonly activar = input.required<boolean>();
  readonly nombre = input.required<string>();
  readonly ideas = input<string[]>([]);
  readonly confirmado = output<string>();
  readonly cancelar = output<void>();

  protected readonly MINIMO_MOTIVO = MINIMO_MOTIVO;
  protected readonly motivo = signal('');

  protected confirmar(): void {
    if (this.motivo().trim().length >= MINIMO_MOTIVO) this.confirmado.emit(this.motivo());
  }
}
