import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Icono } from '@shared/ui/icono/icono';
import { TIPOS_REGLA } from '../../data/tipos-regla.data';
import { IdeaRegla } from '../../models/idea.model';
import { TipoRegla } from '../../models/regla.model';
import { ReglasService } from '../../services/reglas.service';
import { ideasNuevas, ideasPara } from '../../utils/ideas.util';
import { ultima } from '../../utils/version.util';

const MINIMO = 4;

// Para qué sirve la regla, con ideas para no empezar de cero.
@Component({
  selector: 'app-campo-proposito',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col' },
  template: `
    <textarea
      #caja
      rows="2"
      class="campo !h-auto max-h-36 flex-1 py-2"
      maxlength="160"
      placeholder="Qué decide o qué valor da"
      [id]="idCampo()"
      [value]="valor()"
      (input)="valor.set(caja.value)"></textarea>
    @if (ideas().length) {
      <ul class="mt-2 grid auto-rows-fr gap-1" aria-label="Ideas">
        @for (i of ideas(); track i.para) {
          <li>
            <button
              type="button"
              class="flex size-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px]"
              [class]="i.para === valor() ? 'bg-marca-50 text-marca-800' : 'bg-slate-50 hover:bg-marca-50'"
              [attr.aria-pressed]="i.para === valor()"
              (click)="usar(i)">
              <app-icono n="bombilla" [tam]="16" class="text-amber-600" />
              <span class="min-w-0 flex-1"
                ><span class="block">{{ i.nombre ?? i.para }}</span
                ><small class="text-tenue">{{ i.nombre ? i.para : i.forma }}</small></span
              >
              <app-icono [n]="i.para === valor() ? 'check' : 'mas'" [tam]="15" class="text-marca-700" />
            </button>
          </li>
        }
      </ul>
    }
  `,
})
export class CampoProposito {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);

  readonly idCampo = input.required<string>();
  readonly valor = model.required<string>();
  readonly nombre = input('');
  readonly proceso = input.required<string>();
  // Si la regla ya existe, solo se sugiere el texto de su forma de decidir.
  readonly tipo = input<TipoRegla>();
  readonly idea = output<IdeaRegla>();

  private readonly posibles = computed(() => {
    const p = this.procesosService.proceso(this.proceso());
    if (this.nombre().trim().length >= MINIMO) return ideasPara(this.nombre()).filter((i) => !this.tipo() || i.tipo === this.tipo());
    const ya = this.reglasService.deProceso(this.proceso()).map((r) => ultima(r).contenido.nombre);
    return this.tipo() ? [] : ideasNuevas(`${p?.nombre} ${p?.descripcion}`, ya);
  });
  // Las que se veían al elegir una, para poder cambiarla por otra.
  private readonly vistas = signal<IdeaRegla[]>([]);
  // Cuando la persona escribe lo suyo, las ideas ya no estorban.
  protected readonly ideas = computed(() => {
    const v = this.valor();
    const l = !v.trim() ? this.posibles() : ([this.posibles(), this.vistas()].find((x) => x.some((i) => i.para === v)) ?? []);
    return l.map((i) => ({ ...i, forma: TIPOS_REGLA.find((t) => t.id === i.tipo)!.t }));
  });

  protected usar(i: IdeaRegla): void {
    this.vistas.set(this.ideas());
    this.valor.set(i.para);
    this.idea.emit(i);
  }
}
