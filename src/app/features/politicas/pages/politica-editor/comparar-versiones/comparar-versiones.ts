import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { fecha } from '@core/tiempo/fechas.util';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { valorPolitica } from '../../../utils/politica.util';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-comparar-versiones',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comparar-versiones.html',
  host: { class: 'contents' },
})
export class CompararVersiones {
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly opcionesVersion = computed<OpcionSelector[]>(() =>
    this.editor
      .versiones()
      .map((v, i) => ({ valor: String(v.version), etiqueta: `v${v.version}`, detalle: i === 0 ? 'Vigente' : fecha(v.publicada) })),
  );
  protected readonly comparacion = computed(() => {
    const vs = this.editor.versiones();
    const a = vs.find((v) => v.version === this.editor.desde());
    const b = vs.find((v) => v.version === this.editor.hasta());
    if (!a || !b) return [];
    const vb = valorPolitica(b);
    return valorPolitica(a).map((x, k) => ({ campo: x.campo, antes: x.valor, despues: vb[k].valor, cambio: x.valor !== vb[k].valor }));
  });
  protected readonly resumenComparacion = computed(() => {
    const n = this.comparacion().filter((f) => f.cambio).length;
    if (this.editor.desde() === this.editor.hasta()) return 'Elegiste la misma versión en ambos lados.';
    return n
      ? `${n} ${n === 1 ? 'campo cambió' : 'campos cambiaron'} entre la v${this.editor.desde()} y la v${this.editor.hasta()}.`
      : `No hay diferencias entre la v${this.editor.desde()} y la v${this.editor.hasta()}.`;
  });
}
