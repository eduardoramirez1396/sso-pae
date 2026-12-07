import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { fechaCorta } from '../../utils/valor.util';

@Component({
  selector: 'app-ficha-regla',
  imports: [CampoFecha, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './ficha-regla.html',
})
export class FichaRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly catalogosService = inject(CatalogosService);
  protected readonly reglasService = inject(ReglasService);

  protected readonly c = this.editor.contenido;
  protected readonly categorias = computed<OpcionSelector[]>(() =>
    this.reglasService.categorias(this.editor.regla()!.proceso).map((x) => ({ valor: x, etiqueta: x })),
  );
  protected readonly lectura = computed(() => {
    const c = this.c();
    const desde = c.desde ? `Desde el ${fechaCorta(c.desde)}` : 'Desde que se publique';
    return [
      { t: 'Descripción', v: c.descripcion },
      { t: 'Sistema', v: c.sistemas.map(this.catalogosService.nombreSistema).join(', ') },
      { t: 'Categoría', v: c.categoria },
      { t: 'Vigencia', v: `${desde}${c.hasta ? ` hasta el ${fechaCorta(c.hasta)}` : ', sin fecha de fin'}` },
      { t: 'Ámbito', v: c.ambito },
      { t: 'Dueño', v: c.dueno },
      { t: 'Sustento', v: c.sustento },
      ...(this.editor.version()!.n > 1 ? [{ t: 'Qué cambia', v: this.editor.cambio() }] : []),
    ];
  });
}
