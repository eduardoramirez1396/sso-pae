import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { TipoUnidadVentana } from '../../components/tipo-unidad-ventana/tipo-unidad-ventana';
import { MIGA_UNIDADES } from '../../data/migas.data';
import { TipoUnidad, TipoUnidadDef } from '../../models/tipo-unidad.model';
import { TiposUnidadService } from '../../services/tipos-unidad.service';
import { UnidadesService } from '../../services/unidades.service';

@Component({
  selector: 'app-tipos-unidad',
  imports: [Encabezado, Icono, RouterLink, TipoUnidadVentana],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-unidad.html',
})
export class TiposUnidadPagina implements OnInit {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);

  protected readonly tipos = this.tiposUnidadService.tiposUnidad;
  protected readonly ventana = signal<{ id?: TipoUnidad } | null>(null);
  protected readonly confirmando = signal<TipoUnidad | null>(null);

  ngOnInit(): void {
    this.interfazService.fijar('Tipos de unidad', [MIGA_ADMIN, MIGA_UNIDADES, { t: 'Tipos de unidad' }]);
  }

  protected dependencia(t: TipoUnidadDef): string {
    return t.padre.length ? t.padre.map((t) => this.tiposUnidadService.nombreTipo(t)).join(' o ') : 'De ninguna (independiente)';
  }

  protected ejemploCodigo(t: TipoUnidadDef): string {
    return (
      ({ sede: 'SC', oficina: 'SC-LOG', cgc: 'CGC-01-1', empresa: 'PRV-4512' } as Partial<Record<TipoUnidad, string>>)[t.id] ??
      `${t.codigo}-01`
    );
  }

  protected cuantas(t: TipoUnidad): number {
    return this.unidadesService.unidades().filter((u) => u.tipo === t).length;
  }

  protected motivoNoEliminar(t: TipoUnidadDef): string {
    if (this.cuantas(t.id)) return 'Hay unidades de este tipo';
    if (this.tiposUnidadService.tiposUnidad().some((x) => x.padre.includes(t.id))) return 'Otro tipo depende de este';
    return '';
  }

  protected eliminar(t: TipoUnidadDef): void {
    this.confirmando.set(null);
    if (this.tiposUnidadService.eliminarTipoUnidad(t.id, this.vigilanteService.actor()!))
      this.interfazService.avisar(`Tipo ${t.nombre} eliminado.`, 'ok');
  }
}
