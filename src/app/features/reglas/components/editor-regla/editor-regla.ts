import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Arrastre } from '@shared/ui/arrastre/arrastre';
import { Icono } from '@shared/ui/icono/icono';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { reordenar } from '@shared/utils/reordenar.util';
import { nombreTipo } from '../../data/tipos-dato.data';
import { TIPOS_REGLA } from '../../data/tipos-regla.data';
import { DefinicionDato } from '../../models/dato.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { PiezasReglaService } from '../../services/piezas-regla.service';
import { textoToma } from '../../utils/describir.util';
import { BandejaPiezas } from '../bandeja-piezas/bandeja-piezas';
import { DefinicionDatoCampos } from '../definicion-dato/definicion-dato';
import { FormulasRegla } from '../formulas-regla/formulas-regla';
import { ItemReglaTarjeta } from '../item-regla/item-regla';
import { TomaRegla } from '../toma-regla/toma-regla';

@Component({
  selector: 'app-editor-regla',
  imports: [BandejaPiezas, DefinicionDatoCampos, FormulasRegla, Icono, ItemReglaTarjeta, Suelta, TomaRegla],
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
  protected readonly cambiandoSalida = signal(false);
  protected readonly conFormulas = computed(
    () => this.c().tipo !== 'parametro' && (this.editor.editable() || this.c().formulas.length > 0),
  );
  protected readonly c = this.editor.contenido;
  protected readonly detalleSalida = computed(() => {
    const s = this.c().salida;
    return s.tipo === 'lista' ? (s.opciones ?? []).join(', ') : [nombreTipo(s.tipo).toLowerCase(), s.unidad].filter(Boolean).join(', ');
  });
  protected readonly valorGeneral = computed(() => textoToma(this.c(), this.c()));

  protected cambiarSalida(salida: DefinicionDato): void {
    const otro = salida.tipo !== this.c().salida.tipo;
    const vacia = { valor: '', formula: undefined };
    this.editor.cambiar(otro ? { salida, ...vacia, items: this.c().items.map((i) => ({ ...i, ...vacia })) } : { salida });
  }

  protected soltar(e: DragEvent): void {
    const m = this.arrastre.soltar(e);
    if (!m) return;
    const l = this.c().items;
    const pos = (id: string) => l.findIndex((i) => i.id === id);
    this.editor.items(reordenar(l, pos(m.origen), pos(m.destino), m.antes));
  }
}
