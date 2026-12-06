import { inject, Injectable } from '@angular/core';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { BorradorDecisiones, BorradorRevision } from '../models/borradores-revision.model';
import { RevisionesService } from './revisiones.service';

@Injectable({ providedIn: 'root' })
export class AccionesRevisionesService {
  private readonly borradoresService = inject(BorradoresService);
  private readonly sesionesService = inject(SesionesService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly relojService = inject(RelojService);
  private readonly permisosService = inject(PermisosService);
  private readonly refsService = inject(RefsService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);

  readonly acciones: Record<string, DefAccion> = {
    'iniciar-revision': {
      tipoRef: 'borrador',
      permiso: 'revisiones',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorRevision>(id, 'revision');
        if (!b) return null;
        const yo = this.sesionesService.personaActual()?.sub ?? '';
        const items = this.revisionesService.planRevision(b.unidades, b.apps, yo);
        const responsables = new Set(items.map((x) => x.revisor)).size;
        const appsTxt = b.apps.length ? b.apps.map((x) => this.consultaAplicativosService.nombreApp(x)).join(', ') : 'Todos';
        return {
          titulo: `Abrir la revisión ${b.nombre}`,
          descripcion: `${items.length} accesos a cargo de ${responsables} ${responsables === 1 ? 'responsable' : 'responsables'}. Plazo: ${b.dias} días.`,
          objeto: {
            titulo: b.nombre,
            subtitulo: 'Revisión periódica de accesos',
            datos: [
              ['Unidades', b.unidades.join(', ') || 'Todas'],
              ['Aplicativos', appsTxt],
              ['Accesos por revisar', String(items.length)],
              ['Responsables', String(responsables)],
              ['Plazo', fecha(this.relojService.ahora() + b.dias * 86_400_000)],
              ['Si nadie responde', b.siNoResponde === 'quitar' ? 'Se quita el acceso' : 'Se mantiene (queda como no revisado)'],
            ],
          },
          consecuencias: [
            'Cada responsable recibe un aviso con los accesos de su gente.',
            'Nadie revisa sus propios accesos: los del responsable de accesos los revisa un administrador, y los privilegiados, el oficial de seguridad.',
            'Lo que un responsable decide quitar se quita en el acto.',
            `Al cerrar, lo que nadie revisó ${b.siNoResponde === 'quitar' ? 'se quita' : 'se mantiene y queda anotado como no revisado'}.`,
            'Todo queda en la bitácora y el resultado se puede descargar como evidencia.',
          ],
          motivo: false,
          confirmar: 'Abrir revisión',
          tono: 'primario',
          icono: 'escudo-check',
          migas: [
            MIGA_ADMIN,
            { t: 'Por aprobar' },
            { t: 'Revisión periódica', url: '/admin/revisiones' },
            { t: 'Nueva', url: '/admin/revisiones/nueva' },
            { t: 'Confirmar' },
          ],
          volver: '/admin/revisiones/nueva',
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'revisiones'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorRevision>(id, 'revision')!;
        const r = this.revisionesService.iniciarRevision(b, actor);
        this.borradoresService.borrar(id);
        return {
          mensaje: `Revisión ${r.id} abierta: ${r.items.length} accesos por revisar. Se avisó a cada responsable.`,
          ir: `/admin/revisiones/${this.refsService.de('revision', r.id)}`,
        };
      },
    },
    'enviar-revision': {
      tipoRef: 'borrador',
      permiso: 'revisiones.revisar',
      vista: (id) => {
        const b = this.borradoresService.leer<BorradorDecisiones>(id, 'decisiones');
        const r = b ? this.revisionesService.revision(b.rv) : undefined;
        if (!b || !r) return null;
        const vals = Object.values(b.decisiones);
        const quitar = vals.filter((v) => v === 'quitar').length;
        const mantener = vals.length - quitar;
        const yo = this.sesionesService.personaActual()?.sub ?? '';
        const quedan =
          r.items.filter((it) => it.revisor === yo && this.revisionesService.estadoItem(it) === 'pendiente').length - vals.length;
        const nombres = Object.entries(b.decisiones)
          .filter(([, v]) => v === 'quitar')
          .map(([aid]) => r.items.find((it) => it.aid === aid))
          .map((it) =>
            it
              ? `${this.consultaUsuariosService.identidad(it.sub)?.nombre ?? it.sub} · ${this.perfilesService.perfil(it.perfil)?.nombre ?? it.perfil}`
              : '',
          )
          .filter(Boolean);
        return {
          titulo: `Enviar tus decisiones de ${r.id}`,
          descripcion: `${r.nombre}. Mantienes ${mantener} y quitas ${quitar}.`,
          objeto: {
            titulo: r.nombre,
            subtitulo: `${r.id} · plazo ${fecha(r.limite)}`,
            datos: [
              ['Se mantienen', String(mantener)],
              ['Se quitan', String(quitar)],
              ['Te quedarán por revisar', String(Math.max(0, quedan))],
              ...(nombres.length
                ? ([
                    ['A quién se le quita', nombres.slice(0, 6).join('; ') + (nombres.length > 6 ? ` y ${nombres.length - 6} más` : '')],
                  ] as [string, string][])
                : []),
            ],
          },
          consecuencias: [
            ...(quitar
              ? [
                  `Se quita el acceso a ${quitar} ${quitar === 1 ? 'persona' : 'personas'} en cuanto confirmes. Su siguiente acción en el aplicativo se niega.`,
                ]
              : []),
            ...(mantener ? ['Lo que mantienes queda anotado como revisado por ti, con fecha.'] : []),
            ...(quedan > 0 ? [`Te quedan ${quedan} por revisar: puedes seguir después.`] : []),
            'Queda en la bitácora.',
          ],
          motivo: false,
          confirmar: 'Enviar decisiones',
          tono: quitar ? 'peligro' : 'primario',
          icono: 'escudo-check',
          migas: [
            MIGA_ADMIN,
            { t: 'Por aprobar' },
            { t: 'Revisión periódica', url: '/admin/revisiones' },
            { t: r.id, url: `/admin/revisiones/${this.refsService.de('revision', r.id)}` },
            { t: 'Confirmar' },
          ],
          volver: `/admin/revisiones/${this.refsService.de('revision', r.id)}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradoresService.leer<BorradorDecisiones>(id, 'decisiones');
        const r = b ? this.revisionesService.revision(b.rv) : undefined;
        if (!b || !r || r.estado !== 'abierta' || !this.permisosService.puede(a, 'revisiones.revisar')) return false;
        const aids = Object.keys(b.decisiones);
        return aids.length > 0 && aids.every((aid) => r.items.some((it) => it.aid === aid && it.revisor === a && it.sub !== a));
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradoresService.leer<BorradorDecisiones>(id, 'decisiones')!;
        const r = this.revisionesService.decidirRevision(b.rv, b.decisiones, actor);
        this.borradoresService.borrar(id);
        return {
          mensaje: `Listo: mantienes ${r.mantener} y quitas ${r.quitar}.`,
          ir: `/admin/revisiones/${this.refsService.de('revision', b.rv)}`,
        };
      },
    },
    'cerrar-revision': {
      tipoRef: 'revision',
      permiso: 'revisiones',
      vista: (id) => {
        const r = this.revisionesService.revision(id);
        if (!r || r.estado !== 'abierta') return null;
        const est = r.items.map((it) => this.revisionesService.estadoItem(it));
        const pend = est.filter((e) => e === 'pendiente').length;
        const quitar = r.siNoResponde === 'quitar';
        return {
          titulo: `Cerrar la revisión ${r.id}`,
          descripcion: `${r.nombre}. ${pend ? `Faltan ${pend} por revisar.` : 'Todo está revisado.'}`,
          objeto: {
            titulo: r.nombre,
            subtitulo: `Abierta por ${r.creadaPor} el ${fecha(r.creada)} · plazo ${fecha(r.limite)}`,
            datos: [
              ['Se mantienen', String(est.filter((e) => e === 'mantener').length)],
              ['Se quitaron', String(est.filter((e) => e === 'quitar').length)],
              ['Sin revisar', String(pend)],
              ['Si nadie responde', quitar ? 'Se quita el acceso' : 'Se mantiene'],
            ],
          },
          consecuencias: [
            ...(pend
              ? [
                  quitar
                    ? `Se quita el acceso de los ${pend} que nadie revisó, cada uno con su registro en la bitácora.`
                    : `Los ${pend} que nadie revisó se mantienen y quedan anotados como no revisados en el resultado.`,
                ]
              : []),
            'Ya nadie podrá cambiar las decisiones.',
            'El resultado queda como evidencia para auditoría.',
          ],
          motivo: true,
          confirmar: pend && quitar ? `Cerrar y quitar ${pend}` : 'Cerrar revisión',
          tono: pend && quitar ? 'peligro' : 'aviso',
          icono: 'escudo-check',
          migas: [
            MIGA_ADMIN,
            { t: 'Por aprobar' },
            { t: 'Revisión periódica', url: '/admin/revisiones' },
            { t: r.id, url: `/admin/revisiones/${this.refsService.de('revision', r.id)}` },
            { t: 'Cerrar' },
          ],
          volver: `/admin/revisiones/${this.refsService.de('revision', r.id)}`,
        };
      },
      autorizado: (id, a) => this.permisosService.puede(a, 'revisiones') && this.revisionesService.revision(id)?.estado === 'abierta',
      ejecutar: async (id, m, actor) => {
        const r = this.revisionesService.cerrarRevision(id, m, actor);
        return {
          mensaje: `Revisión cerrada.${r.sinRespuesta ? ` ${r.sinRespuesta} sin revisar ${r.quitados ? 'se quitaron' : 'se mantienen'}.` : ''}`,
          ir: `/admin/revisiones/${this.refsService.de('revision', id)}`,
        };
      },
    },
  };
}
