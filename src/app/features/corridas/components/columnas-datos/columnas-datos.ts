import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CampoValor } from '@features/reglas/components/campo-valor/campo-valor';
import { Dato } from '@features/reglas/models/dato.model';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { CorridaHojaStore } from '../../services/corrida-hoja.store';

// De qué columna sale cada dato, y lo que el archivo no trae.
@Component({
  selector: 'app-columnas-datos',
  imports: [CampoValor, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './columnas-datos.html',
})
export class ColumnasDatos {
  protected readonly corrida = inject(CorridaHojaStore);

  readonly datos = input.required<Dato[]>();

  private readonly viene = (d: Dato) => this.corrida.columnas()[d.id] >= 0;
  protected readonly noVienen = computed(() => this.datos().filter((d) => !this.viene(d)));
  // Las que conviene que alguien mire: se reconocieron por parecido o las eligió la persona.
  protected readonly elegidas = computed(() => this.datos().filter((d) => this.viene(d) && this.corrida.porElegir().has(d.id)));
  // De cuáles está buscando la columna.
  protected readonly buscando = signal<string[]>([]);

  protected opciones(dato: string): OpcionSelector[] {
    const deOtro = new Set(Object.entries(this.corrida.columnas()).flatMap(([id, k]) => (id === dato ? [] : [k])));
    return this.corrida.titulos().flatMap((t, k) => (t && !deOtro.has(k) ? [{ valor: String(k), etiqueta: t }] : []));
  }

  protected buscar(dato: string): void {
    this.buscando.update((l) => [...l, dato]);
  }

  protected elegir(dato: string, columna: string): void {
    this.buscando.update((l) => l.filter((x) => x !== dato));
    this.corrida.elegirColumna(dato, columna ? Number(columna) : -1);
  }
}
