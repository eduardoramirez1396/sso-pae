import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Etiquetas } from '@shared/ui/etiquetas/etiquetas';
import { Icono } from '@shared/ui/icono/icono';
import { RESPUESTAS } from '../../data/tipos-dato.data';
import { DefinicionDato, TipoDato } from '../../models/dato.model';

let secuencia = 0;

// Con qué responde la regla. Cada tipo enseña cómo se ve su respuesta.
@Component({
  selector: 'app-respuesta-regla',
  imports: [Etiquetas, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    <span class="etiqueta" [id]="uid + '-tipo'">Responde con</span>
    <div class="grid grid-cols-2 gap-1.5" [class.@md:grid-cols-5]="!calcula()" role="group" [attr.aria-labelledby]="uid + '-tipo'">
      @for (t of tipos(); track t.id) {
        <button
          type="button"
          class="rounded-xl border px-3 py-2 text-left @max-md:odd:last:col-span-2"
          [class]="
            def().tipo === t.id ? 'border-marca-500 bg-marca-50 ring-2 ring-marca-100' : 'border-linea bg-white hover:border-marca-300'
          "
          [attr.aria-pressed]="def().tipo === t.id"
          (click)="elegir(t.id)">
          <b class="flex items-center justify-between gap-1 text-[13.5px] whitespace-nowrap">
            {{ t.t }}
            @if (def().tipo === t.id) {
              <app-icono n="check" [tam]="14" class="text-marca-700" />
            }
          </b>
          <span class="block truncate text-[12px] text-tenue">{{ t.ejemplo }}</span>
        </button>
      }
    </div>
    @if (def().tipo === 'lista') {
      <div class="animar-aparecer mt-3">
        <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label class="etiqueta requerido mb-0" [for]="uid + '-opciones'">Respuestas posibles</label>
          <span class="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Cuántas da a la vez">
            @for (v of CUANTAS; track v.t) {
              <button
                type="button"
                class="h-8 rounded-md px-2.5 text-[13px]"
                [class]="!!def().varias === v.varias ? 'bg-white font-semibold text-marca-700 shadow-sm' : 'text-tinta-2'"
                [attr.aria-pressed]="!!def().varias === v.varias"
                (click)="cuantas(v.varias)">
                {{ v.t }}
              </button>
            }
          </span>
        </div>
        <app-etiquetas [idCampo]="uid + '-opciones'" [valores]="def().opciones ?? []" (valoresChange)="cambiar({ opciones: $event })" />
      </div>
    }
    @if (def().tipo === 'numero') {
      <div class="animar-aparecer mt-3">
        <label class="etiqueta" [for]="uid + '-unidad'">Se mide en</label>
        <input
          #unidad
          class="campo max-w-64"
          maxlength="15"
          autocomplete="off"
          placeholder="días, kilos, soles"
          [id]="uid + '-unidad'"
          [value]="def().unidad ?? ''"
          (input)="cambiar({ unidad: unidad.value })" />
      </div>
    }
  `,
})
export class RespuestaRegla {
  readonly def = model.required<DefinicionDato>();
  // Lo que se calcula solo puede ser un número o una fecha.
  readonly calcula = input(false);

  protected readonly uid = `resp-${++secuencia}`;
  protected readonly tipos = computed(() => RESPUESTAS.filter((t) => !this.calcula() || t.id === 'numero' || t.id === 'fecha'));
  // Para mirar otro tipo y volver sin perder lo escrito.
  private readonly dejadas = new Map<TipoDato, DefinicionDato>();

  protected readonly CUANTAS = [
    { varias: false, t: 'Da una' },
    { varias: true, t: 'Puede dar varias' },
  ];

  protected cuantas(varias: boolean): void {
    const { varias: _, ...d } = this.def();
    this.def.set(varias ? { ...d, varias } : d);
  }

  protected cambiar(c: Partial<DefinicionDato>): void {
    this.def.update((d) => ({ ...d, ...c }));
  }

  protected elegir(tipo: TipoDato): void {
    const d = this.def();
    if (tipo === d.tipo) return;
    this.dejadas.set(d.tipo, d);
    this.def.set({ ...(this.dejadas.get(tipo) ?? { tipo, ...(tipo === 'lista' ? { opciones: [] } : {}) }), nombre: d.nombre });
  }
}
