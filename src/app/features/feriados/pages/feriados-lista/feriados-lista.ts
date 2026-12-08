import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { PestanasCatalogo } from '@features/catalogos/components/pestanas-catalogo/pestanas-catalogo';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { REGIONES } from '../../data/regiones.data';
import { FeriadoEnAnio } from '../../models/feriado.model';
import { FeriadosService } from '../../services/feriados.service';
import { esDe } from '../../utils/calendario.util';
import { anioDe, enAnio, textoEnAnio, textoRegiones } from '../../utils/feriado.util';

const opciones = (l: (string | number)[]): OpcionSelector[] => l.map((x) => ({ valor: String(x), etiqueta: String(x) }));

@Component({
  selector: 'app-feriados-lista',
  imports: [Encabezado, Icono, PestanasCatalogo, RouterLink, Selector, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Catálogos">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/feriados/nuevo" [queryParams]="{ anio: elegido() }"
          ><app-icono n="mas" [tam]="16" /> Agregar feriado</a
        >
      }
    </app-encabezado>
    <app-pestanas-catalogo actual="/feriados" />
    @if (incompleto()) {
      <p class="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13.5px] text-amber-900">
        <app-icono n="alerta" [tam]="17" /> Faltan los de {{ elegido() }} que cambian cada año: Semana Santa y los días no laborables.
      </p>
    }
    <app-tabla
      class="mt-3 block"
      [filas]="filas()"
      [columnas]="columnas"
      [idFila]="idFila"
      [porPagina]="25"
      buscador="Buscar"
      [exportar]="'Feriados ' + elegido()"
      vacio="No hay feriados con ese filtro."
      (abrir)="abrir($event)">
      <ng-container ngProjectAs="[filtros]">
        <app-selector class="w-28" [compacto]="true" [requerido]="true" [opciones]="anios()" etiqueta="Año" [(valor)]="elegido" />
        <app-selector
          class="w-48 max-sm:flex-1"
          [compacto]="true"
          [opciones]="REGIONES"
          placeholder="Todas las regiones"
          etiqueta="Filtrar por región"
          [(valor)]="region" />
      </ng-container>
    </app-tabla>
  `,
})
export class FeriadosLista {
  private readonly feriadosService = inject(FeriadosService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  readonly anio = input<string>();

  protected readonly REGIONES = opciones(REGIONES);
  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  private readonly actual = computed(() => anioDe(this.reglasService.hoy()));
  protected readonly elegido = linkedSignal(() => this.anio() ?? String(this.actual()));
  protected readonly region = signal('');
  // Desde el primero que se cargó hasta el año que viene.
  protected readonly anios = computed(() => {
    const l = [this.actual(), this.actual() + 1, Number(this.elegido()), ...this.feriadosService.lista().map((f) => anioDe(f.desde))];
    const primero = Math.min(...l);
    return opciones(Array.from({ length: Math.max(...l) - primero + 1 }, (_, k) => primero + k));
  });
  protected readonly incompleto = computed(() => !this.feriadosService.indice().completos.has(Number(this.elegido())));
  // Con una región se ven los suyos y los de todo el país.
  protected readonly filas = computed(() =>
    this.feriadosService
      .lista()
      .filter((f) => !this.region() || esDe(f, [this.region()]))
      .flatMap((f) => enAnio(f, Number(this.elegido())) ?? [])
      .sort((a, b) => a.desde.localeCompare(b.desde)),
  );
  protected readonly idFila = (x: FeriadoEnAnio) => x.feriado.id;
  protected readonly columnas: Columna<FeriadoEnAnio>[] = [
    { id: 'nombre', titulo: 'Feriado', larga: true, valor: (x) => x.feriado.nombre },
    { id: 'fecha', titulo: 'Fecha', movil: true, valor: textoEnAnio, orden: (x) => x.desde },
    { id: 'donde', titulo: 'Dónde', larga: true, movil: true, valor: (x) => textoRegiones(x.feriado.regiones) },
    { id: 'repite', titulo: 'Se repite', valor: (x) => (x.feriado.cadaAnio ? 'Todos los años' : 'No') },
  ];

  constructor() {
    inject(InterfazService).fijar('Catálogos', []);
  }

  protected abrir(x: FeriadoEnAnio): void {
    void this.router.navigate(['/feriados', x.feriado.id]);
  }
}
