import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { Condicion, ItemRegla } from '../../models/regla.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { PiezasReglaService } from '../../services/piezas-regla.service';
import { ReglasService } from '../../services/reglas.service';
import { codigoRegla } from '../../utils/contexto.util';
import { textoCondicion, textoToma } from '../../utils/describir.util';
import { condicionNueva } from '../../utils/item.util';
import { CondicionRegla } from '../condicion-regla/condicion-regla';
import { TomaRegla } from '../toma-regla/toma-regla';

const VER = 'ver:';

@Component({
  selector: 'app-item-regla',
  imports: [CondicionRegla, Icono, Menu, Suelta, TomaRegla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './item-regla.html',
})
export class ItemReglaTarjeta {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly piezas = inject(PiezasReglaService);
  private readonly router = inject(Router);
  private readonly reglasService = inject(ReglasService);
  private readonly interfazService = inject(InterfazService);

  readonly item = input.required<ItemRegla>();
  readonly n = input.required<number>();
  // Ítem que manda en el caso que se está probando.
  readonly marcado = input(false);

  protected readonly UNIONES = [
    { id: 'y', t: 'Todas (y)' },
    { id: 'o', t: 'Basta una (o)' },
  ] as const;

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

  // Un dato se corrige aquí mientras ninguna otra regla lo usa. Si no, se va a donde está configurado.
  private datos(): ItemMenu[] {
    const vistos = new Set<string>();
    return this.item().condiciones.flatMap((c) => {
      const d = this.editor.buscar()(c.dato);
      if (!d || vistos.has(d.id) || d.origen === 'formula' || d.origen === 'situacion') return [];
      const separa = !vistos.size;
      vistos.add(d.id);
      if (d.origen === 'regla')
        return [{ id: `${VER}/reglas/${codigoRegla(d.id)}`, etiqueta: `Ver la regla ${d.nombre}`, icono: 'ramas', separa }];
      return this.reglasService.datoUsado(d.id, this.editor.codigo())
        ? [{ id: `${VER}/datos/${d.id}`, etiqueta: `Ver el dato ${d.nombre}`, icono: 'lista', separa }]
        : [{ id: c.id, etiqueta: `Corregir el dato ${d.nombre}`, icono: 'lapiz', separa }];
    });
  }

  protected readonly acciones = (): ItemMenu[] => {
    if (!this.editor.editable()) return [];
    const k = this.n() - 1;
    return [
      { id: 'condicion', etiqueta: 'Agregar condición', icono: 'mas' },
      { id: 'antes', etiqueta: 'Agregar un ítem antes', icono: 'flecha-arriba' },
      { id: 'duplicar', etiqueta: 'Duplicar', icono: 'copiar' },
      { id: 'subir', etiqueta: 'Subir', icono: 'chevron-arriba', deshabilitado: k === 0, separa: true },
      { id: 'bajar', etiqueta: 'Bajar', icono: 'chevron-abajo', deshabilitado: k === this.editor.contenido().items.length - 1 },
      ...this.datos(),
      { id: 'quitar', etiqueta: 'Quitar', icono: 'papelera', tono: 'peligro', separa: true },
    ];
  };

  protected hacer(accion: string): void {
    const id = this.item().id;
    const k = this.n() - 1;
    if (this.item().condiciones.some((c) => c.id === accion)) this.corrigiendo.set(accion);
    if (accion.startsWith(VER)) void this.router.navigateByUrl(accion.slice(VER.length));
    if (accion === 'condicion') this.agregarCondicion();
    if (accion === 'antes') this.editor.agregarItem(k);
    if (accion === 'subir') this.editor.moverItem(k, k - 1);
    if (accion === 'bajar') this.editor.moverItem(k, k + 1);
    if (accion === 'duplicar') this.editor.duplicarItem(id);
    if (accion === 'quitar') this.editor.quitarItem(id);
  }

  protected menu(e: MouseEvent): void {
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    this.interfazService.abrirMenu(r.right, r.bottom + 4, this.acciones(), (id) => this.hacer(id), `Ítem ${this.n()}`, b);
  }
}
