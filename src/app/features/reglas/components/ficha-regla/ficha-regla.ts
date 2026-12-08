import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { CampoSustento } from '@features/sustentos/components/campo-sustento/campo-sustento';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { CampoProposito } from '../campo-proposito/campo-proposito';
import { fechaCorta } from '../../utils/valor.util';

@Component({
  selector: 'app-ficha-regla',
  imports: [CampoFecha, CampoProposito, CampoSustento, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './ficha-regla.html',
})
export class FichaRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly catalogosService = inject(CatalogosService);
  protected readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);

  protected readonly c = this.editor.contenido;
  protected readonly categorias = computed<OpcionSelector[]>(() =>
    this.reglasService.categorias(this.editor.regla()!.proceso).map((x) => ({ valor: x, etiqueta: x })),
  );
  protected readonly tema = computed(() =>
    [this.procesosService.proceso(this.editor.regla()!.proceso)?.nombre, this.c().nombre, this.c().descripcion, this.c().categoria].join(
      ' ',
    ),
  );
  protected readonly lectura = computed(() => {
    const c = this.c();
    const desde = c.desde ? `Desde el ${fechaCorta(c.desde)}` : 'Desde que se publique';
    return [
      { t: 'Para qué sirve', v: c.descripcion },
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
