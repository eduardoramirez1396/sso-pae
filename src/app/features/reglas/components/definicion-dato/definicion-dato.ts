import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { Selector } from '@shared/ui/selector/selector';
import { TIPOS_DATO } from '../../data/tipos-dato.data';
import { DefinicionDato, TipoDato } from '../../models/dato.model';

let secuencia = 0;

@Component({
  selector: 'app-definicion-dato',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Se acomoda al ancho que le toca, no al de la pantalla: también va dentro de un ítem.
  host: { class: '@container block' },
  templateUrl: './definicion-dato.html',
})
export class DefinicionDatoCampos {
  readonly def = model.required<DefinicionDato>();
  readonly titulo = input('Nombre');
  readonly ejemplo = input('');

  protected readonly TIPOS = TIPOS_DATO;
  protected readonly uid = `def-${++secuencia}`;

  protected cambiar(c: Partial<DefinicionDato>): void {
    this.def.update((d) => ({ ...d, ...c }));
  }

  protected tipo(tipo: TipoDato): void {
    if (tipo !== this.def().tipo) this.def.set({ nombre: this.def().nombre, tipo, ...(tipo === 'lista' ? { opciones: [] } : {}) });
  }
}
