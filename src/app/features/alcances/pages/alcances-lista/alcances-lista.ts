import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { PestanasCatalogo } from '@features/catalogos/components/pestanas-catalogo/pestanas-catalogo';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { AlcanceEnTexto } from '../../models/alcance.model';
import { AlcancesService } from '../../services/alcances.service';
import { UsoAlcancesService } from '../../services/uso-alcances.service';

@Component({
  selector: 'app-alcances-lista',
  imports: [Encabezado, Icono, PestanasCatalogo, RouterLink, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/alcances/nuevo"><app-icono n="mas" [tam]="16" /> Agregar</a>
      }
    </app-encabezado>
    <app-pestanas-catalogo actual="/alcances" />
    <app-tabla
      class="mt-3 block"
      [filas]="alcancesService.lista()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar"
      exportar="A qué le pasa"
      vacio="No hay ninguno con ese nombre."
      (abrir)="abrir($event)" />
  `,
})
export class AlcancesLista {
  protected readonly alcancesService = inject(AlcancesService);
  private readonly usoAlcancesService = inject(UsoAlcancesService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly idFila = (a: AlcanceEnTexto) => a.id;
  protected readonly columnas: Columna<AlcanceEnTexto>[] = [
    { id: 'nombre', titulo: 'A qué le pasa', valor: (a) => a.nombre },
    { id: 'ejemplo', titulo: 'Qué le puede pasar', larga: true, valor: (a) => a.ejemplo || '—' },
    {
      id: 'situaciones',
      titulo: 'Situaciones',
      larga: true,
      movil: true,
      valor: (a) =>
        this.usoAlcancesService
          .situaciones(a.id)
          .map((s) => s.nombre)
          .join(', ') || 'Ninguna',
      orden: (a) => this.usoAlcancesService.situaciones(a.id).length,
    },
  ];

  constructor() {
    inject(InterfazService).fijar('Catálogos', []);
  }

  protected abrir(a: AlcanceEnTexto): void {
    void this.router.navigate(['/alcances', a.id]);
  }
}
