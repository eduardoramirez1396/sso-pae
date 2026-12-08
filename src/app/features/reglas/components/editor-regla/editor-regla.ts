import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ExportadorService } from '@core/exportar/exportador.service';
import { Arrastre } from '@shared/ui/arrastre/arrastre';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { reordenar } from '@shared/utils/reordenar.util';
import { nombreTipo } from '../../data/tipos-dato.data';
import { TIPOS_REGLA } from '../../data/tipos-regla.data';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { PiezasReglaService } from '../../services/piezas-regla.service';
import { enHoja } from '../../utils/celda.util';
import { textoToma } from '../../utils/describir.util';
import { BandejaPiezas } from '../bandeja-piezas/bandeja-piezas';
import { FormulasRegla } from '../formulas-regla/formulas-regla';
import { ItemReglaTarjeta } from '../item-regla/item-regla';
import { NuevoDato } from '../nuevo-dato/nuevo-dato';
import { PegarTabla } from '../pegar-tabla/pegar-tabla';
import { RespuestaRegla } from '../respuesta-regla/respuesta-regla';
import { TablaRegla } from '../tabla-regla/tabla-regla';
import { TomaRegla } from '../toma-regla/toma-regla';

// Los ítems se muestran de a pocos: cada uno trae muchos campos.
const TANDA = 30;

@Component({
  selector: 'app-editor-regla',
  imports: [
    BandejaPiezas,
    DecimalPipe,
    FormulasRegla,
    Icono,
    ItemReglaTarjeta,
    NuevoDato,
    PegarTabla,
    RespuestaRegla,
    Selector,
    Suelta,
    TablaRegla,
    TomaRegla,
  ],
  providers: [OpcionesReglaService, PiezasReglaService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block divide-y divide-linea overflow-clip' },
  templateUrl: './editor-regla.html',
})
export class EditorRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly piezas = inject(PiezasReglaService);
  private readonly opcionesService = inject(OpcionesReglaService);
  private readonly exportadorService = inject(ExportadorService);

  protected readonly TIPOS = TIPOS_REGLA;
  protected readonly arrastre = new Arrastre();
  protected readonly conFormulas = computed(
    () => this.c().tipo !== 'parametro' && ((this.editor.editable() && this.c().tipo === 'formula') || this.c().formulas.length > 0),
  );
  protected readonly c = this.editor.contenido;
  protected readonly detalleSalida = computed(() => {
    const s = this.c().salida;
    return s.tipo === 'lista'
      ? (s.varias ? 'una o varias de: ' : '') + (s.opciones ?? []).join(', ')
      : [nombreTipo(s.tipo).toLowerCase(), s.unidad].filter(Boolean).join(', ');
  });
  protected readonly valorGeneral = computed(() => textoToma(this.c(), this.c()));

  protected readonly VISTAS = [
    { id: false, t: 'Ítems' },
    { id: true, t: 'Tabla' },
  ];
  protected readonly hasta = linkedSignal({ source: this.editor.codigo, computation: () => TANDA });
  protected readonly items = computed(() => this.c().items.slice(0, this.hasta()));
  protected readonly pegando = signal(false);
  protected readonly pegada = signal<string[][] | null>(null);
  protected readonly creando = signal<string | null>(null);
  protected readonly columnas = computed<OpcionSelector[]>(() =>
    this.opcionesService.datos().filter((o) => !this.editor.columnas().includes(o.valor)),
  );

  protected ver(tabla: boolean): void {
    this.editor.enTabla.set(tabla);
    this.terminar();
  }

  protected pegar(filas: string[][] | null): void {
    this.pegada.set(filas);
    this.pegando.set(true);
  }

  protected terminar(): void {
    this.pegando.set(false);
    this.pegada.set(null);
  }

  protected verMas(): void {
    this.hasta.update((n) => n + TANDA);
  }

  // Con los mismos títulos que entiende al pegarla de vuelta.
  protected copiar(): void {
    const { titulos, filas } = enHoja(this.c(), this.editor.columnas(), this.editor.buscar());
    void this.exportadorService.copiar(this.c().nombre, titulos, filas);
  }

  protected soltar(e: DragEvent): void {
    const m = this.arrastre.soltar(e);
    if (!m) return;
    const l = this.c().items;
    const pos = (id: string) => l.findIndex((i) => i.id === id);
    this.editor.items(reordenar(l, pos(m.origen), pos(m.destino), m.antes));
  }
}
