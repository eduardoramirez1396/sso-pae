import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { TiposUsuario } from '../../components/tipos-usuario/tipos-usuario';
import { MIGA_POLITICAS } from '../../data/migas.data';

/** Reglas de ingreso de cada tipo de usuario. Los tipos se crean, renombran y desactivan en Catálogos generales. */
@Component({
  selector: 'app-politicas-lista',
  imports: [Encabezado, TiposUsuario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Políticas de ingreso" />
    <div class="mt-4"><app-tipos-usuario /></div>
  `,
})
export class PoliticasLista implements OnInit {
  private readonly interfazService = inject(InterfazService);

  ngOnInit(): void {
    this.interfazService.fijar(MIGA_POLITICAS.t, [MIGA_ADMIN, { t: MIGA_POLITICAS.t }]);
  }
}
