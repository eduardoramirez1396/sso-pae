import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DEPARTAMENTOS } from '../../data/ubigeo.data';
import { distritosDe, provinciasDe } from '../../utils/ubigeo.util';

const opciones = (l: string[]): OpcionSelector[] => l.map((x) => ({ valor: x, etiqueta: x }));

@Component({
  selector: 'app-ubicacion',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block @container' },
  template: `
    <div class="grid gap-3 @sm:grid-cols-2 @2xl:grid-cols-3">
      <div>
        <label class="etiqueta" [for]="idBase() + '-dep'">Departamento</label>
        <app-selector
          [idCampo]="idBase() + '-dep'"
          placeholder="Elige"
          [opciones]="departamentos"
          [valor]="departamento()"
          (valorChange)="elegirDepartamento($event)" />
      </div>
      <div>
        <label class="etiqueta" [for]="idBase() + '-prov'">Provincia</label>
        <app-selector
          [idCampo]="idBase() + '-prov'"
          [placeholder]="departamento() ? 'Elige (opcional)' : 'Después del departamento'"
          [opciones]="provincias()"
          [valor]="provincia()"
          (valorChange)="elegirProvincia($event)"
          [deshabilitado]="!departamento()" />
      </div>
      <div class="@sm:col-span-2 @2xl:col-span-1">
        <label class="etiqueta" [for]="idBase() + '-dist'">Distrito</label>
        <app-selector
          [idCampo]="idBase() + '-dist'"
          [placeholder]="!provincia() ? 'Después de la provincia' : distritos().length ? 'Elige (opcional)' : 'Escríbelo (opcional)'"
          [opciones]="distritos()"
          [valor]="distrito()"
          (valorChange)="distrito.set($event)"
          [deshabilitado]="!provincia()"
          crear="distrito"
          verboCrear="Usar" />
      </div>
    </div>
    <p class="mt-1.5 text-[12px] text-tenue">Llega hasta donde haga falta: puede quedar solo en el departamento.</p>
  `,
})
export class Ubicacion {
  readonly idBase = input('ub');
  readonly departamento = model('');
  readonly provincia = model('');
  readonly distrito = model('');

  protected readonly departamentos = opciones(DEPARTAMENTOS);
  protected readonly provincias = computed(() => opciones(provinciasDe(this.departamento())));
  protected readonly distritos = computed(() => opciones(distritosDe(this.departamento(), this.provincia())));

  protected elegirDepartamento(d: string): void {
    if (d === this.departamento()) return;
    this.departamento.set(d);
    const l = provinciasDe(d);
    this.provincia.set(l.length === 1 ? l[0] : '');
    this.distrito.set('');
  }

  protected elegirProvincia(p: string): void {
    if (p === this.provincia()) return;
    this.provincia.set(p);
    this.distrito.set('');
  }
}
