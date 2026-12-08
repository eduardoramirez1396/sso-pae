import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FORMATOS } from '@core/archivos/formatos.data';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { PestanasCatalogo } from '@features/catalogos/components/pestanas-catalogo/pestanas-catalogo';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { estadoNorma, ESTADOS_NORMA } from '../../data/estados-norma.data';
import { Norma } from '../../models/norma.model';
import { NormasService } from '../../services/normas.service';
import { UsoNormasService } from '../../services/uso-normas.service';
import { vigente } from '../../utils/archivo-norma.util';
import { corta } from '../../utils/cita.util';

const textoArchivo = (n: Norma): string => {
  const a = vigente(n);
  return a ? `${FORMATOS[a.formato].t}, versión ${a.version}` : '—';
};

@Component({
  selector: 'app-normas-lista',
  imports: [Encabezado, Icono, PestanasCatalogo, RouterLink, Selector, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/normas/nueva"><app-icono n="mas" [tam]="16" /> Nueva norma</a>
      }
    </app-encabezado>
    <app-pestanas-catalogo actual="/normas" />
    <app-tabla
      class="mt-3 block"
      [filas]="filas()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar por número, nombre o palabra"
      exportar="Normas"
      vacio="No hay normas con ese filtro."
      (abrir)="abrir($event)">
      <ng-container ngProjectAs="[filtros]">
        <app-selector
          class="w-48 max-sm:w-full"
          [compacto]="true"
          [opciones]="estados"
          placeholder="Todos los estados"
          etiqueta="Filtrar por estado"
          [(valor)]="estado" />
      </ng-container>
    </app-tabla>
  `,
})
export class NormasLista {
  private readonly normasService = inject(NormasService);
  private readonly usoNormasService = inject(UsoNormasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly estado = signal('');
  protected readonly estados: OpcionSelector[] = ESTADOS_NORMA.map((e) => ({ valor: e.id, etiqueta: e.t }));
  protected readonly filas = computed(() =>
    this.normasService
      .lista()
      .filter((n) => !this.estado() || n.estado === this.estado())
      .sort((a, b) => corta(a).localeCompare(corta(b), 'es', { numeric: true })),
  );
  protected readonly idFila = (n: Norma) => n.id;
  protected readonly columnas: Columna<Norma>[] = [
    { id: 'norma', titulo: 'Norma', larga: true, valor: corta, sub: (n) => (n.numero ? n.nombre : n.tipo) },
    { id: 'estado', titulo: 'Estado', movil: true, valor: (n) => estadoNorma(n.estado).t, tono: (n) => estadoNorma(n.estado).tono },
    { id: 'archivo', titulo: 'Archivo', valor: (n) => textoArchivo(n) },
    { id: 'palabras', titulo: 'Se sugiere si dice', larga: true, valor: (n) => n.palabras.join(', ') || '—' },
    {
      id: 'reglas',
      titulo: 'Reglas que la usan',
      larga: true,
      valor: (n) =>
        this.usoNormasService
          .reglas(n.id)
          .map((r) => r.codigo)
          .join(', ') || 'Ninguna',
      orden: (n) => this.usoNormasService.reglas(n.id).length,
    },
  ];

  constructor() {
    inject(InterfazService).fijar('Catálogos', []);
  }

  protected abrir(n: Norma): void {
    void this.router.navigate(['/normas', n.id]);
  }
}
