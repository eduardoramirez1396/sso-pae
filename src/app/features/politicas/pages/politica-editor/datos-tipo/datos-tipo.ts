import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-datos-tipo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datos-tipo.html',
  host: { class: 'contents' },
})
export class DatosTipo {
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly perfiles = computed(() => {
    const porApp = new Map<string, string[]>();
    for (const p of this.perfilesService.perfilesPara(this.editor.tipoId())) porApp.set(p.app, [...(porApp.get(p.app) ?? []), p.nombre]);
    return [...porApp].map(([app, nombres]) => ({ app: this.consultaAplicativosService.nombreApp(app), nombres: nombres.join(', ') }));
  });
}
