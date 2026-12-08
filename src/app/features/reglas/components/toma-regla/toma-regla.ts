import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, linkedSignal } from '@angular/core';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Toma } from '../../models/regla.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { puedeCalcularse } from '../../utils/revisar.util';
import { CampoValor } from '../campo-valor/campo-valor';

const tono = (c: string) => ({ background: c, boxShadow: `0 0 0 6px ${c}`, borderRadius: '8px' });
const RESALTE = [tono('var(--color-marca-200)'), { ...tono('var(--color-marca-200)'), offset: 0.35 }, tono('transparent')];

// El valor que toma un ítem o la regla: escrito o sacado de una fórmula.
@Component({
  selector: 'app-toma-regla',
  imports: [CampoValor, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-1 flex-wrap items-center gap-2' },
  template: `
    @if (calculable() && !soloFormula()) {
      <span class="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" [attr.aria-label]="etiqueta()">
        @for (m of MODOS; track m.id) {
          <button
            type="button"
            class="h-9 rounded-md px-3 text-[13px]"
            [class]="modo() === m.id ? 'bg-white font-semibold text-marca-700 shadow-sm' : 'text-tinta-2'"
            [attr.aria-pressed]="modo() === m.id"
            (click)="elegirModo(m.id)">
            {{ m.t }}
          </button>
        }
      </span>
    }
    @if (modo() === 'formula') {
      <app-selector
        class="max-w-80 min-w-44 flex-1"
        [etiqueta]="etiqueta() + ', fórmula'"
        placeholder="Elige o crea una fórmula"
        [opciones]="formulas()"
        [requerido]="true"
        crear="fórmula"
        [creaFuera]="true"
        (creado)="crear($event)"
        [valor]="toma().formula ?? ''"
        (valorChange)="elegir($event)" />
    } @else {
      <app-campo-valor
        class="min-w-40 flex-1"
        [class.max-w-72]="!editor.contenido().salida.varias"
        [def]="editor.contenido().salida"
        [etiqueta]="etiqueta()"
        [vacio]="vacio()"
        [creaOpcion]="true"
        (opcionCreada)="editor.responder(item(), $event)"
        [valor]="toma().valor"
        (valorChange)="editor.cambiarToma(item(), { valor: $event, formula: undefined })" />
    }
  `,
})
export class TomaRegla {
  protected readonly editor = inject(EditorReglaStore);

  readonly toma = input.required<Toma>();
  // Sin ítem, es el valor general de la regla.
  readonly item = input<string | null>(null);
  readonly etiqueta = input('Valor');
  readonly vacio = input('');
  readonly soloFormula = input(false);

  protected readonly MODOS = [
    { id: 'valor', t: 'Valor' },
    { id: 'formula', t: 'Fórmula' },
  ] as const;
  protected readonly calculable = computed(() => puedeCalcularse(this.editor.contenido().salida));
  private readonly conFormula = computed(() => this.calculable() && (this.soloFormula() || !!this.toma().formula));
  protected readonly modo = linkedSignal<'valor' | 'formula'>(() => (this.conFormula() ? 'formula' : 'valor'));
  protected readonly formulas = computed<OpcionSelector[]>(() => {
    const { formulas, salida } = this.editor.contenido();
    // La elegida va siempre: mientras se arma, todavía no se sabe qué da.
    return formulas
      .filter((f) => f.id === this.toma().formula || this.editor.buscar()(f.id)?.tipo === salida.tipo)
      .map((f) => ({ valor: f.id, etiqueta: f.nombre || 'Sin nombre' }));
  });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let antes = '';
    // Al cambiar con qué responde, se ve dónde se llena ahora.
    afterRenderEffect(() => {
      const tipo = this.editor.contenido().salida.tipo;
      if (antes && antes !== tipo) el.animate(RESALTE, { duration: 1800, easing: 'ease-out' });
      antes = tipo;
    });
  }

  protected elegirModo(m: 'valor' | 'formula'): void {
    this.modo.set(m);
    if (m === 'valor' && this.toma().formula) this.editor.cambiarToma(this.item(), { valor: '', formula: undefined });
  }

  protected elegir(formula: string): void {
    this.editor.cambiarToma(this.item(), { valor: '', formula });
  }

  protected crear(nombre: string): void {
    this.elegir(this.editor.agregarFormula(nombre));
  }
}
