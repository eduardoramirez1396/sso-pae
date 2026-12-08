import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { Marca, Regla } from '../../models/regla.model';
import { AccionesReglaService } from '../../services/acciones-regla.service';
import { ReglasService } from '../../services/reglas.service';
import { estadoRegla, ultima } from '../../utils/version.util';

@Component({
  selector: 'app-por-aprobar',
  imports: [Encabezado, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Por aprobar" />
    <app-tabla
      class="mt-4 block"
      [filas]="filas()"
      [columnas]="columnas"
      [idFila]="idFila"
      buscador="Buscar una regla"
      [exportar]="null"
      vacio="No hay reglas por aprobar ni por publicar."
      [acciones]="menu"
      (accion)="accionesService.hacer($event.id, $event.fila.codigo)"
      (abrir)="abrir($event)" />
  `,
})
export class PorAprobar {
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly relojService = inject(RelojService);
  protected readonly accionesService = inject(AccionesReglaService);
  private readonly router = inject(Router);

  protected readonly filas = computed(() => [...this.reglasService.porAprobar(), ...this.reglasService.porPublicar()]);
  protected readonly menu = (r: Regla) => this.accionesService.menu(r);
  protected readonly idFila = (r: Regla) => r.codigo;
  protected readonly columnas: Columna<Regla>[] = [
    { id: 'nombre', titulo: 'Regla', valor: (r) => ultima(r).contenido.nombre, sub: (r) => `${r.codigo} · versión ${ultima(r).n}` },
    { id: 'proceso', titulo: 'Proceso', valor: (r) => this.procesosService.proceso(r.proceso)?.nombre ?? r.proceso },
    {
      id: 'quien',
      titulo: 'De',
      valor: (r) => this.marca(r).por,
      sub: (r) => hace(this.marca(r).t, this.relojService.ahora()),
      orden: (r) => this.marca(r).t,
    },
    {
      id: 'estado',
      titulo: 'Estado',
      movil: true,
      valor: (r) => (ultima(r).estado === 'aprobada' ? 'Por publicar' : 'Por aprobar'),
      sub: (r) => (this.accionesService.esperaOtra(r) ? 'La aprueba otra persona' : ''),
      tono: (r) => estadoRegla(r, this.reglasService.hoy()).tono,
    },
  ];

  constructor() {
    inject(InterfazService).fijar('Por aprobar', []);
  }

  private marca(r: Regla): Marca {
    const v = ultima(r);
    return v.aprobada ?? v.pedida ?? v.creada;
  }

  protected abrir(r: Regla): void {
    void this.router.navigate(['/reglas', r.codigo]);
  }
}
