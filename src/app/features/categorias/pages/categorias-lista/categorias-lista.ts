import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { PestanasCatalogo } from '@features/catalogos/components/pestanas-catalogo/pestanas-catalogo';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { Categoria } from '../../models/categoria.model';
import { CategoriasService } from '../../services/categorias.service';
import { UsoCategoriasService } from '../../services/uso-categorias.service';

@Component({
  selector: 'app-categorias-lista',
  imports: [Encabezado, Icono, PestanasCatalogo, RouterLink, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/categorias/nueva"><app-icono n="mas" [tam]="16" /> Nueva categoría</a>
      }
    </app-encabezado>
    <app-pestanas-catalogo actual="/categorias" />
    <app-tabla
      class="mt-3 block"
      [filas]="categoriasService.lista()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar una categoría"
      exportar="Categorías"
      vacio="No hay categorías con ese nombre."
      (abrir)="abrir($event)" />
  `,
})
export class CategoriasLista {
  protected readonly categoriasService = inject(CategoriasService);
  private readonly usoCategoriasService = inject(UsoCategoriasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly idFila = (c: Categoria) => c.id;
  protected readonly columnas: Columna<Categoria>[] = [
    { id: 'nombre', titulo: 'Categoría', valor: (c) => c.nombre },
    {
      id: 'procesos',
      titulo: 'Procesos',
      larga: true,
      movil: true,
      valor: (c) =>
        this.usoCategoriasService
          .procesos(c.nombre)
          .map((p) => p.nombre)
          .join(', ') || 'Ninguno',
      orden: (c) => this.usoCategoriasService.procesos(c.nombre).length,
    },
    {
      id: 'reglas',
      titulo: 'Reglas',
      larga: true,
      valor: (c) =>
        this.usoCategoriasService
          .reglas(c.nombre)
          .map((r) => r.codigo)
          .join(', ') || 'Ninguna',
      orden: (c) => this.usoCategoriasService.reglas(c.nombre).length,
    },
  ];

  constructor() {
    inject(InterfazService).fijar('Catálogos', []);
  }

  protected abrir(c: Categoria): void {
    void this.router.navigate(['/categorias', c.id]);
  }
}
