import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Suelta } from '@shared/ui/suelta/suelta';
import { CorridaCaso } from '../../components/corrida-caso/corrida-caso';
import { CorridaHoja } from '../../components/corrida-hoja/corrida-hoja';
import { CorridaHojaStore } from '../../services/corrida-hoja.store';

const VISTAS = [
  { id: 'caso', t: 'Un caso', icono: 'matraz' },
  { id: 'excel', t: 'Desde Excel', icono: 'rejilla' },
] as const;
type Vista = (typeof VISTAS)[number]['id'];

// Todo el proceso de corrido: con un caso, paso por paso, o con un Excel entero.
@Component({
  selector: 'app-corrida',
  imports: [CorridaCaso, CorridaHoja, Encabezado, Icono, RouterLink, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './corrida.html',
})
export class Corrida {
  private readonly procesosService = inject(ProcesosService);
  private readonly corridaHojaStore = inject(CorridaHojaStore);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();
  readonly ver = input<string>();
  readonly caso = input<string>();

  protected readonly VISTAS = VISTAS;
  protected readonly actual = computed(() => this.procesosService.proceso(this.proceso()));
  protected readonly vista = computed<Vista>(() => VISTAS.find((v) => v.id === this.ver())?.id ?? 'caso');

  constructor() {
    effect(() => {
      const p = this.actual();
      if (!p) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      this.interfazService.fijar(`Corrida de ${p.nombre}`, [
        { t: 'Procesos', url: '/procesos' },
        { t: p.nombre, url: `/procesos/${p.codigo}` },
        { t: 'Corrida' },
      ]);
    });
  }

  // Un Excel soltado en Un caso pasa a Desde Excel. Ahí ya lo recibe su pantalla.
  protected traer(l: File[]): void {
    if (this.vista() === 'excel') return;
    this.corridaHojaStore.proceso.set(this.proceso());
    this.corridaHojaStore.traer(l);
    this.ir({ ver: 'excel' });
  }

  // Va en la dirección: al volver de una regla se sigue donde estaba.
  protected ir(queryParams: Record<string, string>): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
