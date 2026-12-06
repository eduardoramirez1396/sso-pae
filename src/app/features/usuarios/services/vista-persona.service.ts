import { inject, Injectable } from '@angular/core';
import { Miga } from '@core/navegacion/miga.model';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { Permiso } from '@features/permisos/models/permiso.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { MIGA_USUARIOS } from '../data/migas.data';
import { estadoTexto } from '../utils/estado-cuenta.util';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { TiposUsuarioService } from './tipos-usuario.service';

@Injectable({ providedIn: 'root' })
export class VistaPersonaService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly refsService = inject(RefsService);
  private readonly permisosService = inject(PermisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  persona(sub: string) {
    const i = this.consultaUsuariosService.identidad(sub);
    if (!i) return null;
    return {
      i,
      objeto: {
        titulo: i.nombre,
        subtitulo: [i.cargo, i.unidad].filter(Boolean).join(' · '),
        datos: [
          ['Usuario', i.usuario],
          ['Tipo de usuario', this.tiposUsuarioService.nombre(i.tipo)],
          ['Estado', estadoTexto(i)],
          ['Sesiones abiertas', String(this.sesionesService.sesionesDe(sub).filter((s) => s.estado === 'activa').length)],
        ] as [string, string][],
      },
      migas: [MIGA_ADMIN, MIGA_USUARIOS, { t: i.nombre, url: `/admin/identidades/${this.refsService.de('identidad', sub)}` }] as Miga[],
      volver: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
    };
  }

  sobreIdentidad(permiso: Permiso, id: string, actorSub: string): boolean {
    const i = this.consultaUsuariosService.identidad(id);
    return !!i && this.permisosService.puede(actorSub, permiso, i);
  }
}
