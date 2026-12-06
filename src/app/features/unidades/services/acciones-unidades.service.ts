import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { BorradorUnidad } from '../models/borrador-unidad.model';
import { motivosEstadoUnidad } from '../utils/motivos-estado.util';
import { ubicacionTexto } from '../utils/ubigeo.util';
import { TiposUnidadService } from './tipos-unidad.service';
import { UnidadesService } from './unidades.service';

@Injectable({ providedIn: 'root' })
export class AccionesUnidadesService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly permisosService = inject(PermisosService);

  readonly acciones: Record<string, DefAccion> = {
    'guardar-unidad': {
      tipoRef: 'borrador',
      permiso: 'unidades',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorUnidad>(id, 'unidad');
        if (!b) return null;
        const previa = b.id ? this.unidadesService.unidadPorId(b.id) : undefined;
        return {
          titulo: previa ? `Guardar los cambios de ${previa.nombre}` : `Crear la unidad ${b.nombre}`,
          descripcion: previa
            ? 'Revisa los datos antes de guardar.'
            : 'Desde que la crees, podrás registrar personas en ella, nombrar a su responsable de accesos y usarla como ámbito de los accesos.',
          objeto: {
            titulo: b.nombre,
            subtitulo: this.tiposUnidadService.nombreTipo(b.tipo),
            datos: [
              ['Tipo', this.tiposUnidadService.nombreTipo(b.tipo)],
              ['Abreviatura', b.abreviatura || '—'],
              ['Depende de', b.padre || 'De ninguna (independiente)'],
              ['Código', b.codigo.toUpperCase()],
              ['Ubicación', ubicacionTexto(b) || '—'],
            ],
          },
          consecuencias: previa
            ? ['Las personas y accesos de la unidad no cambian.', 'El cambio queda en la bitácora con el antes y el después.']
            : [
                'Aparecerá en las listas de unidades, ámbitos y grupos de todo el sistema.',
                'Aún no tendrá personas ni organizador: el siguiente paso es nombrarlo.',
                'Queda en la bitácora.',
              ],
          motivo: false,
          confirmar: previa ? 'Guardar cambios' : 'Crear unidad',
          tono: 'primario',
          icono: 'edificio',
          migas: [MIGA_ADMIN, { t: 'Unidades', url: '/admin/unidades' }, { t: previa ? previa.nombre : 'Nueva' }],
          volver: '/admin/unidades',
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'unidades'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorUnidad>(id, 'unidad')!;
        if (this.unidadesService.unidades().some((u) => u.id !== b.id && u.nombre.toLowerCase() === b.nombre.trim().toLowerCase()))
          throw new Error('Ya existe una unidad con ese nombre.');
        const u = this.unidadesService.guardarUnidad(b, actor);
        this.borradoresService.borrar(id);
        return {
          mensaje: b.id ? 'Unidad actualizada.' : `Se creó ${u.nombre}. Ahora puedes nombrar a su responsable de accesos.`,
          ir: '/admin/unidades',
        };
      },
    },
    'alternar-unidad': {
      tipoRef: 'unidad',
      permiso: 'unidades',
      vista: (id) => {
        const u = this.unidadesService.unidadPorId(id);
        if (!u) return null;
        const des = u.estado === 'activa';
        const uso = this.unidadesService.usoDe(u.nombre);
        return {
          titulo: `${des ? 'Desactivar' : 'Volver a activar'} ${u.nombre}`,
          descripcion: des
            ? 'La unidad deja de aparecer para registrar personas, dar accesos o nombrar responsables de accesos.'
            : 'La unidad vuelve a aparecer en las listas.',
          objeto: {
            titulo: u.nombre,
            subtitulo: this.tiposUnidadService.nombreTipo(u.tipo),
            datos: [
              ['Personas', String(uso.personas)],
              ['Accesos con este ámbito', String(uso.accesos)],
              ['Organizadores', String(uso.organizadores.length)],
              ['Unidades que le pertenecen', String(uso.hijas)],
            ],
          },
          consecuencias: des
            ? [
                'Las personas no pierden su cuenta ni sus accesos: muévelas o dales de baja aparte si corresponde.',
                'No se borra nada; se puede volver a activar.',
                'Queda en la bitácora con el motivo.',
              ]
            : ['Se podrá usar de nuevo en todo el sistema.'],
          motivo: true,
          sugerencias: motivosEstadoUnidad(!des, u.nombre),
          confirmar: des ? 'Desactivar unidad' : 'Activar unidad',
          tono: des ? 'aviso' : 'primario',
          icono: 'edificio',
          migas: [MIGA_ADMIN, { t: 'Unidades', url: '/admin/unidades' }, { t: u.nombre }],
          volver: '/admin/unidades',
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'unidades'),
      ejecutar: async (id, m, actor) => (
        this.unidadesService.alternarUnidad(id, m, actor),
        { mensaje: 'Estado de la unidad actualizado.', ir: '/admin/unidades' }
      ),
    },
  };
}
