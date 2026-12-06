import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Icono } from '@shared/ui/icono/icono';
import { DatosPersonaCampos } from '../../../components/datos-persona/datos-persona';
import { estadoTexto, estadoTono } from '../../../utils/estado-cuenta.util';
import { BusquedaDocumentoStore } from '../busqueda-documento.store';

@Component({
  selector: 'app-busqueda-documento',
  imports: [Avatar, DatosPersonaCampos, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './busqueda-documento.html',
  host: { class: 'contents' },
})
export class BusquedaDocumento {
  protected readonly busqueda = inject(BusquedaDocumentoStore);

  readonly cancelar = input.required<string>();

  protected readonly estadoTexto = estadoTexto;
  protected readonly estadoTono = estadoTono;
}
