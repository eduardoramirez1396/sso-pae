import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { sinTildes } from '@shared/utils/texto.util';
import { CatalogoId, ResumenCatalogo } from '../../../models/resumen-catalogo.model';

@Component({
  selector: 'app-lista-catalogos',
  imports: [Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-catalogos.html',
  host: { class: 'contents' },
})
export class ListaCatalogos {
  readonly catalogos = input.required<ResumenCatalogo[]>();
  readonly actual = input.required<CatalogoId>();
  readonly elegido = output<CatalogoId>();

  protected readonly busca = signal('');
  protected readonly lista = computed(() => {
    const q = sinTildes(this.busca().trim());
    return this.catalogos()
      .map((k) => ({
        ...k,
        halla: q && !sinTildes(k.nombre).includes(q) ? (k.valores.find((v) => sinTildes(v).includes(q)) ?? '') : '',
      }))
      .filter((k) => !q || k.halla || sinTildes(k.nombre).includes(q));
  });
  protected readonly opciones = computed<OpcionSelector[]>(() =>
    this.catalogos().map((k) => ({ valor: k.id, etiqueta: k.nombre, detalle: `${k.valores.length} opciones` })),
  );

  protected elegirOpcion(valor: string): void {
    const k = this.catalogos().find((c) => c.id === valor);
    if (k) this.elegido.emit(k.id);
  }
}
