import { inject, Injectable } from '@angular/core';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion, VistaConfirmacion } from '@features/confirmaciones/models/accion.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { SolicitudesService } from './solicitudes.service';

@Injectable({ providedIn: 'root' })
export class AccionesSolicitudesService {
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly refsService = inject(RefsService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);

  readonly acciones: Record<string, DefAccion> = {
    'aprobar-solicitud': {
      tipoRef: 'solicitud',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaSolicitud(id, true),
      autorizado: (id, a) => {
        const s = this.solicitudesService.solicitud(id);
        return !!s && this.solicitudesService.puedeDecidir(a, s) && !this.solicitudesService.problemaAprobar(s);
      },
      ejecutar: async (id, motivo, actor) => (
        this.solicitudesService.aprobarSolicitud(id, motivo, actor),
        { mensaje: 'Solicitud aprobada: el acceso ya está vigente.', ir: '/admin/solicitudes' }
      ),
    },
    'rechazar-solicitud': {
      tipoRef: 'solicitud',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaSolicitud(id, false),
      autorizado: (id, a) => {
        const s = this.solicitudesService.solicitud(id);
        return !!s && this.solicitudesService.puedeDecidir(a, s);
      },
      ejecutar: async (id, motivo, actor) => (
        this.solicitudesService.rechazarSolicitud(id, motivo, actor),
        { mensaje: 'Solicitud rechazada. Se avisó a quien la pidió.', ir: '/admin/solicitudes' }
      ),
    },
    'cancelar-solicitud': {
      tipoRef: 'solicitud',
      vista: (id) => {
        const s = this.solicitudesService.solicitud(id);
        const perfil = s ? this.perfilesService.perfil(s.perfil) : undefined;
        if (!s || !perfil || s.estado !== 'pendiente') return null;
        return {
          titulo: 'Cancelar tu solicitud de acceso',
          descripcion: `Perfil ${perfil.nombre} en ${this.consultaAplicativosService.cliente(perfil.app)?.nombre ?? perfil.app}, ámbito ${s.ambito}.`,
          objeto: {
            titulo: perfil.nombre,
            subtitulo: s.ambito,
            datos: [
              ['Solicitud', s.id],
              ['Pedida', fechaHora(s.creada)],
              ['Justificación', s.justificacion],
            ],
          },
          consecuencias: [
            'La solicitud deja de estar pendiente y nadie podrá aprobarla.',
            'Si luego lo necesitas, puedes pedirla otra vez.',
          ],
          motivo: false,
          confirmar: 'Cancelar solicitud',
          tono: 'aviso',
          icono: 'x',
          migas: [{ t: 'Solicitar acceso', url: '/solicitudes' }, { t: 'Cancelar' }],
          volver: '/solicitudes',
        };
      },
      autorizado: (id, a) => {
        const s = this.solicitudesService.solicitud(id);
        return !!s && s.estado === 'pendiente' && (s.solicitante === a || s.sub === a);
      },
      ejecutar: async (id, _m, actor) => (
        this.solicitudesService.cancelarSolicitud(id, actor),
        { mensaje: 'Solicitud cancelada.', ir: '/solicitudes' }
      ),
    },
  };

  private vistaSolicitud(id: string, aprobar: boolean): VistaConfirmacion | null {
    const s = this.solicitudesService.solicitud(id);
    const i = s ? this.consultaUsuariosService.identidad(s.sub) : undefined;
    const perfil = s ? this.perfilesService.perfil(s.perfil) : undefined;
    if (!s || !i || !perfil || s.estado !== 'pendiente') return null;
    const app = this.consultaAplicativosService.nombreApp(perfil.app);
    const detalle = `/admin/solicitudes/${this.refsService.de('solicitud', s.id)}`;
    return {
      titulo: aprobar ? `Aprobar el acceso de ${i.nombre}` : `Rechazar la solicitud de ${i.nombre}`,
      descripcion: `Perfil ${perfil.nombre} en ${app}, ámbito ${s.ambito}.`,
      objeto: {
        titulo: i.nombre,
        subtitulo: [i.cargo, i.unidad].filter(Boolean).join(' · '),
        datos: [
          ['Sistema', app],
          ['Perfil', perfil.nombre],
          ['Ámbito', s.ambito],
          ['Para qué', s.justificacion],
        ],
      },
      perfil: perfil.id,
      consecuencias: aprobar
        ? [
            `${i.nombres ?? i.nombre} podrá entrar a ${app} desde ahora.`,
            'Quien lo pidió recibe un aviso.',
            ...(perfil.privilegiado ? ['Para ingresar se le pedirá la aplicación autenticadora.'] : []),
          ]
        : ['No se le da el acceso.', 'Quien lo pidió recibe el motivo.'],
      motivo: !aprobar,
      confirmar: aprobar ? 'Aprobar y dar acceso' : 'Rechazar solicitud',
      tono: aprobar ? 'primario' : 'peligro',
      icono: aprobar ? 'usuario-check' : 'prohibido',
      migas: [
        MIGA_ADMIN,
        { t: 'Por aprobar', url: '/admin/solicitudes' },
        { t: s.id, url: detalle },
        { t: aprobar ? 'Aprobar' : 'Rechazar' },
      ],
      volver: detalle,
    };
  }
}
