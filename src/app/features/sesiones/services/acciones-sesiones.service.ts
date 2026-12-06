import { inject, Injectable } from '@angular/core';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { SesionesService } from './sesiones.service';

@Injectable({ providedIn: 'root' })
export class AccionesSesionesService {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly permisosService = inject(PermisosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'anular-sesion': {
      tipoRef: 'sesion',
      permiso: 'sesiones',
      vista: (sid) => {
        const s = this.sesionesService.sesion(sid);
        const i = s ? this.consultaUsuariosService.identidad(s.sub) : undefined;
        if (!s || !i || s.estado !== 'activa' || s.anulacionPendiente) return null;
        return {
          titulo: `Anular la sesión de ${i.nombre}`,
          descripcion: `Dispositivo: ${s.dispositivo} · ${s.ip}.`,
          objeto: {
            titulo: i.nombre,
            subtitulo: `${this.tiposUsuarioService.nombre(i.tipo)} · ${i.unidad}`,
            datos: [
              ['Inició', fechaHora(s.inicio)],
              ['Última actividad', fechaHora(s.ultimaActividad)],
              ['Aplicativos', s.clientes.map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c).join(', ') || 'Ninguno'],
            ],
          },
          consecuencias: s.sinSenal
            ? [
                'El dispositivo está sin señal: la credencial sigue valiendo hasta que recupere la conexión (RQ-AUT-09).',
                'La anulación queda pendiente y se aplica al reconectar.',
              ]
            : ['La sesión se cierra en este momento y se avisa a sus aplicativos.', 'Sus otras sesiones no se tocan.'],
          motivo: true,
          confirmar: 'Anular sesión',
          tono: 'peligro',
          icono: 'prohibido',
          migas: [MIGA_ADMIN, { t: 'Sesiones activas', url: '/admin/sesiones' }, { t: 'Anular' }],
          volver: '/admin/sesiones',
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'sesiones'),
      ejecutar: async (sid, motivo, actor) => (
        this.sesionesService.anularSesion(sid, motivo, actor),
        { mensaje: 'Sesión anulada.', ir: '/admin/sesiones' }
      ),
    },
    reconectar: {
      tipoRef: 'sesion',
      permiso: 'sesiones',
      vista: (sid) => {
        const s = this.sesionesService.sesion(sid);
        const i = s ? this.consultaUsuariosService.identidad(s.sub) : undefined;
        if (!s || !i || !s.anulacionPendiente) return null;
        return {
          titulo: 'Simular que el dispositivo recupera la señal',
          descripcion: `${s.dispositivo} de ${i.nombre} vuelve a tener conexión.`,
          objeto: { titulo: i.nombre, subtitulo: s.dispositivo, datos: [['Anulación pendiente', s.motivoFin ?? '—']] },
          consecuencias: ['La anulación surte efecto y la credencial deja de ser aceptada.', 'La bitácora registra el efecto.'],
          motivo: false,
          confirmar: 'Simular reconexión',
          tono: 'primario',
          icono: 'refrescar',
          migas: [MIGA_ADMIN, { t: 'Sesiones activas', url: '/admin/sesiones' }, { t: 'Reconexión' }],
          volver: '/admin/sesiones',
        };
      },
      autorizado: (_id, a) => this.permisosService.puede(a, 'sesiones'),
      ejecutar: async (sid, _m, actor) => (
        this.sesionesService.simularReconexion(sid, actor),
        { mensaje: 'La anulación se aplicó al reconectar.', ir: '/admin/sesiones' }
      ),
    },
    'cerrar-mi-sesion': {
      tipoRef: 'sesion',
      vista: (sid) => {
        const s = this.sesionesService.sesion(sid);
        if (!s || s.estado !== 'activa') return null;
        return {
          titulo: 'Cerrar tu sesión en otro dispositivo',
          descripcion: `${s.dispositivo} · ${s.ip}`,
          objeto: {
            titulo: s.dispositivo,
            subtitulo: `Desde ${fechaHora(s.inicio)}`,
            datos: [
              ['Última actividad', fechaHora(s.ultimaActividad)],
              ['Aplicativos', s.clientes.map((c) => this.consultaAplicativosService.cliente(c)?.nombre ?? c).join(', ') || 'Ninguno'],
            ],
          },
          consecuencias: ['Esa sesión se cierra en este momento.', 'Si no la reconoces, cambia tu contraseña después.'],
          motivo: false,
          confirmar: 'Cerrar esa sesión',
          tono: 'peligro',
          icono: 'salir',
          migas: [{ t: 'Mi cuenta', url: '/cuenta' }, { t: 'Cerrar sesión' }],
          volver: '/cuenta',
        };
      },
      autorizado: (sid, a) => this.sesionesService.sesion(sid)?.sub === a && this.sesionesService.sid() !== sid,
      ejecutar: async (sid, _m, actor) => (
        this.sesionesService.anularSesion(sid, 'La persona la cerró desde su cuenta', actor),
        { mensaje: 'Sesión cerrada.', ir: '/cuenta' }
      ),
    },
  };
}
