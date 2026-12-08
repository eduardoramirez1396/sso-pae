import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Arrastre } from '@shared/ui/arrastre/arrastre';
import { Icono } from '@shared/ui/icono/icono';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { reordenar } from '@shared/utils/reordenar.util';
import { nombreTipo } from '../../data/tipos-dato.data';
import { TIPOS_REGLA } from '../../data/tipos-regla.data';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { PiezasReglaService } from '../../services/piezas-regla.service';
import { textoToma } from '../../utils/describir.util';
import { BandejaPiezas } from '../bandeja-piezas/bandeja-piezas';
import { FormulasRegla } from '../formulas-regla/formulas-regla';
import { ItemReglaTarjeta } from '../item-regla/item-regla';
import { RespuestaRegla } from '../respuesta-regla/respuesta-regla';
import { TomaRegla } from '../toma-regla/toma-regla';

@Component({
  selector: 'app-editor-regla',
  imports: [BandejaPiezas, FormulasRegla, Icono, ItemReglaTarjeta, RespuestaRegla, Suelta, TomaRegla],
  providers: [OpcionesReglaService, PiezasReglaService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block divide-y divide-linea overflow-clip' },
  templateUrl: './editor-regla.html',
})
export class EditorRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly piezas = inject(PiezasReglaService);

  protected readonly TIPOS = TIPOS_REGLA;
  protected readonly arrastre = new Arrastre();
  protected readonly conFormulas = computed(
    () => this.c().tipo !== 'parametro' && ((this.editor.editable() && this.c().tipo === 'formula') || this.c().formulas.length > 0),
  );
  protected readonly c = this.editor.contenido;
  protected readonly detalleSalida = computed(() => {
    const s = this.c().salida;
    return s.tipo === 'lista' ? (s.opciones ?? []).join(', ') : [nombreTipo(s.tipo).toLowerCase(), s.unidad].filter(Boolean).join(', ');
  });
  protected readonly valorGeneral = computed(() => textoToma(this.c(), this.c()));

  protected soltar(e: DragEvent): void {
    const m = this.arrastre.soltar(e);
    if (!m) return;
    const l = this.c().items;
    const pos = (id: string) => l.findIndex((i) => i.id === id);
    this.editor.items(reordenar(l, pos(m.origen), pos(m.destino), m.antes));
  }
}
