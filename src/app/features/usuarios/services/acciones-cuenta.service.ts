import { inject, Injectable } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { ReglasAccesoService } from '@features/accesos/services/reglas-acceso.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { DefAccion } from '@features/confirmaciones/models/accion.model';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { CicloVidaService } from './ciclo-vida.service';
import { UsuariosService } from './usuarios.service';
import { VistaPersonaService } from './vista-persona.service';

@Injectable({ providedIn: 'root' })
export class AccionesCuentaService {
  private readonly vistaPersonaService = inject(VistaPersonaService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly refsService = inject(RefsService);
  private readonly cicloVidaService = inject(CicloVidaService);
  private readonly reglasAccesoService = inject(ReglasAccesoService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly politicasService = inject(PoliticasService);
  private readonly sesionesService = inject(SesionesService);

  readonly acciones: Record<string, DefAccion> = {
    suspender: {
      tipoRef: 'identidad',
      permiso: 'identidades.suspender',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado !== 'activa') return null;
        return {
          titulo: `Suspender a ${p.i.nombre}`,
          descripcion: 'La cuenta deja de ingresar hasta que un administrador de accesos la reactive. Se conserva todo su historial.',
          objeto: p.objeto,
          consecuencias: [
            'Se anulan sus sesiones abiertas en todos los dispositivos.',
            'Los aplicativos dejan de aceptar su credencial en la siguiente acción.',
            'Queda en la bitácora con tu nombre y el motivo.',
          ],
          motivo: true,
          confirmar: 'Sí, suspender',
          tono: 'aviso',
          icono: 'pausa',
          migas: [...p.migas, { t: 'Suspender' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.suspender', sub, a),
      ejecutar: async (sub, motivo, actor) => (
        this.usuariosService.suspender(sub, motivo, actor),
        { mensaje: 'Cuenta suspendida.', ir: `/admin/identidades/${this.refsService.de('identidad', sub)}` }
      ),
    },
    reactivar: {
      tipoRef: 'identidad',
      permiso: 'identidades.reactivar',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || !this.cicloVidaService.sePuedeReactivar(p.i)) return null;
        if (p.i.estado === 'baja') {
          const llegan = this.reglasAccesoService
            .reglasQueLlegan(sub)
            .map((x) => `${this.perfilesService.perfil(x.perfil)?.nombre ?? x.perfil} en ${x.ambito}`);
          const consecuencias = [
            'Vuelve la misma cuenta, con su usuario y todo su historial. No se crea otra.',
            llegan.length
              ? `Vuelve sin accesos. Solo le llegan los automáticos de su cargo o grupo: ${llegan.join(', ')}.`
              : 'Vuelve sin accesos: después le das lo que necesita.',
            this.politicasService.viaIngreso(p.i) === 'directorio'
              ? 'Ingresa otra vez con su cuenta de red.'
              : 'Le llega un enlace para crear una contraseña nueva. La anterior ya no sirve.',
            `Vuelve a ${p.i.unidad} como ${p.i.cargo}. Si ahora trabaja en otra unidad o cargo, corrígelo después.`,
          ];
          return {
            titulo: `Reactivar a ${p.i.nombre}`,
            descripcion: 'Estaba dada de baja. Si la persona volvió, se reactiva su cuenta de siempre.',
            objeto: p.objeto,
            consecuencias,
            motivo: true,
            confirmar: 'Sí, reactivar su cuenta',
            tono: 'primario',
            icono: 'usuario-check',
            migas: [...p.migas, { t: 'Reactivar' }],
            volver: p.volver,
          };
        }
        return {
          titulo: `Reactivar a ${p.i.nombre}`,
          descripcion: 'La cuenta vuelve a poder ingresar con su contraseña y su segundo factor.',
          objeto: p.objeto,
          consecuencias: ['Recupera el acceso a los aplicativos donde tiene perfiles vigentes.', 'Se le avisa por correo.'],
          motivo: true,
          confirmar: 'Sí, reactivar',
          tono: 'primario',
          icono: 'usuario-check',
          migas: [...p.migas, { t: 'Reactivar' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.reactivar', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const r = await this.cicloVidaService.reactivar(sub, motivo, actor);
        const llegaron = r.dados ? ` Le ${r.dados === 1 ? 'llegó 1 acceso automático' : `llegaron ${r.dados} accesos automáticos`}.` : '';
        return {
          mensaje: r.deBaja ? `Volvió a tener su cuenta.${llegaron} Ahora dale lo que necesita.` : 'Cuenta reactivada.',
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        };
      },
    },
    baja: {
      tipoRef: 'identidad',
      permiso: 'identidades.baja',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || p.i.estado === 'baja') return null;
        const ef = this.cicloVidaService.efectoBaja(sub);
        const n = (k: number, uno: string, varios: string) => (k === 1 ? uno : varios.replace('#', String(k)));
        const consecuencias = [
          'Deja de ingresar: se anulan sus sesiones abiertas.',
          ef.accesos
            ? `Se le ${n(ef.accesos, 'quita su acceso', 'quitan sus # accesos')}${ef.prestados ? ` y ${n(ef.prestados, 'el que prestó', 'los # que prestó')} como reemplazo` : ''}.`
            : 'No tiene accesos que quitar.',
          ...(ef.dejaDeSer
            ? [
                `Deja de ser responsable de accesos de ${ef.dejaDeSer}. Esa unidad se queda sin responsable hasta que nombres a otra persona.`,
              ]
            : []),
          ...(ef.revisiones
            ? [`${n(ef.revisiones, '1 acceso que tenía por revisar pasa', '# accesos que tenía por revisar pasan')} a otra persona.`]
            : []),
          ...(ef.pedidos
            ? [`Se ${n(ef.pedidos, 'cancela su pedido de acceso pendiente', 'cancelan sus # pedidos de acceso pendientes')}.`]
            : []),
          'Su historial se conserva. Si vuelve, se reactiva esta misma cuenta: no se crea otra.',
        ];
        return {
          titulo: `Dar de baja a ${p.i.nombre}`,
          descripcion: 'La persona deja la institución o ya no debe tener cuenta. Revisa lo que pasa al confirmar.',
          objeto: p.objeto,
          consecuencias,
          motivo: true,
          confirmar: 'Sí, dar de baja',
          tono: 'peligro',
          casilla: 'Entiendo que pierde todos sus accesos.',
          icono: 'papelera',
          migas: [...p.migas, { t: 'Dar de baja' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.baja', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const ef = this.cicloVidaService.darDeBaja(sub, motivo, actor);
        const partes = [
          ef.accesos ? `se ${ef.accesos === 1 ? 'quitó 1 acceso' : `quitaron ${ef.accesos} accesos`}` : '',
          ef.revisiones ? `${ef.revisiones === 1 ? '1 revisión pasó' : `${ef.revisiones} revisiones pasaron`} a otra persona` : '',
          ef.dejaDeSer ? `${ef.dejaDeSer} se quedó sin responsable de accesos` : '',
        ].filter(Boolean);
        return {
          mensaje: `Cuenta dada de baja${partes.length ? `: ${partes.join(', ').replace(/, (?=[^,]*$)/, ' y ')}` : ''}.`,
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        };
      },
    },
    desbloquear: {
      tipoRef: 'identidad',
      permiso: 'identidades.desbloquear',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p || !p.i.bloqueada) return null;
        return {
          titulo: `Desbloquear a ${p.i.nombre}`,
          descripcion: `La cuenta se bloqueó el ${fechaHora(p.i.bloqueadaEn)} tras ${p.i.fallidos} intentos fallidos. Revisa el origen en su línea de tiempo antes de desbloquear.`,
          objeto: p.objeto,
          consecuencias: [
            'El contador de intentos vuelve a cero.',
            'Se le avisa por correo y en el sistema.',
            'Queda en la bitácora con tu nombre y el motivo.',
          ],
          motivo: true,
          confirmar: 'Sí, desbloquear',
          tono: 'primario',
          icono: 'candado-abierto',
          migas: [...p.migas, { t: 'Desbloquear' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.desbloquear', sub, a),
      ejecutar: async (sub, motivo, actor) => (
        this.usuariosService.desbloquear(sub, motivo, actor),
        { mensaje: 'Cuenta desbloqueada.', ir: `/admin/identidades/${this.refsService.de('identidad', sub)}` }
      ),
    },
    'cerrar-sesiones': {
      tipoRef: 'identidad',
      permiso: 'identidades.sesiones',
      vista: (sub) => {
        const p = this.vistaPersonaService.persona(sub);
        if (!p) return null;
        const n = this.sesionesService.sesionesDe(sub).filter((s) => s.estado === 'activa').length;
        if (!n) return null;
        return {
          titulo: `Cerrar las sesiones de ${p.i.nombre}`,
          descripcion: `Se anularán sus ${n} ${n === 1 ? 'sesión abierta' : 'sesiones abiertas'}. La persona podrá volver a ingresar.`,
          objeto: p.objeto,
          consecuencias: [
            'Cada aplicativo recibe el aviso de cierre y deja de aceptar la credencial.',
            'Si un dispositivo de campo está sin señal, la anulación surte efecto al reconectar.',
          ],
          motivo: true,
          confirmar: 'Sí, cerrar sesiones',
          tono: 'aviso',
          icono: 'salir',
          migas: [...p.migas, { t: 'Cerrar sesiones' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.vistaPersonaService.sobreIdentidad('identidades.sesiones', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const n = this.sesionesService.anularSesionesDe(sub, motivo, actor);
        return {
          mensaje: `Se anularon ${n} ${n === 1 ? 'sesión' : 'sesiones'}.`,
          ir: `/admin/identidades/${this.refsService.de('identidad', sub)}`,
        };
      },
    },
  };
}
