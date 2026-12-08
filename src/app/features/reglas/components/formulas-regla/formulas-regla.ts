import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { PiezasReglaService } from '../../services/piezas-regla.service';
import { textoFormula } from '../../utils/describir.util';
import { EditorFormula } from '../editor-formula/editor-formula';

@Component({
  selector: 'app-formulas-regla',
  imports: [EditorFormula, Icono, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block scroll-mt-20' },
  templateUrl: './formulas-regla.html',
})
export class FormulasRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly piezas = inject(PiezasReglaService);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly formulas = computed(() =>
    this.editor.contenido().formulas.map((f) => ({
      f,
      texto: textoFormula(f, this.editor.buscar()),
      valor: this.editor.calculado()[f.id] ?? '',
      usos: this.editor.usosFormula(f.id),
      incompleta: !!this.editor.revision().formulas[f.id],
    })),
  );

  constructor() {
    // Si se crea desde un ítem, la pantalla va hasta la fórmula.
    effect(() => {
      const id = this.editor.formulaAbierta();
      if (id)
        setTimeout(() =>
          this.anfitrion.nativeElement.querySelector(`[data-f="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
        );
    });
  }

  protected quitar(id: string): void {
    this.editor.quitarFormula(id);
    this.editor.formulaAbierta.set(null);
  }
}
