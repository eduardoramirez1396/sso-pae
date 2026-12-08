import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';
import { Selector } from '@shared/ui/selector/selector';
import { DatosNorma } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { numerada } from '../../utils/cita.util';

type Identidad = Pick<DatosNorma, 'tipo' | 'numero' | 'nombre'>;

let secuencia = 0;

// Lo que identifica a una norma: qué es, su número y cómo se llama.
@Component({
  selector: 'app-campos-norma',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    <div class="grid gap-3 @sm:grid-cols-2">
      <div>
        <label class="etiqueta requerido" [for]="uid + '-tipo'">Tipo</label>
        <app-selector
          [idCampo]="uid + '-tipo'"
          [requerido]="true"
          [opciones]="tipos()"
          crear="tipo"
          placeholder="Ley, decreto, manual"
          [valor]="valor().tipo"
          (valorChange)="poner({ tipo: $event })" />
      </div>
      <div>
        <label class="etiqueta" [class.requerido]="conNumero()" [for]="uid + '-numero'">Número</label>
        <input
          #numero
          class="campo"
          maxlength="30"
          autocomplete="off"
          placeholder="034-2008-AG"
          [id]="uid + '-numero'"
          [value]="valor().numero"
          (input)="poner({ numero: numero.value })" />
      </div>
      <div class="@sm:col-span-2">
        <label class="etiqueta requerido" [for]="uid + '-nombre'">Nombre</label>
        <input
          #nombre
          class="campo"
          maxlength="120"
          autocomplete="off"
          placeholder="De qué trata"
          [id]="uid + '-nombre'"
          [value]="valor().nombre"
          (input)="poner({ nombre: nombre.value })" />
      </div>
    </div>
  `,
})
export class CamposNorma {
  private readonly normasService = inject(NormasService);

  readonly valor = model.required<Identidad>();

  protected readonly uid = `nor-${++secuencia}`;
  protected readonly tipos = computed(() => this.normasService.tipos().map((t) => ({ valor: t, etiqueta: t })));
  protected readonly conNumero = computed(() => numerada(this.valor().tipo));

  protected poner(c: Partial<Identidad>): void {
    this.valor.update((v) => ({ ...v, ...c }));
  }
}
