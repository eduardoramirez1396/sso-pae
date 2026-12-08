import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, ElementRef, inject, output, signal } from '@angular/core';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { leerHoja } from '@shared/utils/hoja.util';
import { Dato } from '../../models/dato.model';
import { ItemRegla } from '../../models/regla.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { cabeEnFila, conCondicion, conDato, Parte, textoCelda } from '../../utils/celda.util';
import { textoItem, textoToma } from '../../utils/describir.util';
import { CeldaRegla, Hacia } from '../celda-regla/celda-regla';

const RESPONDE = 'responde';
const MENSAJE = 'mensaje';

interface Celda {
  columna: string;
  texto: string;
  error: string;
}

interface Fila {
  item: ItemRegla;
  // Lo que no cabe en columnas se lee entero y se cambia como ítem.
  entera: string;
  celdas: Celda[];
  error: string;
}

// Los ítems vistos como una hoja: cada fila es un ítem y cada columna, un dato.
@Component({
  selector: 'app-tabla-regla',
  imports: [CeldaRegla, Icono, Menu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './tabla-regla.html',
})
export class TablaRegla {
  protected readonly editor = inject(EditorReglaStore);
  private readonly interfazService = inject(InterfazService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly pegada = output<string[][]>();
  readonly verItems = output<void>();

  protected readonly RESPONDE = RESPONDE;
  protected readonly MENSAJE = MENSAJE;
  protected readonly abierta = signal<{ item: string; columna: string } | null>(null);
  protected readonly c = this.editor.contenido;
  protected readonly columnas = computed<Dato[]>(() => this.editor.columnas().flatMap((id) => this.editor.buscar()(id) ?? []));
  protected readonly conMensaje = computed(() => this.c().items.some((i) => i.mensaje));
  // De izquierda a derecha, para moverse con el teclado.
  private readonly orden = computed(() => [...this.columnas().map((d) => d.id), RESPONDE, ...(this.conMensaje() ? [MENSAJE] : [])]);

  protected readonly filas = computed<Fila[]>(() => {
    const c = this.c();
    const buscar = this.editor.buscar();
    const r = this.editor.revision();
    const muestra = this.editor.editable();
    // La unidad ya está en el título.
    const sinUnidad = { ...c, salida: { ...c.salida, unidad: '' } };
    return c.items.map((item) => {
      const cabe = cabeEnFila(item, buscar);
      const falta = muestra ? (r.items[item.id] ?? '') : '';
      const pide = conDato(item);
      const celdas = this.columnas().map((d): Celda => {
        const x = pide.find((y) => y.dato === d.id);
        return { columna: d.id, texto: (x && textoCelda(x, d, buscar)) ?? '', error: (muestra && x && r.condiciones[x.id]) || '' };
      });
      const toma = textoToma(sinUnidad, item);
      const sinToma = falta.startsWith('Falta lo') || falta.startsWith('Esa');
      return {
        item,
        entera: cabe ? '' : textoItem(item, buscar),
        celdas: [
          ...(cabe ? celdas : []),
          { columna: RESPONDE, texto: toma, error: sinToma ? falta : '' },
          ...(this.conMensaje() ? [{ columna: MENSAJE, texto: item.mensaje ?? '', error: '' }] : []),
        ],
        // Una fila recién agregada no se marca en rojo.
        error: falta && !sinToma && pide.length ? falta : '',
      };
    });
  });

  protected dato = (id: string): Dato | null => this.columnas().find((d) => d.id === id) ?? null;

  protected nombre = (columna: string): string => this.dato(columna)?.nombre ?? (columna === MENSAJE ? 'Y le dice' : 'Responde');

  protected abrir(item: string, columna: string): void {
    this.abierta.set({ item, columna });
  }

  protected cambiar(item: ItemRegla, dato: string, parte: Parte | null): void {
    this.editor.cambiarItem(item.id, conCondicion(item, dato, parte, this.editor.columnas()));
  }

  protected cerrar(hacia: Hacia): void {
    const x = this.abierta();
    this.abierta.set(null);
    if (!x || hacia === 'fuera') return;
    const paso = { abajo: [1, 0], derecha: [0, 1], izquierda: [0, -1], aqui: [0, 0] }[hacia];
    this.cdr.detectChanges();
    this.mover(x.item, x.columna, paso[0], paso[1]);
  }

  private mover(item: string, columna: string, dy: number, dx: number): void {
    const l = this.c().items;
    const orden = this.orden();
    let k = l.findIndex((i) => i.id === item) + dy;
    let j = orden.indexOf(columna) + dx;
    // Al pasar del borde se sigue en la fila de al lado.
    if (j >= orden.length) [k, j] = [k + 1, 0];
    if (j < 0) [k, j] = [k - 1, orden.length - 1];
    if (!l[k]) return;
    this.el.querySelector<HTMLElement>(`[data-celda="${l[k].id}|${orden[j]}"]`)?.focus();
  }

  protected tecla(e: KeyboardEvent, item: ItemRegla, columna: string): void {
    const pasos: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };
    if (pasos[e.key]) {
      e.preventDefault();
      return this.mover(item.id, columna, ...pasos[e.key]);
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (columna === RESPONDE) this.editor.cambiarToma(item.id, { valor: '', formula: undefined });
      else if (columna === MENSAJE) this.editor.cambiarItem(item.id, { mensaje: undefined });
      else this.cambiar(item, columna, null);
      return;
    }
    // Al empezar a escribir se abre la celda y la letra cae en ella, como en Excel.
    if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
    this.abrir(item.id, columna);
    this.cdr.detectChanges();
  }

  // Varias celdas copiadas de Excel se revisan antes de usarlas.
  protected pegar(e: ClipboardEvent): void {
    const t = e.clipboardData?.getData('text/plain') ?? '';
    if (!this.editor.editable() || !/[\t\n]/.test(t.trim())) return;
    e.preventDefault();
    this.pegada.emit(leerHoja(t, '\t'));
  }

  protected readonly acciones = (k: number) => (): ItemMenu[] =>
    this.editor.editable()
      ? [
          { id: 'antes', etiqueta: 'Agregar una fila antes', icono: 'flecha-arriba' },
          { id: 'duplicar', etiqueta: 'Duplicar', icono: 'copiar' },
          { id: 'subir', etiqueta: 'Subir', icono: 'chevron-arriba', deshabilitado: k === 0, separa: true },
          { id: 'bajar', etiqueta: 'Bajar', icono: 'chevron-abajo', deshabilitado: k === this.c().items.length - 1 },
          { id: 'quitar', etiqueta: 'Quitar', icono: 'papelera', tono: 'peligro', separa: true },
        ]
      : [];

  protected hacer(accion: string, k: number): void {
    const { id } = this.c().items[k];
    if (accion === 'antes') this.editor.agregarItem(k);
    if (accion === 'duplicar') this.editor.duplicarItem(id);
    if (accion === 'subir') this.editor.moverItem(k, k - 1);
    if (accion === 'bajar') this.editor.moverItem(k, k + 1);
    if (accion === 'quitar') this.editor.quitarItem(id);
  }

  protected menu(e: MouseEvent, k: number): void {
    const b = e.currentTarget as HTMLElement;
    const r = b.getBoundingClientRect();
    this.interfazService.abrirMenu(r.right, r.bottom + 4, this.acciones(k)(), (id) => this.hacer(id, k), `Fila ${k + 1}`, b);
  }

  protected agregar(): void {
    this.editor.agregarItem();
    const ultimo = this.c().items.at(-1)!;
    this.cdr.detectChanges();
    this.el.querySelector<HTMLElement>(`[data-celda="${ultimo.id}|${this.orden()[0]}"]`)?.focus();
  }
}
