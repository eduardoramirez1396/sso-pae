import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { PoliticasService } from '../../../services/politicas.service';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-cambios-politica',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cambios-politica.html',
  host: { class: 'block' },
})
export class CambiosPolitica {
  private readonly politicasService = inject(PoliticasService);
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly impacto = computed(() => this.politicasService.impacto(this.editor.tipoId(), this.editor.b()));
}
