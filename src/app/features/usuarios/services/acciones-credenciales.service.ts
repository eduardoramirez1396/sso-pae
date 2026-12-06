import { inject, Injectable } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { documentoTexto } from '../utils/nombre.util';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { CredencialesService } from './credenciales.service';
import { TiposUsuarioService } from './tipos-usuario.service';
import { VistaPersonaService } from './vista-persona.service';

@Injectable({ providedIn: 'root' })
export class AccionesCredencialesService {
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly politicasService = inject(PoliticasService);
  private readonly permisosService = inject(PermisosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly refsService = inject(RefsService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly acciones: Record<string, DefAccion> = {
    'reiniciar-clave': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado !== 'activa' || this.politicasService.viaIngreso(p.i) === 'directorio') return null;
        const desbloquea =
          p.i.bloqueada && this.permisosService.puede(this.sesionesService.personaActual()?.sub ?? '', 'identidades.desbloquear', p.i);
        const documento = this.credencialesService.modoClave(p.i) === 'documento';
        const renovar = this.credencialesService.estadoClave(p.i).tipo === 'temporal_vencida';
        return {
          titulo: renovar ? `Renovar la contraseña temporal de ${p.i.nombre}` : `Reiniciar la contraseña de ${p.i.nombre}`,
          descripcion: renovar
            ? 'Su contraseña temporal venció sin que ingresara. Se le da otro plazo.'
            : 'Para cuando la olvidó y no puede recuperarla sola, o si alguien más pudo conocerla. Tú no ves ni escribes la contraseña.',
          objeto: {
            ...p.objeto,
            datos: [
              [documento ? 'Contraseña temporal' : 'Correo al que llega el enlace', documento ? `Su ${documentoTexto(p.i)}` : p.i.correo],
              ...p.objeto.datos.slice(0, 1),
            ],
          },
          consecuencias: [
            'Su contraseña actual deja de servir en este momento.',
            documento
              ? `Ingresa con su número de documento como contraseña temporal, confirma con el doble factor y debe cambiarla al entrar. Vence en 72 h (lo dice la política de ${this.tiposUsuarioService.nombre(p.i.tipo)}).`
              : `Le llega a ${p.i.correo} un enlace de un solo uso para crear la nueva. Vence en 24 h.`,
            'Se cierran sus sesiones abiertas.',
            ...(p.i.bloqueada
              ? [desbloquea ? 'Su cuenta también se desbloquea.' : 'Su cuenta sigue bloqueada: la desbloquea el oficial de seguridad.']
              : []),
            documento
              ? 'Se le avisa a su correo, sin escribir el número.'
              : 'Si el correo ya no es suyo, corrígelo primero en Editar datos.',
          ],
          motivo: true,
          confirmar: renovar ? 'Sí, renovar' : 'Sí, reiniciar contraseña',
          tono: 'aviso',
          icono: 'llave',
          migas: [...p.migas, { t: 'Reiniciar contraseña' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const i = this.consultaUsuariosService.identidad(sub)!;
        const desbloquea = i.bloqueada && this.permisosService.puede(actor.sub, 'identidades.desbloquear', i);
        const documento = this.credencialesService.modoClave(i) === 'documento';
        await this.credencialesService.reiniciarClave(sub, motivo, actor, desbloquea);
        return {
          mensaje: `${documento ? 'Listo. Ya puede ingresar con su número de documento y crear una contraseña nueva.' : `Listo. Le llegó a ${i.correo} el enlace para crear su contraseña nueva.`}${desbloquea ? ' Su cuenta quedó desbloqueada.' : ''}`,
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        };
      },
    },
    'reenviar-activacion': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado !== 'activa' || p.i.claveHash || this.politicasService.viaIngreso(p.i) === 'directorio') return null;
        const e = this.credencialesService.estadoClave(p.i);
        return {
          titulo: `Reenviar la activación a ${p.i.nombre}`,
          descripcion:
            e.tipo === 'vencida'
              ? `Su enlace venció${e.vence ? ' el ' + fechaHora(e.vence) : ''} sin que creara su contraseña.`
              : `Aún no crea su contraseña. Su enlace vence el ${fechaHora(e.vence)}.`,
          objeto: { ...p.objeto, datos: [['Correo al que llega el enlace', p.i.correo], ...p.objeto.datos.slice(0, 1)] },
          consecuencias: [
            'Le llega un enlace nuevo para crear su contraseña. Vence en 24 h.',
            'El enlace anterior deja de servir.',
            'Si el correo está mal, corrígelo primero en Editar datos.',
          ],
          motivo: false,
          confirmar: 'Reenviar enlace',
          tono: 'primario',
          icono: 'correo',
          migas: [...p.migas, { t: 'Reenviar activación' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, _m, actor) => {
        await this.credencialesService.reenviarActivacion(sub, actor);
        return {
          mensaje: `Se envió un enlace nuevo a ${this.consultaUsuariosService.identidad(sub)!.correo}.`,
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        };
      },
    },
    'reiniciar-factor': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || !p.i.totp) return null;
        return {
          titulo: `Reiniciar el doble factor de ${p.i.nombre}`,
          descripcion: 'Para cuando perdió o cambió el celular donde tenía la aplicación autenticadora.',
          objeto: p.objeto,
          consecuencias: [
            'Los códigos de su celular anterior dejan de servir.',
            'La próxima vez que ingrese, registrará la aplicación en su celular nuevo.',
            'Se cierran sus sesiones abiertas, también la del celular perdido.',
            'Su contraseña no cambia.',
          ],
          motivo: true,
          confirmar: 'Sí, reiniciar',
          tono: 'aviso',
          icono: 'movil',
          migas: [...p.migas, { t: 'Reiniciar doble factor' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, motivo, actor) => (
        this.credencialesService.reiniciarFactor(sub, motivo, actor),
        {
          mensaje: 'Listo. Registrará su aplicación autenticadora la próxima vez que ingrese.',
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        }
      ),
    },
  };
}
