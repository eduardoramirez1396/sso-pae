import { inject, Injectable } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { AccionesAccesosService } from '@features/accesos/services/acciones-accesos.service';
import { AccionesReglasService } from '@features/accesos/services/acciones-reglas.service';
import { AccionesAplicativosService } from '@features/aplicativos/services/acciones-aplicativos.service';
import { AccionesConexionesService } from '@features/aplicativos/services/acciones-conexiones.service';
import { AccionesPoliticasService } from '@features/politicas/services/acciones-politicas.service';
import { AccionesResponsablesService } from '@features/responsables/services/acciones-responsables.service';
import { AccionesRevisionesService } from '@features/revisiones/services/acciones-revisiones.service';
import { AccionesSesionesService } from '@features/sesiones/services/acciones-sesiones.service';
import { AccionesSolicitudesService } from '@features/solicitudes/services/acciones-solicitudes.service';
import { AccionesUnidadesService } from '@features/unidades/services/acciones-unidades.service';
import { AccionesAltaService } from '@features/usuarios/services/acciones-alta.service';
import { AccionesCredencialesService } from '@features/usuarios/services/acciones-credenciales.service';
import { AccionesCuentaService } from '@features/usuarios/services/acciones-cuenta.service';
import { AccionesEditarUsuarioService } from '@features/usuarios/services/acciones-editar-usuario.service';
import { DefAccion } from '../models/accion.model';

@Injectable({ providedIn: 'root' })
export class AccionesService {
  private readonly refsService = inject(RefsService);

  private readonly acciones: Record<string, DefAccion> = {
    ...inject(AccionesCuentaService).acciones,
    ...inject(AccionesCredencialesService).acciones,
    ...inject(AccionesEditarUsuarioService).acciones,
    ...inject(AccionesAltaService).acciones,
    ...inject(AccionesSolicitudesService).acciones,
    ...inject(AccionesAccesosService).acciones,
    ...inject(AccionesReglasService).acciones,
    ...inject(AccionesResponsablesService).acciones,
    ...inject(AccionesUnidadesService).acciones,
    ...inject(AccionesRevisionesService).acciones,
    ...inject(AccionesPoliticasService).acciones,
    ...inject(AccionesAplicativosService).acciones,
    ...inject(AccionesConexionesService).acciones,
    ...inject(AccionesSesionesService).acciones,
  };

  def(accion: string): DefAccion | undefined {
    return this.acciones[accion];
  }

  url(accion: string, id: string, zona: 'admin' | 'cuenta' = 'admin'): string {
    const d = this.def(accion);
    return `/${zona}/confirmar/${accion}/${this.refsService.de(d?.tipoRef ?? 'borrador', id)}`;
  }
}
