import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { RESPUESTAS } from '@features/reglas/data/tipos-dato.data';
import { TIPOS_REGLA } from '@features/reglas/data/tipos-regla.data';
import { TipoDato } from '@features/reglas/models/dato.model';
import { TipoRegla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ProcesosService } from '../../services/procesos.service';

// Solo pide el nombre. Lo demás lo toma del proceso y se completa al abrirla.
@Component({
  selector: 'app-regla-rapida',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'animar-aparecer absolute z-30 block', '(keydown.escape)': 'cancelada.emit()' },
  template: `
    <form
      class="rounded-xl border-[1.5px] border-marca-500 bg-white p-3 shadow-lg ring-4 ring-marca-100 scroll-mb-4 max-lg:scroll-mb-24"
      novalidate
      (submit)="$event.preventDefault(); crear()">
      <label class="etiqueta" for="rr-nombre">Nombre de la regla</label>
      <input
        #caja
        id="rr-nombre"
        class="campo"
        maxlength="80"
        autocomplete="off"
        [placeholder]="ejemplo()"
        [value]="nombre()"
        [attr.aria-invalid]="!!nombre() && !!error()"
        (input)="nombre.set(caja.value)" />
      <p class="error-campo" aria-live="polite">{{ nombre() ? error() : '' }}</p>
      <label class="etiqueta mt-2" for="rr-da">Responde con</label>
      <app-selector
        idCampo="rr-da"
        [requerido]="true"
        [opciones]="tipos()"
        [valor]="responde()"
        (valorChange)="responde.set($any($event))" />
      @if (!conSistemas()) {
        <label class="etiqueta requerido mt-2" for="rr-sistema">Sistema que la usa</label>
        <app-selector
          idCampo="rr-sistema"
          [multiple]="true"
          [opciones]="catalogosService.sistemas()"
          placeholder="Elige"
          [(valores)]="sistemas" />
      }
      <div class="mt-3 flex justify-end gap-2">
        <button type="button" class="btn-fantasma btn-sm" (click)="cancelada.emit()">Cancelar</button>
        <button type="submit" class="btn-primario btn-sm" [disabled]="!lista()">Crear</button>
      </div>
    </form>
  `,
})
export class ReglaRapida {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  protected readonly catalogosService = inject(CatalogosService);
  private readonly interfazService = inject(InterfazService);

  readonly proceso = input.required<string>();
  readonly tipo = input.required<TipoRegla>();
  readonly creada = output<string>();
  readonly cancelada = output<void>();

  private readonly caja = viewChild.required<ElementRef<HTMLInputElement>>('caja');
  protected readonly ejemplo = computed(() => TIPOS_REGLA.find((t) => t.id === this.tipo())!.uno);
  protected readonly nombre = signal('');
  protected readonly responde = linkedSignal<TipoDato>(() => (this.tipo() === 'tabla' ? 'sino' : 'numero'));
  protected readonly tipos = computed(() =>
    RESPUESTAS.filter((t) => this.tipo() !== 'formula' || t.id === 'numero' || t.id === 'fecha').map((t) => ({
      valor: t.id,
      etiqueta: t.t,
      detalle: t.ejemplo,
    })),
  );
  // El proceso puede no decir todavía qué sistemas lo usan.
  protected readonly conSistemas = computed(() => !!this.procesosService.proceso(this.proceso())?.sistemas.length);
  protected readonly sistemas = linkedSignal(() => this.procesosService.proceso(this.proceso())?.sistemas ?? []);
  protected readonly error = computed(() => this.reglasService.errorNombre(this.nombre(), this.proceso()));
  protected readonly lista = computed(() => !this.error() && this.sistemas().length > 0);

  constructor() {
    afterNextRender(() => {
      this.caja().nativeElement.focus({ preventScroll: true });
      this.caja().nativeElement.form?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  protected crear(): void {
    const p = this.procesosService.proceso(this.proceso());
    if (!this.lista() || !p) return;
    try {
      const tipo = this.responde();
      const r = this.reglasService.crear(p.codigo, {
        nombre: this.nombre(),
        descripcion: '',
        categoria: '',
        sistemas: this.sistemas(),
        dueno: p.dueno,
        sustento: p.sustento,
        ambito: AMBITO_NACIONAL,
        desde: '',
        hasta: '',
        tipo: this.tipo(),
        salida: { nombre: this.nombre().trim(), tipo, ...(tipo === 'lista' ? { opciones: [] } : {}) },
      });
      this.creada.emit(r.codigo);
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}
