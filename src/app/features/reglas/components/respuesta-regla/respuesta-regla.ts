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
        <label class="etiqueta requerido" [for]="uid + '-opciones'">Respuestas posibles</label>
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
