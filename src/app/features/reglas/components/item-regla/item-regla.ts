import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { Condicion, ItemRegla } from '../../models/regla.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { DatosService } from '../../services/datos.service';
import { ReglasService } from '../../services/reglas.service';
import { textoCondicion, textoToma } from '../../utils/describir.util';
import { condicionNueva } from '../../utils/item.util';
import { CondicionRegla } from '../condicion-regla/condicion-regla';
import { TomaRegla } from '../toma-regla/toma-regla';

@Component({
  selector: 'app-item-regla',
  imports: [CondicionRegla, Icono, TomaRegla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './item-regla.html',
})
export class ItemReglaTarjeta {
  protected readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly interfazService = inject(InterfazService);

  readonly item = input.required<ItemRegla>();
  readonly n = input.required<number>();
  // Ítem que manda en el caso que se está probando.
  readonly marcado = input(false);

  // Condición cuyo dato se está corrigiendo.
  protected readonly corrigiendo = signal<string | null>(null);
  protected readonly error = computed(() => this.editor.revision().items[this.item().id] ?? '');
  protected readonly textos = computed(() => this.item().condiciones.map((c) => textoCondicion(c, this.editor.buscar())));
  protected readonly toma = computed(() => textoToma(this.editor.contenido(), this.item()));

  protected cambiarCondicion(id: string, c: Partial<Condicion>): void {
    this.condiciones(this.item().condiciones.map((x) => (x.id === id ? { ...x, ...c } : x)));
  }

  protected quitarCondicion(id: string): void {
    this.condiciones(this.item().condiciones.filter((x) => x.id !== id));
  }

  protected agregarCondicion(): void {
    this.condiciones([...this.item().condiciones, condicionNueva()]);
  }

  protected alternarUnion(): void {
    this.editor.cambiarItem(this.item().id, { union: this.item().union === 'y' ? 'o' : 'y' });
  }

  private condiciones(condiciones: Condicion[]): void {
    this.editor.cambiarItem(this.item().id, { condiciones });
  }

  // Un dato se corrige solo mientras ninguna otra regla lo usa.
  private corregibles() {
    const vistos = new Set<string>();
    return this.item().condiciones.flatMap((c) => {
      const d = this.datosService.dato(c.dato);
      if (!d || d.origen || vistos.has(d.id) || this.reglasService.datoUsado(d.id, this.editor.codigo())) return [];
      vistos.add(d.id);
      return [{ id: c.id, etiqueta: `Corregir el dato ${d.nombre}`, icono: 'lapiz' }];
    });
  }

  protected menu(e: MouseEvent): void {
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    const id = this.item().id;
    const k = this.n() - 1;
    const total = this.editor.contenido().items.length;
    this.interfazService.abrirMenu(
      r.right,
      r.bottom + 4,
      [
        { id: 'subir', etiqueta: 'Subir', icono: 'flecha-arriba', deshabilitado: k === 0 },
        { id: 'bajar', etiqueta: 'Bajar', icono: 'flecha-abajo', deshabilitado: k === total - 1 },
        { id: 'duplicar', etiqueta: 'Duplicar', icono: 'copiar' },
        ...this.corregibles(),
        { id: 'quitar', etiqueta: 'Quitar', icono: 'papelera', tono: 'peligro' },
      ],
      (accion) => {
        if (this.item().condiciones.some((c) => c.id === accion)) this.corrigiendo.set(accion);
        if (accion === 'subir') this.editor.moverItem(k, k - 1);
        if (accion === 'bajar') this.editor.moverItem(k, k + 1);
        if (accion === 'duplicar') this.editor.duplicarItem(id);
        if (accion === 'quitar') this.editor.quitarItem(id);
      },
      `Ítem ${this.n()}`,
      b,
    );
  }
}
