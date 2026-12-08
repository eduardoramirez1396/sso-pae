import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, model, output, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { PegaHoja } from '@shared/ui/pega-hoja/pega-hoja';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { nombreTipo } from '../../data/tipos-dato.data';
import { Dato } from '../../models/dato.model';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { conDato } from '../../utils/celda.util';
import {
  conIds,
  conTitulos,
  interpretar,
  leerTitulos,
  MENSAJE,
  NADA,
  NUEVO,
  proponer,
  repetirDeArriba,
  RESPONDE,
} from '../../utils/pegar-tabla.util';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { conMiles } from '../../utils/valor.util';

const MAXIMO = 5_000;
// De una tabla larga se muestran las primeras filas y todas las que tienen algo por corregir.
const A_LA_VISTA = 100;
const LISTA = new Intl.ListFormat('es');

// Una tabla de Excel se revisa aquí antes de volverse los ítems de la regla.
@Component({
  selector: 'app-pegar-tabla',
  imports: [DecimalPipe, Icono, PegaHoja, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './pegar-tabla.html',
})
export class PegarTabla {
  private readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);
  private readonly opcionesService = inject(OpcionesReglaService);

  readonly filas = model<string[][] | null>(null);
  readonly cerrar = output<void>();

  protected readonly repite = signal(false);
  protected readonly aceptadas = signal<string[]>([]);
  private readonly salida = computed(() => this.editor.contenido().salida);
  private readonly datos = computed<Dato[]>(() =>
    this.opcionesService.datos().flatMap((o) => {
      const d = this.editor.buscar()(o.valor);
      return d ? [d] : [];
    }),
  );

  private readonly pegada = computed(() =>
    conTitulos(
      this.filas() ?? [],
      this.datos(),
      this.salida(),
      this.editor.columnas().flatMap((id) => this.editor.buscar()(id) ?? []),
    ),
  );
  // Para qué es cada columna: se propone por el título y se puede cambiar.
  protected readonly mapa = linkedSignal(() => proponer(this.pegada().titulos, this.datos(), this.salida()));
  protected readonly hoja = computed(() => (this.repite() ? repetirDeArriba(this.pegada(), this.mapa()) : this.pegada()));
  protected readonly conHuecos = computed(() => {
    const { filas } = this.pegada();
    return this.mapa().some((id, k) => {
      const primera = [RESPONDE, MENSAJE, NADA].includes(id) ? -1 : filas.findIndex((f) => f[k]);
      return primera >= 0 && filas.some((f, j) => j > primera && !f[k]);
    });
  });
  protected readonly leida = computed(() =>
    interpretar(this.hoja(), this.mapa(), {
      datos: this.datos(),
      salida: this.salida(),
      formulas: this.editor.contenido().formulas,
      aceptadas: this.aceptadas(),
    }),
  );
  protected readonly malas = computed(() => new Map(this.leida().errores.map((e) => [`${e.fila}|${e.columna}`, e.t])));
  protected readonly vistas = computed(() => {
    const malas = new Set(this.leida().errores.map((e) => e.fila));
    return this.hoja().filas.flatMap((f, j) => (j < A_LA_VISTA || malas.has(j) ? [{ f, j }] : []));
  });
  protected readonly ocultas = computed(() => this.hoja().filas.length - this.vistas().length);
  protected readonly errores = computed(() => {
    const listas = new Set(this.porAgregar().flatMap((f) => f.opciones));
    // Lo que se arregla agregando opciones ya se dice aparte.
    return this.leida().errores.filter((e) => !listas.size || !/ no está en /.test(e.t));
  });
  // A un dato que pone el motor u otra regla no se le agregan opciones aquí.
  protected readonly porAgregar = computed(() =>
    this.leida().faltan.filter((f) => !f.dato.origen && !this.aceptadas().includes(f.dato.id)),
  );
  protected readonly nuevos = computed(() =>
    this.leida().nuevos.map((d) => ({ nombre: d.nombre, detalle: d.opciones?.join(', ') ?? nombreTipo(d.tipo).toLowerCase() })),
  );
  protected readonly habia = computed(() => this.editor.contenido().items.filter((i) => conDato(i).length).length);
  protected readonly problema = computed(() => {
    const n = this.hoja().filas.length;
    if (n > MAXIMO) return `Son ${conMiles(String(n))} filas. Se pueden usar hasta ${conMiles(String(MAXIMO))}.`;
    return (
      this.leida().aviso ||
      this.leida()
        .nuevos.map((d) => this.datosService.error(d))
        .find(Boolean) ||
      ''
    );
  });
  protected readonly lista = computed(() => !this.problema() && !this.leida().errores.length && this.leida().items.length > 0);

  protected opciones(k: number): OpcionSelector[] {
    const nombre = leerTitulos(this.hoja().titulos, this.datos())[k].nombre;
    const nuevo = !!nombre && !this.datos().some((d) => d.nombre.toLowerCase() === nombre.toLowerCase());
    return [
      { valor: RESPONDE, etiqueta: 'La respuesta' },
      { valor: MENSAJE, etiqueta: 'El mensaje' },
      { valor: NADA, etiqueta: 'No usar' },
      ...(nuevo ? [{ valor: NUEVO, etiqueta: 'Dato nuevo' }] : []),
      ...this.opcionesService.datos(),
    ];
  }

  protected cambiar(k: number, id: string): void {
    this.mapa.update((l) => l.map((x, j) => (j === k ? id : x)));
  }

  protected textoFaltan = (opciones: string[]) => LISTA.format(opciones);

  protected usar(reemplaza: boolean): void {
    const { items, general, nuevos, faltan, respuestas } = this.leida();
    try {
      const ids = new Map(nuevos.map(({ id, ...d }) => [id, this.datosService.crear(d).id]));
      for (const f of faltan) for (const o of f.opciones) this.datosService.agregarOpcion(f.dato.id, o);
      const s = this.salida();
      const salida = respuestas.length ? { ...s, opciones: [...(s.opciones ?? []), ...respuestas] } : s;
      this.editor.usarTabla(conIds(items, ids), general, salida, reemplaza);
    } catch (e) {
      return this.interfazService.avisar(mensajeError(e), 'peligro');
    }
    this.interfazService.avisar(`${items.length} ${items.length === 1 ? 'fila lista' : 'filas listas'}. Falta guardar.`, 'ok');
    this.cerrar.emit();
  }
}
