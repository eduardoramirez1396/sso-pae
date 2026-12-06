import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { MIGA_CATALOGOS } from '@features/catalogos/data/migas.data';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { BorradorPolitica } from '../models/borrador-politica.model';
import { Politica } from '../models/politica.model';
import { diferencias } from '../utils/politica.util';
import { PoliticasService } from './politicas.service';

@Injectable({ providedIn: 'root' })
export class AccionesPoliticasService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly politicasService = inject(PoliticasService);
  private readonly permisosService = inject(PermisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'publicar-politica': {
      tipoRef: 'borrador',
      permiso: 'politicas.publicar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorPolitica>(id, 'politica');
        if (!b) return null;
        const actual = this.politicasService.politica(b.politica.tipo);
        const nueva: Politica = { ...b.politica, version: actual.version + 1, publicada: 0, autor: '' };
        const dif = diferencias(actual, nueva);
        const imp = this.politicasService.impacto(b.politica.tipo, b.politica);
        return {
          titulo: `Publicar la versión ${actual.version + 1} de ${this.tiposUsuarioService.nombre(b.politica.tipo)}`,
          descripcion: `Rige desde que confirmes. La versión ${actual.version} se conserva en el historial.`,
          objeto: {
            titulo: this.tiposUsuarioService.nombre(b.politica.tipo),
            subtitulo: `${imp.personasActivas} personas activas · ${imp.sesionesAbiertas} sesiones abiertas`,
            datos: dif.map((d) => [d.campo, `${d.antes} → ${d.despues}`] as [string, string]).concat([['Sustento', b.politica.sustento]]),
          },
          consecuencias: [...imp.lineas, ...(b.cerrarSesiones ? ['Se cerrarán las sesiones abiertas de este tipo de usuario.'] : [])],
          motivo: false,
          confirmar: 'Publicar versión',
          tono: 'primario',
          icono: 'ajustes',
          migas: [
            MIGA_ADMIN,
            MIGA_CATALOGOS,
            { t: this.tiposUsuarioService.nombre(b.politica.tipo), url: `/admin/catalogos/usuario/${b.politica.tipo}` },
            { t: 'Publicar' },
          ],
          volver: `/admin/catalogos/usuario/${b.politica.tipo}`,
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'politicas.publicar'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorPolitica>(id, 'politica')!;
        const r = this.politicasService.publicarPolitica(b.politica, actor, b.cerrarSesiones);
        if (!r.ok) throw new Error(r.mensaje);
        this.borradoresService.borrar(id);
        return { mensaje: r.mensaje, ir: `/admin/catalogos/usuario/${b.politica.tipo}` };
      },
    },
  };
}
