import { ChangeDetectionStrategy, Component, computed, input, model, output, signal } from '@angular/core';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DefinicionDato } from '../../models/dato.model';
import { conMiles, partes, unir } from '../../utils/valor.util';

// Un solo campo que cambia según el tipo de dato: número, fecha, lista, sí o no, texto.
@Component({
  selector: 'app-campo-valor',
  imports: [CampoFecha, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  templateUrl: './campo-valor.html',
})
export class CampoValor {
  readonly def = input.required<DefinicionDato>();
  readonly etiqueta = input('');
  readonly idCampo = input('');
  readonly invalido = input(false);
  readonly vacio = input('');
  readonly valor = model('');
  // Solo en las listas: crear una respuesta nueva al escribirla.
  readonly creaOpcion = input(false);
  readonly opcionCreada = output<string>();

  protected readonly opciones = computed<OpcionSelector[]>(() => (this.def().opciones ?? []).map((o) => ({ valor: o, etiqueta: o })));

  protected readonly elegidas = computed(() => (this.def().varias ? partes(this.valor()) : []));
  protected readonly juntar = unir;

  // Fuera del campo se lee con separador de miles; al escribir, tal cual.
  protected readonly escribiendo = signal(false);
  protected readonly textoNumero = computed(() => (this.escribiendo() ? this.valor() : conMiles(this.valor())));

  protected numero(caja: HTMLInputElement): void {
    this.escribiendo.set(true);
    const v = caja.value.replace(/[^\d.-]/g, '').replace(/(?!^)-/g, '');
    const [entero, ...resto] = v.split('.');
    caja.value = resto.length ? `${entero}.${resto.join('')}` : entero;
    this.valor.set(caja.value);
  }
}
