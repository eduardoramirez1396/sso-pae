import { inject, Injectable } from '@angular/core';
import { Permiso } from '@features/permisos/models/permiso.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { RevisionesService } from '@features/revisiones/services/revisiones.service';
import { SolicitudesService } from './solicitudes.service';

@Injectable({ providedIn: 'root' })
export class PendientesService {
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly permisosService = inject(PermisosService);
  private readonly revisionesService = inject(RevisionesService);

  porDecidir(yo: string, permisos: Set<Permiso>): number {
    if (!permisos.has('solicitudes')) return 0;
    const accesos = this.solicitudesService
      .solicitudesVisibles(yo)
      .filter((s) => s.estado === 'pendiente' && this.solicitudesService.puedeDecidir(yo, s)).length;
    const altas = permisos.has('identidades.aprobar')
      ? this.permisosService.visiblesPara(yo).filter((i) => i.estado === 'pendiente').length
      : 0;
    return accesos + altas;
  }

  porRevisar(yo: string): number {
    return this.revisionesService.porRevisarDe(yo).reduce((n, x) => n + x.items.length, 0);
  }
}
