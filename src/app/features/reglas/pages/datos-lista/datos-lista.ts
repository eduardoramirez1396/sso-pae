import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { PestanasCatalogo } from '@features/catalogos/components/pestanas-catalogo/pestanas-catalogo';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { nombreTipo, TIPOS_DATO } from '../../data/tipos-dato.data';
import { Dato } from '../../models/dato.model';
import { DatosService } from '../../services/datos.service';
import { ReglasService } from '../../services/reglas.service';

@Component({
  selector: 'app-datos-lista',
  imports: [Encabezado, Icono, PestanasCatalogo, RouterLink, Selector, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/datos/nuevo"><app-icono n="mas" [tam]="16" /> Nuevo dato</a>
      }
    </app-encabezado>
    <app-pestanas-catalogo actual="/datos" />
    <app-tabla
      class="mt-3 block"
      [filas]="filas()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar un dato"
      exportar="Datos"
      vacio="No hay datos con ese filtro."
      (abrir)="abrir($event)">
      <ng-container ngProjectAs="[filtros]">
        <app-selector
          class="w-48 max-sm:w-full"
          [compacto]="true"
          [opciones]="tipos"
          placeholder="Todos los tipos"
          etiqueta="Filtrar por tipo"
          [(valor)]="tipo" />
      </ng-container>
    </app-tabla>
  `,
})
export class DatosLista {
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly tipo = signal('');
  protected readonly tipos: OpcionSelector[] = TIPOS_DATO.map((t) => ({ valor: t.id, etiqueta: t.t }));
  protected readonly filas = computed(() =>
    this.datosService
      .lista()
      .filter((d) => !this.tipo() || d.tipo === this.tipo())
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  );
  protected readonly idFila = (d: Dato) => d.id;
  protected readonly columnas: Columna<Dato>[] = [
    { id: 'nombre', titulo: 'Dato', valor: (d) => d.nombre },
    { id: 'tipo', titulo: 'Tipo', movil: true, valor: (d) => nombreTipo(d.tipo) },
    { id: 'detalle', titulo: 'Opciones o medida', larga: true, valor: (d) => d.opciones?.join(', ') ?? d.unidad ?? '—' },
    {
      id: 'reglas',
      titulo: 'Reglas que lo usan',
      valor: (d) => this.codigos(d) || 'Ninguna',
      orden: (d) => this.reglasService.conDato(d.id).length,
    },
  ];

  constructor() {
    inject(InterfazService).fijar('Catálogos', []);
  }

  private codigos(d: Dato): string {
    return this.reglasService
      .conDato(d.id)
      .map((r) => r.codigo)
      .join(', ');
  }

  protected abrir(d: Dato): void {
    void this.router.navigate(['/datos', d.id]);
  }
}
