import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { NuevaSituacion } from '@features/situaciones/components/nueva-situacion/nueva-situacion';
import { Icono } from '@shared/ui/icono/icono';
import { Pieza } from '@shared/ui/jalar/pieza.directive';
import { Dato } from '../../models/dato.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { GrupoPiezas, PiezasReglaService, TipoPieza } from '../../services/piezas-regla.service';
import { limpio } from '../../utils/valor.util';
import { NuevoDato } from '../nuevo-dato/nuevo-dato';

const A_LA_VISTA = 6;

const COLORES: Record<TipoPieza, string> = {
  dato: 'text-tenue',
  situacion: 'text-sky-700',
  valor: 'text-marca-700',
  formula: 'text-marca-700',
};

// Lo que se jala a la regla. Sigue a la vista al bajar, para soltar también en los últimos ítems.
@Component({
  selector: 'app-bandeja-piezas',
  imports: [Icono, NuevaSituacion, NuevoDato, Pieza],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block bg-white px-4 py-3 lg:sticky lg:top-16 lg:z-10' },
  templateUrl: './bandeja-piezas.html',
})
export class BandejaPiezas {
  protected readonly piezas = inject(PiezasReglaService);
  protected readonly editor = inject(EditorReglaStore);

  protected readonly COLORES = COLORES;
  protected readonly texto = signal('');
  protected readonly creando = signal('');
  protected readonly otra = signal<{ nombre: string } | null>(null);
  protected readonly conSituaciones = computed(() => this.piezas.grupos().some((g) => g.id === 'situaciones'));
  private readonly elegido = signal<GrupoPiezas>('datos');
  protected readonly grupo = computed(() => this.piezas.grupos().find((g) => g.id === this.elegido()) ?? this.piezas.grupos()[0]);
  // Al buscar se mira en todos los grupos a la vez.
  private readonly halladas = computed(() => {
    const t = limpio(this.texto());
    return t
      ? this.piezas.grupos().flatMap((g) => g.piezas.filter((p) => limpio(`${p.t} ${p.id} ${p.tambien ?? ''}`).includes(t)))
      : (this.grupo()?.piezas ?? []);
  });
  protected readonly todas = linkedSignal({ source: () => [this.elegido(), this.texto()].join(), computation: () => false });
  protected readonly visibles = computed(() => (this.todas() ? this.halladas() : this.halladas().slice(0, A_LA_VISTA)));
  protected readonly faltan = computed(() => this.halladas().length - this.visibles().length);

  protected elegir(g: GrupoPiezas): void {
    this.texto.set('');
    this.elegido.set(g);
  }

  protected conOtra(nombre: string): void {
    this.otra.set(null);
    this.texto.set('');
    this.piezas.tocar({ tipo: 'situacion', id: nombre, t: nombre });
  }

  protected creado(d: Dato): void {
    this.creando.set('');
    this.texto.set('');
    this.piezas.tocar({ tipo: 'dato', id: d.id, t: d.nombre });
  }
}
