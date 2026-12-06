import { inject, Injectable } from '@angular/core';
import { Actor, DatosConexion, diferencias, Idp } from './idp';
import { Permiso, SegApi, NOMBRE_PERMISO_DELEGADO } from './seg-api';
import { Borradores, Miga, Refs, TipoRef } from './ui-estado';
import { DIA, fecha, fechaHora, Reloj } from './reloj';
import { ClienteOidc, DecisionRevision, Identidad, ModuloApp, Politica, TipoUsuarioId, PermisosDelegados, Unidad } from './modelo';
import { ambitoDe, nombreTipo, nombreTipoUnidad } from './semilla';
import { ubicacionTexto } from './ubigeo';
import { Notificaciones } from './externos';
import { BorradorEstructura, BorradorPerfil, EdicionAplicativo } from './edicion-app';
import { rutasDe } from './semilla';
import { celularTexto, DatosPersona, datosDe, documentoTexto, limpiarPersona, nombreCompleto, textoSexo } from './persona';
import { Catalogos } from './catalogos';
import { cambiosCuenta, cambiosPersona, CuentaPersona } from './idp';

export interface VistaConfirmacion {
  titulo: string;
  descripcion: string;
  objeto: { titulo: string; subtitulo: string; datos: [string, string][] };
  consecuencias: string[];
  motivo: boolean;
  confirmar: string;
  tono: 'primario' | 'peligro' | 'aviso';
  casilla?: string;
  icono: string;
  migas: Miga[];
  volver: string;
}

interface DefAccion {
  tipoRef: TipoRef;
  permiso?: Permiso;
  vista(id: string): VistaConfirmacion | null;
  autorizado(id: string, actorSub: string): boolean;
  ejecutar(id: string, motivo: string, actor: Actor): Promise<{ mensaje: string; ir: string }>;
}

export interface BorradorIdentidad {
  /** Nombre para mostrar: sale de nombres y apellidos. */
  nombre: string;
  persona: DatosPersona;
  /** Modalidad de trabajo (catálogo general). */
  modalidad?: string;
  usuario: string;
  correo: string;
  correoPersonal?: string;
  foto?: string;
  tipo: TipoUsuarioId;
  unidad: string;
  cargo: string;
  perfiles: string[];
  /** Ámbito de cada acceso inicial (perfil → ámbito). Si falta, se usa el de su unidad. */
  ambitos?: Record<string, string>;
  /** Accesos que le llegarán solos por su grupo (texto para mostrar). */
  automaticos?: string[];
  /** Pantalla a la que se vuelve al terminar, con la persona nueva ya elegida. */
  volver?: string;
}

/** Corrección de los datos de la persona. */
export interface BorradorPersona {
  sub: string;
  persona: DatosPersona;
  correo: string;
  correoPersonal?: string;
  foto?: string;
  modalidad?: string;
  /** Tipo de usuario, unidad y cargo (mueven sus accesos). */
  cuenta?: CuentaPersona;
  /** Pantalla a la que se vuelve al terminar (por ejemplo, Dar acceso con la misma persona). */
  volver?: string;
}

const CONEXIONES = '/admin/aplicativos?ver=cuentas';

/** Solo se vuelve a pantallas de la consola: nunca a otra dirección. */
export function volverSeguro(u: string | undefined | null): string | undefined {
  return u && u.startsWith('/admin/') && !u.startsWith('//') && !u.includes('://') ? u : undefined;
}

export interface BorradorAcceso {
  sub: string;
  perfil: string;
  ambito: string;
}

export interface BorradorDelegacion {
  sub: string;
  unidad: string;
  tipos: TipoUsuarioId[];
  permisos: PermisosDelegados;
  apps: string[];
  perfiles?: string[];
  hasta: number;
  /** Si se empezó en otra pantalla (Responsables de accesos, la ficha abierta desde un módulo): se vuelve ahí. */
  volver?: string;
}

export type BorradorAplicativo = ClienteOidc & {
  perfiles?: string[];
  tiposPerfil?: TipoUsuarioId[];
  /** Alta completa desde el asistente: estructura y perfiles con permisos en una sola confirmación. */
  estructura?: ModuloApp[];
  perfilesNuevos?: { nombre: string; tipos: TipoUsuarioId[]; permisos: string[] }[];
};

export interface BorradorUnidad {
  id?: string;
  nombre: string;
  abreviatura?: string;
  tipo: Unidad['tipo'];
  padre?: string;
  codigo: string;
  region?: string;
  provincia?: string;
  distrito?: string;
}

/** Dar un perfil a varias personas o a un grupo de una sola vez. */
export interface BorradorAccesos {
  /** Uno o varios perfiles, que pueden ser de distintos aplicativos. */
  perfiles: string[];
  subs: string[];
  ambito: string; // propia = la unidad de cada persona
  hasta?: number;
  motivo: string;
  modo: 'grupo' | 'varias' | 'una';
  grupo?: { tipos: TipoUsuarioId[]; unidades: string[]; automatica: boolean };
  /** Si se empezó desde la ficha de la persona o desde otro módulo (un aplicativo): se vuelve ahí al terminar. */
  ficha?: string;
  persona?: string;
  /** La pantalla de Dar acceso tal como estaba, para volver a corregir desde la confirmación. */
  volverA?: string;
}

export interface BorradorRenovacion {
  aid: string;
  hasta?: number;
}

/** Abrir una revisión periódica de accesos. */
export interface BorradorRevision {
  nombre: string;
  unidades: string[];
  apps: string[];
  dias: number;
  siNoResponde: DecisionRevision;
}

/** Decisiones de quien revisa: por acceso, mantener o quitar. */
export interface BorradorDecisiones {
  rv: string;
  decisiones: Record<string, DecisionRevision>;
}

export interface BorradorPolitica {
  politica: Omit<Politica, 'version' | 'publicada' | 'autor'>;
  cerrarSesiones: boolean;
}

/**
 * Registro de acciones con pantalla de confirmación. Toda acción pasa por aquí: se muestra
 * qué va a pasar, a quién afecta, se pide motivo cuando corresponde y se comprueba el permiso.
 */
@Injectable({ providedIn: 'root' })
export class Acciones {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly refs = inject(Refs);
  private readonly borradores = inject(Borradores);
  private readonly reloj = inject(Reloj);
  private readonly notif = inject(Notificaciones);
  private readonly edicion = inject(EdicionAplicativo);
  private readonly catalogos = inject(Catalogos);

  /** Las opciones de catálogo se revisan otra vez al guardar: alguien pudo desactivarlas o cambiar el valor a mano. */
  private revisarCatalogos(grado: string | undefined, modalidad: string | undefined, actual?: { grado?: string; modalidad?: string }): void {
    if (!this.catalogos.valido('grado', grado || undefined, actual?.grado)) throw new Error('El grado académico elegido ya no está en el catálogo.');
    if (!this.catalogos.valido('modalidad', modalidad || undefined, actual?.modalidad)) throw new Error('La modalidad de trabajo elegida ya no está en el catálogo.');
  }

  private readonly MIGA_ID: Miga = { t: 'Usuarios', url: '/admin/identidades' };

  private persona(sub: string) {
    const i = this.idp.identidad(sub);
    if (!i) return null;
    return {
      i,
      objeto: {
        titulo: i.nombre,
        subtitulo: [i.cargo, i.unidad].filter(Boolean).join(' · '),
        datos: [
          ['Usuario', i.usuario],
          ['Tipo de usuario', nombreTipo(i.tipo)],
          ['Estado', estadoTexto(i)],
          ['Sesiones abiertas', String(this.idp.sesionesDe(sub).filter((s) => s.estado === 'activa').length)],
        ] as [string, string][],
      },
      migas: [{ t: 'Administración', url: '/admin' }, this.MIGA_ID, { t: i.nombre, url: `/admin/identidades/${this.refs.de('identidad', sub)}` }] as Miga[],
      volver: `/admin/identidades/${this.refs.de('identidad', sub)}`,
    };
  }

  /** ¿Dejará de entrar con su cuenta de red y no tiene contraseña propia? Entonces necesita crear una. */
  private pasaACuentaPae(i: Identidad, c: CuentaPersona): boolean {
    return this.idp.viaIngreso(i) === 'directorio' && this.idp.viaIngreso({ ...i, ...c }) === 'cuenta_pae' && !i.claveHash;
  }

  private sobreIdentidad(permiso: Permiso, id: string, actorSub: string): boolean {
    const i = this.idp.identidad(id);
    return !!i && this.seg.puede(actorSub, permiso, i);
  }

  private puedeRegla(id: string, a: string): boolean {
    const r = this.seg.regla(id);
    const c = this.seg.contexto(a);
    if (!r || r.estado !== 'vigente' || !c.permisos.has('accesos.asignar')) return false;
    if (r.cargos?.length) return c.permisos.has('cargos');
    return c.rol !== 'organizador' || (this.seg.delegable(c.delegacion, r.perfil) && r.unidades.length === 1 && r.unidades[0] === c.unidad);
  }

  private vistaRegla(id: string, quitar: boolean): VistaConfirmacion | null {
    const r = this.seg.regla(id);
    const p = r ? this.seg.perfil(r.perfil) : undefined;
    if (!r || !p) return null;
    const n = this.seg.accesosDeRegla(id).length;
    if (r.cargos?.length) {
      const cargo = r.cargos.join(', ');
      return {
        titulo: quitar ? `Quitar ${p.nombre} del cargo y a las ${n} personas que lo recibieron` : `Dejar de dar ${p.nombre} por cargo`,
        descripcion: `Perfil por cargo ${r.id}: quien sea ${cargo} recibe ${p.nombre} de ${this.idp.cliente(p.app)?.nombre ?? 'Consola del SSO'}.`,
        objeto: { titulo: `${cargo} · ${p.nombre}`, subtitulo: `Creado por ${r.creadaPor} el ${fecha(r.creada)}`, datos: [['Personas que lo recibieron por su cargo', String(n)], ['Ámbito', r.ambito === 'propia' ? 'La unidad de cada persona' : r.ambito], ['Motivo original', r.motivo]] },
        consecuencias: quitar ? [`Se quita el perfil a las ${n} personas que lo recibieron por su cargo, cada una con su registro en la bitácora.`, 'Los accesos dados a mano, por solicitud o por grupo no se tocan.'] : ['Ya no llega a quienes tengan este cargo desde ahora.', `Las ${n} personas que lo tienen lo conservan.`],
        motivo: true,
        confirmar: quitar ? 'Quitar a todos' : 'Dejar de dar',
        tono: quitar ? 'peligro' : 'aviso',
        icono: 'credencial',
        migas: [{ t: 'Administración', url: '/admin' }, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos', url: '/admin/accesos/automaticos' }, { t: r.id }],
        volver: '/admin/accesos/automaticos',
      };
    }
    return {
      titulo: quitar ? `Retirar el grupo ${r.id} y quitar el acceso a ${n}` : `Retirar el grupo ${r.id}`,
      descripcion: `${p.nombre} de ${this.idp.cliente(p.app)?.nombre ?? 'Consola del SSO'} para ${r.tipos.map(nombreTipo).join(', ') || 'todos los tipos'} de ${r.unidades.join(', ') || 'todas las unidades'}.`,
      objeto: { titulo: `${r.id} · ${p.nombre}`, subtitulo: `Creado por ${r.creadaPor} el ${fecha(r.creada)}`, datos: [['Personas con este acceso', String(n)], ['Llega a los nuevos', r.automatica ? 'Sí' : 'No'], ['Vence', r.hasta ? fecha(r.hasta) : 'Sin fecha de fin'], ['Motivo original', r.motivo]] },
      consecuencias: quitar ? [`Se quita el perfil a las ${n} personas que lo recibieron por este grupo, cada una con su registro en la bitácora.`, 'Su siguiente acción en el aplicativo se niega.', 'Los accesos dados a mano a esas personas no se tocan.'] : ['Ya no llega a quienes se registren después.', `Las ${n} personas que lo tienen lo conservan.`],
      motivo: true,
      confirmar: quitar ? 'Retirar y quitar accesos' : 'Retirar grupo',
      tono: quitar ? 'peligro' : 'aviso',
      icono: 'usuarios',
      migas: [{ t: 'Administración', url: '/admin' }, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Automáticos', url: '/admin/accesos/automaticos' }, { t: r.id }],
      volver: '/admin/accesos/automaticos',
    };
  }

  private readonly defs: Record<string, DefAccion> = {
    suspender: {
      tipoRef: 'identidad',
      permiso: 'identidades.suspender',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado !== 'activa') return null;
        return { titulo: `Suspender a ${p.i.nombre}`, descripcion: 'La cuenta deja de ingresar hasta que un administrador de accesos la reactive. Se conserva todo su historial.', objeto: p.objeto, consecuencias: ['Se anulan sus sesiones abiertas en todos los dispositivos.', 'Los aplicativos dejan de aceptar su credencial en la siguiente acción.', 'Queda en la bitácora con tu nombre y el motivo.'], motivo: true, confirmar: 'Sí, suspender', tono: 'aviso', icono: 'pausa', migas: [...p.migas, { t: 'Suspender' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.suspender', sub, a),
      ejecutar: async (sub, motivo, actor) => (this.idp.suspender(sub, motivo, actor), { mensaje: 'Cuenta suspendida.', ir: `/admin/identidades/${this.refs.de('identidad', sub)}` }),
    },
    reactivar: {
      tipoRef: 'identidad',
      permiso: 'identidades.reactivar',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || !this.seg.sePuedeReactivar(p.i)) return null;
        if (p.i.estado === 'baja') {
          const llegan = this.seg.reglasQueLlegan(sub).map((x) => `${this.seg.perfil(x.perfil)?.nombre ?? x.perfil} en ${x.ambito}`);
          const consecuencias = [
            'Vuelve la misma cuenta, con su usuario y todo su historial. No se crea otra.',
            llegan.length ? `Vuelve sin accesos. Solo le llegan los automáticos de su cargo o grupo: ${llegan.join(', ')}.` : 'Vuelve sin accesos: después le das lo que necesita.',
            this.idp.viaIngreso(p.i) === 'directorio' ? 'Ingresa otra vez con su cuenta de red.' : 'Le llega un enlace para crear una contraseña nueva. La anterior ya no sirve.',
            `Vuelve a ${p.i.unidad} como ${p.i.cargo}. Si ahora trabaja en otra unidad o cargo, corrígelo después.`,
          ];
          return { titulo: `Reactivar a ${p.i.nombre}`, descripcion: 'Estaba dada de baja. Si la persona volvió, se reactiva su cuenta de siempre.', objeto: p.objeto, consecuencias, motivo: true, confirmar: 'Sí, reactivar su cuenta', tono: 'primario', icono: 'usuario-check', migas: [...p.migas, { t: 'Reactivar' }], volver: p.volver };
        }
        return { titulo: `Reactivar a ${p.i.nombre}`, descripcion: 'La cuenta vuelve a poder ingresar con su contraseña y su segundo factor.', objeto: p.objeto, consecuencias: ['Recupera el acceso a los aplicativos donde tiene perfiles vigentes.', 'Se le avisa por correo.'], motivo: true, confirmar: 'Sí, reactivar', tono: 'primario', icono: 'usuario-check', migas: [...p.migas, { t: 'Reactivar' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.reactivar', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const r = await this.seg.reactivar(sub, motivo, actor);
        const llegaron = r.dados ? ` Le ${r.dados === 1 ? 'llegó 1 acceso automático' : `llegaron ${r.dados} accesos automáticos`}.` : '';
        return { mensaje: r.deBaja ? `Volvió a tener su cuenta.${llegaron} Ahora dale lo que necesita.` : 'Cuenta reactivada.', ir: `/admin/identidades/${this.refs.de('identidad', sub)}` };
      },
    },
    baja: {
      tipoRef: 'identidad',
      permiso: 'identidades.baja',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado === 'baja') return null;
        const ef = this.seg.efectoBaja(sub);
        const n = (k: number, uno: string, varios: string) => (k === 1 ? uno : varios.replace('#', String(k)));
        const consecuencias = [
          'Deja de ingresar: se anulan sus sesiones abiertas.',
          ef.accesos ? `Se le ${n(ef.accesos, 'quita su acceso', 'quitan sus # accesos')}${ef.prestados ? ` y ${n(ef.prestados, 'el que prestó', 'los # que prestó')} como reemplazo` : ''}.` : 'No tiene accesos que quitar.',
          ...(ef.dejaDeSer ? [`Deja de ser responsable de accesos de ${ef.dejaDeSer}. Esa unidad se queda sin responsable hasta que nombres a otra persona.`] : []),
          ...(ef.revisiones ? [`${n(ef.revisiones, '1 acceso que tenía por revisar pasa', '# accesos que tenía por revisar pasan')} a otra persona.`] : []),
          ...(ef.pedidos ? [`Se ${n(ef.pedidos, 'cancela su pedido de acceso pendiente', 'cancelan sus # pedidos de acceso pendientes')}.`] : []),
          'Su historial se conserva. Si vuelve, se reactiva esta misma cuenta: no se crea otra.',
        ];
        return { titulo: `Dar de baja a ${p.i.nombre}`, descripcion: 'La persona deja la institución o ya no debe tener cuenta. Revisa lo que pasa al confirmar.', objeto: p.objeto, consecuencias, motivo: true, confirmar: 'Sí, dar de baja', tono: 'peligro', casilla: 'Entiendo que pierde todos sus accesos.', icono: 'papelera', migas: [...p.migas, { t: 'Dar de baja' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.baja', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const ef = this.seg.darDeBaja(sub, motivo, actor);
        const partes = [ef.accesos ? `se ${ef.accesos === 1 ? 'quitó 1 acceso' : `quitaron ${ef.accesos} accesos`}` : '', ef.revisiones ? `${ef.revisiones === 1 ? '1 revisión pasó' : `${ef.revisiones} revisiones pasaron`} a otra persona` : '', ef.dejaDeSer ? `${ef.dejaDeSer} se quedó sin responsable de accesos` : ''].filter(Boolean);
        return { mensaje: `Cuenta dada de baja${partes.length ? `: ${partes.join(', ').replace(/, (?=[^,]*$)/, ' y ')}` : ''}.`, ir: `/admin/identidades/${this.refs.de('identidad', sub)}` };
      },
    },
    desbloquear: {
      tipoRef: 'identidad',
      permiso: 'identidades.desbloquear',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || !p.i.bloqueada) return null;
        return { titulo: `Desbloquear a ${p.i.nombre}`, descripcion: `La cuenta se bloqueó el ${fechaHora(p.i.bloqueadaEn)} tras ${p.i.fallidos} intentos fallidos. Revisa el origen en su línea de tiempo antes de desbloquear.`, objeto: p.objeto, consecuencias: ['El contador de intentos vuelve a cero.', 'Se le avisa por correo y en el sistema.', 'Queda en la bitácora con tu nombre y el motivo.'], motivo: true, confirmar: 'Sí, desbloquear', tono: 'primario', icono: 'candado-abierto', migas: [...p.migas, { t: 'Desbloquear' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.desbloquear', sub, a),
      ejecutar: async (sub, motivo, actor) => (this.idp.desbloquear(sub, motivo, actor), { mensaje: 'Cuenta desbloqueada.', ir: `/admin/identidades/${this.refs.de('identidad', sub)}` }),
    },
    'reiniciar-clave': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado !== 'activa' || this.idp.viaIngreso(p.i) === 'directorio') return null;
        const desbloquea = p.i.bloqueada && this.seg.puede(this.idp.personaActual()?.sub ?? '', 'identidades.desbloquear', p.i);
        const documento = this.idp.modoClave(p.i) === 'documento';
        const renovar = this.idp.estadoClave(p.i).tipo === 'temporal_vencida';
        return {
          titulo: renovar ? `Renovar la contraseña temporal de ${p.i.nombre}` : `Reiniciar la contraseña de ${p.i.nombre}`,
          descripcion: renovar ? 'Su contraseña temporal venció sin que ingresara. Se le da otro plazo.' : 'Para cuando la olvidó y no puede recuperarla sola, o si alguien más pudo conocerla. Tú no ves ni escribes la contraseña.',
          objeto: { ...p.objeto, datos: [[documento ? 'Contraseña temporal' : 'Correo al que llega el enlace', documento ? `Su ${documentoTexto(p.i)}` : p.i.correo], ...p.objeto.datos.slice(0, 1)] },
          consecuencias: [
            'Su contraseña actual deja de servir en este momento.',
            documento ? `Ingresa con su número de documento como contraseña temporal, confirma con el doble factor y debe cambiarla al entrar. Vence en 72 h (lo dice la política de ${nombreTipo(p.i.tipo)}).` : `Le llega a ${p.i.correo} un enlace de un solo uso para crear la nueva. Vence en 24 h.`,
            'Se cierran sus sesiones abiertas.',
            ...(p.i.bloqueada ? [desbloquea ? 'Su cuenta también se desbloquea.' : 'Su cuenta sigue bloqueada: la desbloquea el oficial de seguridad.'] : []),
            documento ? 'Se le avisa a su correo, sin escribir el número.' : 'Si el correo ya no es suyo, corrígelo primero en Editar datos.',
          ],
          motivo: true,
          confirmar: renovar ? 'Sí, renovar' : 'Sí, reiniciar contraseña',
          tono: 'aviso',
          icono: 'llave',
          migas: [...p.migas, { t: 'Reiniciar contraseña' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const i = this.idp.identidad(sub)!;
        const desbloquea = i.bloqueada && this.seg.puede(actor.sub, 'identidades.desbloquear', i);
        const documento = this.idp.modoClave(i) === 'documento';
        await this.idp.reiniciarClave(sub, motivo, actor, desbloquea);
        return { mensaje: `${documento ? 'Listo. Ya puede ingresar con su número de documento y crear una contraseña nueva.' : `Listo. Le llegó a ${i.correo} el enlace para crear su contraseña nueva.`}${desbloquea ? ' Su cuenta quedó desbloqueada.' : ''}`, ir: `/admin/identidades/${this.refs.de('identidad', sub)}` };
      },
    },
    'reenviar-activacion': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado !== 'activa' || p.i.claveHash || this.idp.viaIngreso(p.i) === 'directorio') return null;
        const e = this.idp.estadoClave(p.i);
        return {
          titulo: `Reenviar la activación a ${p.i.nombre}`,
          descripcion: e.tipo === 'vencida' ? `Su enlace venció${e.vence ? ' el ' + fechaHora(e.vence) : ''} sin que creara su contraseña.` : `Aún no crea su contraseña. Su enlace vence el ${fechaHora(e.vence)}.`,
          objeto: { ...p.objeto, datos: [['Correo al que llega el enlace', p.i.correo], ...p.objeto.datos.slice(0, 1)] },
          consecuencias: ['Le llega un enlace nuevo para crear su contraseña. Vence en 24 h.', 'El enlace anterior deja de servir.', 'Si el correo está mal, corrígelo primero en Editar datos.'],
          motivo: false,
          confirmar: 'Reenviar enlace',
          tono: 'primario',
          icono: 'correo',
          migas: [...p.migas, { t: 'Reenviar activación' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, _m, actor) => {
        await this.idp.reenviarActivacion(sub, actor);
        return { mensaje: `Se envió un enlace nuevo a ${this.idp.identidad(sub)!.correo}.`, ir: `/admin/identidades/${this.refs.de('identidad', sub)}` };
      },
    },
    'reiniciar-factor': {
      tipoRef: 'identidad',
      permiso: 'identidades.clave',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || !p.i.totp) return null;
        return {
          titulo: `Reiniciar el doble factor de ${p.i.nombre}`,
          descripcion: 'Para cuando perdió o cambió el celular donde tenía la aplicación autenticadora.',
          objeto: p.objeto,
          consecuencias: ['Los códigos de su celular anterior dejan de servir.', 'La próxima vez que ingrese, registrará la aplicación en su celular nuevo.', 'Se cierran sus sesiones abiertas, también la del celular perdido.', 'Su contraseña no cambia.'],
          motivo: true,
          confirmar: 'Sí, reiniciar',
          tono: 'aviso',
          icono: 'movil',
          migas: [...p.migas, { t: 'Reiniciar doble factor' }],
          volver: p.volver,
        };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.clave', sub, a),
      ejecutar: async (sub, motivo, actor) => (this.idp.reiniciarFactor(sub, motivo, actor), { mensaje: 'Listo. Registrará su aplicación autenticadora la próxima vez que ingrese.', ir: `/admin/identidades/${this.refs.de('identidad', sub)}` }),
    },
    'editar-persona': {
      tipoRef: 'borrador',
      permiso: 'identidades.editar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorPersona>(id, 'persona');
        const i = b ? this.idp.identidad(b.sub) : undefined;
        if (!b || !i) return null;
        const a = datosDe(i);
        const d = limpiarPersona(b.persona);
        const fila = (t: string, x: string, y: string): [string, string][] => (x === y ? [] : [[t, `${x || '—'} → ${y || '—'}`]]);
        const doc = (p: DatosPersona) => documentoTexto({ tipoDocumento: p.tipoDocumento || undefined, numeroDocumento: p.numeroDocumento });
        const ref = this.refs.de('identidad', i.sub);
        const cuenta = b.cuenta ? cambiosCuenta(i, b.cuenta) : [];
        const ef = b.cuenta && cuenta.length ? this.seg.efectoCambioCuenta(i.sub, b.cuenta, this.idp.personaActual()?.sub ?? '') : null;
        const nombreP = (id: string) => `${this.seg.perfil(id)?.nombre ?? id} de ${this.idp.cliente(this.seg.perfil(id)?.app ?? '')?.nombre ?? 'la consola'}`;
        const pasaACuenta = !!b.cuenta && this.pasaACuentaPae(i, b.cuenta);
        const consCuenta = ef
          ? [
              ...(ef.problema ? [`No se puede guardar: ${ef.problema}`] : []),
              ...ef.quitar.map((q) => `Se le quita ${nombreP(q.perfil)} en ${q.ambito}. ${q.motivo}.`),
              ...ef.llegan.map((q) => `Le llega solo ${nombreP(q.perfil)} en ${q.ambito}, ${q.motivo}.`),
              ...(ef.dejaDeSer ? [`Deja de ser responsable de accesos de ${ef.dejaDeSer}: solo se atiende la unidad donde uno trabaja. Esa unidad se queda sin responsable hasta que nombres a otra persona.`] : []),
              ...(ef.revisiones ? [`${ef.revisiones === 1 ? '1 acceso que tenía por revisar pasa' : `${ef.revisiones} accesos que tenía por revisar pasan`} a otra persona.`] : []),
              ...ef.pedidos.map((q) => `Se cancela su pedido de ${nombreP(q.perfil)} en ${q.ambito}. ${q.motivo}.`),
              ...(b.cuenta!.tipo !== i.tipo ? [`Desde ahora rige la política de ${nombreTipo(b.cuenta!.tipo)}.${ef.sesiones ? ` Se cierran sus ${ef.sesiones === 1 ? 'sesión abierta' : ef.sesiones + ' sesiones abiertas'}.` : ''}`] : []),
              ...(pasaACuenta ? [this.idp.modoClave({ ...i, ...b.cuenta! }) === 'documento' ? 'Ya no entra con su cuenta de red: su primera contraseña será su número de documento y deberá cambiarla.' : 'Ya no entra con su cuenta de red: le llega un enlace para crear su contraseña.'] : []),
              ...(!ef.quitar.length && !ef.llegan.length && !ef.problema && !ef.dejaDeSer && !ef.pedidos.length ? ['Sus accesos no cambian.'] : []),
            ]
          : [];
        return {
          titulo: `Corregir los datos de ${i.nombre}`,
          descripcion: cuenta.length ? 'Revisa lo que cambia. Su usuario y su contraseña no cambian; sus accesos se ajustan como ves abajo.' : 'Revisa lo que cambia. Su usuario, sus accesos y su contraseña no cambian.',
          objeto: {
            titulo: nombreCompleto(d),
            subtitulo: [i.cargo, i.unidad].filter(Boolean).join(' · '),
            datos: [
              ...fila('Nombres y apellidos', i.nombre, nombreCompleto(d)),
              ...fila('Documento', doc(a), doc(d)),
              ...fila('Sexo', textoSexo(a.sexo), textoSexo(d.sexo)),
              ...fila('Fecha de nacimiento', a.nacimiento ? fecha(new Date(a.nacimiento + 'T12:00').getTime()) : '', d.nacimiento ? fecha(new Date(d.nacimiento + 'T12:00').getTime()) : ''),
              ...fila('Celular', celularTexto(a.celular), celularTexto(d.celular)),
              ...fila('Grado académico', this.catalogos.nombre('grado', a.grado), this.catalogos.nombre('grado', d.grado)),
              ...fila('Modalidad de trabajo', this.catalogos.nombre('modalidad', i.modalidad), this.catalogos.nombre('modalidad', b.modalidad)),
              ...fila('Correo institucional', i.correo, b.correo.trim().toLowerCase()),
              ...fila('Correo personal', i.correoPersonal ?? '', b.correoPersonal?.trim().toLowerCase() ?? ''),
              ...((i.foto ?? '') !== (b.foto ?? '') ? [['Foto', !b.foto ? 'Se quita' : i.foto ? 'Cambia por la nueva' : 'Se agrega'] as [string, string]] : []),
              ...cuenta.map((c): [string, string] => [c.campo.charAt(0).toUpperCase() + c.campo.slice(1), `${c.antes || '—'} → ${c.despues || '—'}`]),
            ],
          },
          consecuencias: [...consCuenta, ...(i.correo !== b.correo.trim().toLowerCase() ? ['Se avisa al correo anterior y al nuevo. Desde ahora los enlaces de contraseña llegan al nuevo.'] : []), 'Los aplicativos conectados ven los datos nuevos en su siguiente consulta.', 'Queda en la bitácora con tu nombre y el motivo.'],
          motivo: true,
          confirmar: 'Guardar cambios',
          tono: ef?.quitar.length ? 'aviso' : 'primario',
          icono: 'usuario',
          migas: [{ t: 'Administración', url: '/admin' }, this.MIGA_ID, { t: i.nombre, url: `/admin/identidades/${ref}` }, { t: 'Editar datos', url: `/admin/identidades/${ref}/editar` }, { t: 'Confirmar' }],
          volver: `/admin/identidades/${ref}/editar?b=${id}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorPersona>(id, 'persona');
        return !!b && this.sobreIdentidad('identidades.editar', b.sub, a);
      },
      ejecutar: async (id, motivo, actor) => {
        const b = this.borradores.leer<BorradorPersona>(id, 'persona')!;
        const i = this.idp.identidad(b.sub);
        if (!i) throw new Error('La cuenta ya no existe.');
        const persona = cambiosPersona(i, b.persona, b.correo.trim().toLowerCase(), b.modalidad, { correoPersonal: b.correoPersonal, foto: b.foto });
        const cuenta = b.cuenta ? cambiosCuenta(i, b.cuenta) : [];
        if (!persona.length && !cuenta.length) throw new Error('No cambiaste ningún dato.');
        // Todo se revisa antes de escribir: así no queda guardada solo una parte.
        this.revisarCatalogos(b.persona.grado, b.modalidad, { grado: i.grado, modalidad: i.modalidad });
        if (cuenta.length) {
          const p = this.seg.efectoCambioCuenta(i.sub, b.cuenta!, actor.sub).problema;
          if (p) throw new Error(p);
        }
        const pasaACuenta = !!b.cuenta && this.pasaACuentaPae(i, b.cuenta);
        const hechos: string[] = persona.length ? this.idp.editarPersona(b.sub, b, motivo, actor) : [];
        let extra = '';
        if (cuenta.length) {
          const r = this.seg.cambiarCuenta(b.sub, b.cuenta!, motivo, actor);
          hechos.push(...r.cambios.map((c) => c.campo));
          extra = [r.dejaDeSer ? `dejó de ser responsable de accesos de ${r.dejaDeSer}` : '', r.quitados ? `se ${r.quitados === 1 ? 'quitó 1 acceso' : `quitaron ${r.quitados} accesos`}` : '', r.dados ? `le ${r.dados === 1 ? 'llegó 1 acceso' : `llegaron ${r.dados} accesos`} por su cargo o grupo` : '', r.revisiones ? `${r.revisiones === 1 ? '1 revisión pasó' : `${r.revisiones} revisiones pasaron`} a otra persona` : '', r.pedidos ? `se ${r.pedidos === 1 ? 'canceló 1 pedido' : `cancelaron ${r.pedidos} pedidos`}` : ''].filter(Boolean).join(', ').replace(/, (?=[^,]*$)/, ' y ');
          if (pasaACuenta && this.idp.identidad(b.sub)?.estado === 'activa') await this.idp.reiniciarClave(b.sub, `Ya no entra con su cuenta de red. ${motivo}`, actor, false);
        }
        this.borradores.borrar(id);
        return { mensaje: `Se guardaron los cambios: ${hechos.join(', ')}.${extra ? ` ${extra.charAt(0).toUpperCase()}${extra.slice(1)}.` : ''}`, ir: volverSeguro(b.volver) ?? `/admin/identidades/${this.refs.de('identidad', b.sub)}` };
      },
    },
    'cerrar-sesiones': {
      tipoRef: 'identidad',
      permiso: 'identidades.sesiones',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p) return null;
        const n = this.idp.sesionesDe(sub).filter((s) => s.estado === 'activa').length;
        if (!n) return null;
        return { titulo: `Cerrar las sesiones de ${p.i.nombre}`, descripcion: `Se anularán sus ${n} ${n === 1 ? 'sesión abierta' : 'sesiones abiertas'}. La persona podrá volver a ingresar.`, objeto: p.objeto, consecuencias: ['Cada aplicativo recibe el aviso de cierre y deja de aceptar la credencial.', 'Si un dispositivo de campo está sin señal, la anulación surte efecto al reconectar.'], motivo: true, confirmar: 'Sí, cerrar sesiones', tono: 'aviso', icono: 'salir', migas: [...p.migas, { t: 'Cerrar sesiones' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.sesiones', sub, a),
      ejecutar: async (sub, motivo, actor) => {
        const n = this.idp.anularSesionesDe(sub, motivo, actor);
        return { mensaje: `Se anularon ${n} ${n === 1 ? 'sesión' : 'sesiones'}.`, ir: `/admin/identidades/${this.refs.de('identidad', sub)}` };
      },
    },
    'crear-identidad': {
      tipoRef: 'borrador',
      permiso: 'identidades.crear',
      vista: (id) => {
        const b = this.borradores.leer<BorradorIdentidad>(id, 'identidad');
        if (!b) return null;
        const pol = this.idp.politica(b.tipo);
        const sigue = !b.volver && this.seg.contexto(this.idp.personaActual()?.sub).permisos.has('accesos.asignar');
        return {
          titulo: 'Confirmar el nuevo usuario',
          descripcion: sigue ? 'Paso 1 de 2. Revisa los datos. Al confirmar se crea la cuenta y pasas a elegir qué podrá usar.' : 'Revisa los datos. Al confirmar, se crea la cuenta y se le avisa a su correo cómo ingresar.',
          objeto: { titulo: b.nombre, subtitulo: [b.cargo, b.unidad].filter(Boolean).join(' · '), datos: [['Documento', documentoTexto({ tipoDocumento: b.persona.tipoDocumento || undefined, numeroDocumento: b.persona.numeroDocumento })], ['Usuario', b.usuario], ['Correo institucional', b.correo], ...(b.correoPersonal ? [['Correo personal', b.correoPersonal] as [string, string]] : []), ...(b.foto ? [['Foto', 'Sí'] as [string, string]] : []), ['Tipo de usuario', nombreTipo(b.tipo)], ...(b.modalidad ? [['Modalidad de trabajo', this.catalogos.nombre('modalidad', b.modalidad)] as [string, string]] : []), ['Accesos', [...b.perfiles.map((p) => `${this.seg.perfil(p)?.nombre ?? p} (${b.ambitos?.[p] ?? ambitoDe(b.unidad)})`), ...(b.automaticos ?? []).map((t) => `${t} (por su grupo)`)].join(', ') || (sigue ? 'Los eliges en el paso 2' : 'Se dan después, en Accesos')]] },
          consecuencias: [`Su política: doble factor ${pol.dobleFactor}, sesión de ${pol.sesionMin / 60} h, bloqueo a los ${pol.intentos} intentos.`, pol.metodoIngreso === 'directorio' && !esExternoTipo(b.tipo) ? 'Ingresa con su usuario y contraseña de red.' : pol.primeraClave === 'documento' && b.persona.numeroDocumento ? 'Su primera contraseña es su número de documento: debe cambiarla al ingresar (vence en 72 h).' : 'Crea su contraseña con el enlace (vence en 24 h). Nadie más la conoce.', 'La credencial no llevará sus perfiles: se consultan aparte.'],
          motivo: false,
          confirmar: sigue ? 'Crear y elegir accesos' : 'Crear usuario',
          tono: 'primario',
          icono: 'usuario-mas',
          migas: [{ t: 'Administración', url: '/admin' }, this.MIGA_ID, { t: 'Nuevo usuario', url: `/admin/identidades/nueva?b=${id}` }, { t: 'Confirmar' }],
          volver: `/admin/identidades/nueva?b=${id}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorIdentidad>(id, 'identidad');
        const c = this.seg.contexto(a);
        if (!b || !c.permisos.has('identidades.crear')) return false;
        if (c.rol === 'organizador') return b.unidad === c.unidad && !!c.delegacion?.tipos.includes(b.tipo) && b.perfiles.every((p) => this.seg.delegable(c.delegacion, p) && (b.ambitos?.[p] ?? b.unidad) === c.unidad);
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorIdentidad>(id, 'identidad')!;
        const pendiente = !!actor.comoOrganizador;
        const choque = this.seg.choqueEntre(b.perfiles);
        if (choque) throw new Error(this.seg.textoCombinacion(choque));
        this.revisarCatalogos(b.persona.grado, b.modalidad);
        const r = await this.idp.altaIdentidad(b, actor, pendiente);
        if (!r.ok) throw new Error(r.mensaje);
        for (const p of b.perfiles) this.seg.asignar(r.identidad.sub, p, b.ambitos?.[p] ?? ambitoDe(b.unidad), actor);
        const auto = this.seg.aplicarReglas(r.identidad.sub, actor);
        if (pendiente) this.avisarAprobadores(1, actor);
        this.borradores.borrar(id);
        // Paso 2: si puede dar accesos, sigue directo a Dar acceso con la persona ya elegida.
        const sigue = !b.volver && this.seg.contexto(actor.sub).permisos.has('accesos.asignar');
        const ref = this.refs.de('identidad', r.identidad.sub);
        const extra = (auto ? ` Recibió ${auto} acceso${auto === 1 ? '' : 's'} de grupo automáticamente.` : '') + (sigue ? (pendiente ? ' Puedes dejar listos sus accesos: los usará cuando se apruebe.' : ' Ahora elige qué podrá usar.') : '');
        return { mensaje: (pendiente ? `Se pidió el alta de ${r.identidad.nombre}. Queda por aprobar.` : `Se creó la cuenta de ${r.identidad.nombre}. ${({ red: 'Ingresa con su cuenta de red.', documento: 'Ingresa con su número de documento y lo cambia al entrar.', enlace: 'Ya le llegó el correo para crear su contraseña.' } as const)[this.idp.modoClave(r.identidad)]}`) + extra, ir: b.volver?.startsWith('/admin/') ? `${b.volver}${b.volver.includes('?') ? '&' : '?'}nuevo=${ref}` : sigue ? `/admin/accesos/dar?modo=una&nuevo=${ref}` : `/admin/identidades/${ref}` };
      },
    },
    importar: {
      tipoRef: 'borrador',
      permiso: 'identidades.importar',
      vista: (id) => {
        const filas = this.borradores.leer<BorradorIdentidad[]>(id, 'importacion');
        if (!filas?.length) return null;
        const porTipo = new Map<string, number>();
        filas.forEach((f) => porTipo.set(nombreTipo(f.tipo), (porTipo.get(nombreTipo(f.tipo)) ?? 0) + 1));
        return {
          titulo: `Importar ${filas.length} ${filas.length === 1 ? 'usuario' : 'usuarios'}`,
          descripcion: 'Solo se importan las filas válidas de la vista previa. A cada persona le llega su propio aviso de activación.',
          objeto: { titulo: `${filas.length} filas válidas`, subtitulo: [...new Set(filas.map((f) => f.unidad))].join(' · '), datos: [...porTipo.entries()].map(([t, n]) => [t, String(n)] as [string, string]) },
          consecuencias: ['Cada cuenta queda con la política de su tipo de usuario.', 'Las contraseñas las crea cada persona: el archivo no lleva contraseñas.', 'Queda en la bitácora una línea por cada alta.'],
          motivo: false,
          confirmar: 'Importar',
          tono: 'primario',
          icono: 'descargar',
          migas: [{ t: 'Administración', url: '/admin' }, this.MIGA_ID, { t: 'Importar', url: '/admin/identidades/importar' }, { t: 'Confirmar' }],
          volver: '/admin/identidades/importar',
        };
      },
      autorizado: (id, a) => {
        const filas = this.borradores.leer<BorradorIdentidad[]>(id, 'importacion');
        const c = this.seg.contexto(a);
        if (!filas || !c.permisos.has('identidades.importar')) return false;
        if (c.rol === 'organizador') return filas.every((f) => f.unidad === c.unidad && !!c.delegacion?.tipos.includes(f.tipo));
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const filas = this.borradores.leer<BorradorIdentidad[]>(id, 'importacion')!;
        const pendiente = !!actor.comoOrganizador;
        let n = 0;
        for (const f of filas) {
          if (!this.catalogos.valido('grado', f.persona.grado || undefined)) f.persona.grado = '';
          const r = await this.idp.altaIdentidad(f, actor, pendiente);
          if (r.ok) {
            n++;
            this.seg.aplicarReglas(r.identidad.sub, actor);
          }
        }
        if (pendiente && n) this.avisarAprobadores(n, actor);
        this.borradores.borrar(id);
        const saltadas = filas.length - n;
        const nota = saltadas ? ` ${saltadas} ${saltadas === 1 ? 'fila no se importó porque otra persona se registró' : 'filas no se importaron porque otras personas se registraron'} con el mismo usuario, correo o documento mientras tanto.` : '';
        return { mensaje: (pendiente ? `Se pidieron ${n} altas. Quedan por aprobar.` : `Se importaron ${n} usuarios.`) + nota, ir: '/admin/identidades' };
      },
    },
    'aprobar-alta': {
      tipoRef: 'identidad',
      permiso: 'identidades.aprobar',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado !== 'pendiente') return null;
        return { titulo: `Aprobar el alta de ${p.i.nombre}`, descripcion: `La pidió ${p.i.creadoPor} el ${fechaHora(p.i.creado)}.`, objeto: { ...p.objeto, datos: [...p.objeto.datos.slice(0, 2), ['Correo', p.i.correo], ['Accesos pedidos', this.seg.asignacionesDe(sub).map((a) => this.seg.perfil(a.perfil)?.nombre ?? a.perfil).join(', ') || 'Ninguno']] }, consecuencias: ['La cuenta pasa a activa y recibe el aviso de activación.', 'Quien pidió el alta recibe una notificación.'], motivo: false, confirmar: 'Aprobar alta', tono: 'primario', icono: 'usuario-check', migas: [...p.migas, { t: 'Aprobar' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.aprobar', sub, a),
      ejecutar: async (sub, _m, actor) => (await this.idp.aprobarAlta(sub, actor), { mensaje: 'Alta aprobada.', ir: '/admin/identidades' }),
    },
    'rechazar-alta': {
      tipoRef: 'identidad',
      permiso: 'identidades.aprobar',
      vista: (sub) => {
        const p = this.persona(sub);
        if (!p || p.i.estado !== 'pendiente') return null;
        return { titulo: `Rechazar el alta de ${p.i.nombre}`, descripcion: `La pidió ${p.i.creadoPor}.`, objeto: p.objeto, consecuencias: ['La cuenta no se activa.', 'Quien pidió el alta recibe el motivo.'], motivo: true, confirmar: 'Rechazar alta', tono: 'peligro', icono: 'prohibido', migas: [...p.migas, { t: 'Rechazar' }], volver: p.volver };
      },
      autorizado: (sub, a) => this.sobreIdentidad('identidades.aprobar', sub, a),
      ejecutar: async (sub, motivo, actor) => (this.idp.rechazarAlta(sub, motivo, actor), { mensaje: 'Alta rechazada.', ir: '/admin/identidades' }),
    },
    'aprobar-solicitud': {
      tipoRef: 'solicitud',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaSolicitud(id, true),
      autorizado: (id, a) => {
        const s = this.seg.solicitud(id);
        return !!s && this.seg.puedeDecidir(a, s);
      },
      ejecutar: async (id, motivo, actor) => (this.seg.aprobarSolicitud(id, motivo, actor), { mensaje: 'Solicitud aprobada: el acceso ya está vigente.', ir: '/admin/solicitudes' }),
    },
    'rechazar-solicitud': {
      tipoRef: 'solicitud',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaSolicitud(id, false),
      autorizado: (id, a) => {
        const s = this.seg.solicitud(id);
        return !!s && this.seg.puedeDecidir(a, s);
      },
      ejecutar: async (id, motivo, actor) => (this.seg.rechazarSolicitud(id, motivo, actor), { mensaje: 'Solicitud rechazada. Se avisó a quien la pidió.', ir: '/admin/solicitudes' }),
    },
    'cancelar-solicitud': {
      tipoRef: 'solicitud',
      vista: (id) => {
        const s = this.seg.solicitud(id);
        const perfil = s ? this.seg.perfil(s.perfil) : undefined;
        if (!s || !perfil || s.estado !== 'pendiente') return null;
        return { titulo: 'Cancelar tu solicitud de acceso', descripcion: `Perfil ${perfil.nombre} en ${this.idp.cliente(perfil.app)?.nombre ?? perfil.app}, ámbito ${s.ambito}.`, objeto: { titulo: perfil.nombre, subtitulo: s.ambito, datos: [['Solicitud', s.id], ['Pedida', fechaHora(s.creada)], ['Justificación', s.justificacion]] }, consecuencias: ['La solicitud deja de estar pendiente y nadie podrá aprobarla.', 'Si luego lo necesitas, puedes pedirla otra vez.'], motivo: false, confirmar: 'Cancelar solicitud', tono: 'aviso', icono: 'x', migas: [{ t: 'Solicitar acceso', url: '/solicitudes' }, { t: 'Cancelar' }], volver: '/solicitudes' };
      },
      autorizado: (id, a) => {
        const s = this.seg.solicitud(id);
        return !!s && s.estado === 'pendiente' && (s.solicitante === a || s.sub === a);
      },
      ejecutar: async (id, _m, actor) => (this.seg.cancelarSolicitud(id, actor), { mensaje: 'Solicitud cancelada.', ir: '/solicitudes' }),
    },
    'dar-acceso': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorAcceso>(id, 'acceso');
        const p = b ? this.persona(b.sub) : null;
        const perfil = b ? this.seg.perfil(b.perfil) : undefined;
        if (!b || !p || !perfil) return null;
        return { titulo: `Dar acceso a ${p.i.nombre}`, descripcion: `Perfil ${perfil.nombre} en ${this.idp.cliente(perfil.app)?.nombre ?? 'Consola del SSO'}, ámbito ${b.ambito}.`, objeto: p.objeto, consecuencias: ['El aplicativo aparecerá en su lanzador.', 'No cambia su credencial: el permiso se lee en cada acción.', ...(perfil.privilegiado ? ['Es un perfil del sistema de seguridad: se le exigirá aplicación autenticadora (RQ-AUT-03).'] : [])], motivo: false, confirmar: 'Dar acceso', tono: 'primario', icono: 'llave', migas: [...p.migas, { t: 'Dar acceso' }], volver: p.volver };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorAcceso>(id, 'acceso');
        const i = b ? this.idp.identidad(b.sub) : undefined;
        const perfil = b ? this.seg.perfil(b.perfil) : undefined;
        if (!b || !i || !perfil || !this.seg.puede(a, 'accesos.asignar', i)) return false;
        const c = this.seg.contexto(a);
        if (c.rol === 'organizador') return this.seg.delegable(c.delegacion, perfil.id) && b.ambito === c.unidad;
        if (perfil.privilegiado) return c.rol === 'oficial';
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorAcceso>(id, 'acceso')!;
        this.seg.asignar(b.sub, b.perfil, b.ambito, actor);
        this.borradores.borrar(id);
        return { mensaje: 'Acceso otorgado.', ir: `/admin/identidades/${this.refs.de('identidad', b.sub)}` };
      },
    },
    'quitar-acceso': {
      tipoRef: 'asignacion',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const a = this.seg.asignacion(id);
        const p = a ? this.persona(a.sub) : null;
        const perfil = a ? this.seg.perfil(a.perfil) : undefined;
        if (!a || !p || !perfil) return null;
        return { titulo: `Quitar un acceso a ${p.i.nombre}`, descripcion: `Perfil ${perfil.nombre} en ${a.ambito}.`, objeto: p.objeto, consecuencias: ['Su siguiente acción en ese aplicativo se niega, aunque su credencial siga vigente (RQ-AUT-10).', 'Queda en la bitácora con tu nombre.'], motivo: true, confirmar: 'Quitar acceso', tono: 'peligro', icono: 'prohibido', migas: [...p.migas, { t: 'Quitar acceso' }], volver: p.volver };
      },
      autorizado: (id, actorSub) => {
        const a = this.seg.asignacion(id);
        const i = a ? this.idp.identidad(a.sub) : undefined;
        const perfil = a ? this.seg.perfil(a.perfil) : undefined;
        if (!a || !i || !perfil || !this.seg.puede(actorSub, 'accesos.asignar', i)) return false;
        const c = this.seg.contexto(actorSub);
        if (c.rol === 'organizador') return this.seg.delegable(c.delegacion, perfil.id) && a.ambito === c.unidad;
        if (perfil.privilegiado) return c.rol === 'oficial';
        return true;
      },
      ejecutar: async (id, _m, actor) => {
        const a = this.seg.asignacion(id)!;
        this.seg.quitar(id, actor);
        return { mensaje: 'Acceso retirado.', ir: `/admin/identidades/${this.refs.de('identidad', a.sub)}` };
      },
    },
    delegar: {
      tipoRef: 'borrador',
      permiso: 'delegaciones',
      vista: (id) => {
        const b = this.borradores.leer<BorradorDelegacion>(id, 'delegacion');
        const p = b ? this.persona(b.sub) : null;
        if (!b || !p) return null;
        const puede = (Object.keys(b.permisos) as (keyof PermisosDelegados)[]).filter((k) => b.permisos[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
        return {
          titulo: `Nombrar responsable de accesos a ${p.i.nombre}`,
          descripcion: `Podrá administrar las cuentas de ${b.unidad} hasta el ${fecha(b.hasta)}, con estos límites.`,
          objeto: { ...p.objeto, datos: [['Unidad', b.unidad], ['Tipos que administra', b.tipos.map(nombreTipo).join(', ')], ['Puede', puede.join(', ') || 'Solo ver'], ...b.apps.map((x) => {
            const elegidos = (b.perfiles ?? []).filter((pid) => this.seg.perfil(pid)?.app === x).map((pid) => this.seg.perfil(pid)?.nombre ?? pid);
            return [`Perfiles de ${this.idp.cliente(x)?.nombre ?? x}`, elegidos.length ? elegidos.join(', ') : 'Todos los no privilegiados'] as [string, string];
          }), ...(b.apps.length ? [] : [['Aplicativos que puede dar', 'Ninguno'] as [string, string]])] },
          consecuencias: ['No podrá desbloquear cuentas, reactivar, cambiar políticas ni nombrar a otros responsables de accesos.', 'No podrá tocar cuentas privilegiadas ni de otras unidades.', 'Todo lo que haga queda en la bitácora como responsable de accesos de la unidad.'],
          motivo: false,
          confirmar: 'Nombrar responsable de accesos',
          tono: 'primario',
          icono: 'red',
          migas: [...p.migas, { t: 'Administración delegada' }],
          volver: p.volver,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorDelegacion>(id, 'delegacion');
        const i = b ? this.idp.identidad(b.sub) : undefined;
        return !!b && !!i && this.seg.puede(a, 'delegaciones', i) && !esExternoTipo(i.tipo);
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorDelegacion>(id, 'delegacion')!;
        this.seg.delegar(b, actor);
        this.borradores.borrar(id);
        return { mensaje: `Listo: ${this.idp.identidad(b.sub)?.nombre ?? 'la persona'} ya es responsable de accesos de ${b.unidad}.`, ir: volverSeguro(b.volver) ?? `/admin/identidades/${this.refs.de('identidad', b.sub)}` };
      },
    },
    'guardar-unidad': {
      tipoRef: 'borrador',
      permiso: 'unidades',
      vista: (id) => {
        const b = this.borradores.leer<BorradorUnidad>(id, 'unidad');
        if (!b) return null;
        const previa = b.id ? this.seg.unidadPorId(b.id) : undefined;
        return {
          titulo: previa ? `Guardar los cambios de ${previa.nombre}` : `Crear la unidad ${b.nombre}`,
          descripcion: previa ? 'Revisa los datos antes de guardar.' : 'Desde que la crees, podrás registrar personas en ella, nombrar a su responsable de accesos y usarla como ámbito de los accesos.',
          objeto: { titulo: b.nombre, subtitulo: nombreTipoUnidad(b.tipo), datos: [['Tipo', nombreTipoUnidad(b.tipo)], ['Abreviatura', b.abreviatura || '—'], ['Depende de', b.padre || 'De ninguna (independiente)'], ['Código', b.codigo.toUpperCase()], ['Ubicación', ubicacionTexto(b) || '—']] },
          consecuencias: previa ? ['Las personas y accesos de la unidad no cambian.', 'El cambio queda en la bitácora con el antes y el después.'] : ['Aparecerá en las listas de unidades, ámbitos y grupos de todo el sistema.', 'Aún no tendrá personas ni organizador: el siguiente paso es nombrarlo.', 'Queda en la bitácora.'],
          motivo: false,
          confirmar: previa ? 'Guardar cambios' : 'Crear unidad',
          tono: 'primario',
          icono: 'edificio',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Unidades', url: '/admin/unidades' }, { t: previa ? previa.nombre : 'Nueva' }],
          volver: '/admin/unidades',
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'unidades'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorUnidad>(id, 'unidad')!;
        if (this.seg.unidades().some((u) => u.id !== b.id && u.nombre.toLowerCase() === b.nombre.trim().toLowerCase())) throw new Error('Ya existe una unidad con ese nombre.');
        const u = this.seg.guardarUnidad(b, actor);
        this.borradores.borrar(id);
        return { mensaje: b.id ? 'Unidad actualizada.' : `Se creó ${u.nombre}. Ahora puedes nombrar a su responsable de accesos.`, ir: '/admin/unidades' };
      },
    },
    'alternar-unidad': {
      tipoRef: 'unidad',
      permiso: 'unidades',
      vista: (id) => {
        const u = this.seg.unidadPorId(id);
        if (!u) return null;
        const des = u.estado === 'activa';
        const uso = this.seg.usoDe(u.nombre);
        return {
          titulo: `${des ? 'Desactivar' : 'Volver a activar'} ${u.nombre}`,
          descripcion: des ? 'La unidad deja de aparecer para registrar personas, dar accesos o nombrar responsables de accesos.' : 'La unidad vuelve a aparecer en las listas.',
          objeto: { titulo: u.nombre, subtitulo: nombreTipoUnidad(u.tipo), datos: [['Personas', String(uso.personas)], ['Accesos con este ámbito', String(uso.accesos)], ['Organizadores', String(uso.organizadores.length)], ['Unidades que le pertenecen', String(uso.hijas)]] },
          consecuencias: des ? ['Las personas no pierden su cuenta ni sus accesos: muévelas o dales de baja aparte si corresponde.', 'No se borra nada; se puede volver a activar.', 'Queda en la bitácora con el motivo.'] : ['Se podrá usar de nuevo en todo el sistema.'],
          motivo: true,
          confirmar: des ? 'Desactivar unidad' : 'Activar unidad',
          tono: des ? 'aviso' : 'primario',
          icono: 'edificio',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Unidades', url: '/admin/unidades' }, { t: u.nombre }],
          volver: '/admin/unidades',
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'unidades'),
      ejecutar: async (id, m, actor) => (this.seg.alternarUnidad(id, m, actor), { mensaje: 'Estado de la unidad actualizado.', ir: '/admin/unidades' }),
    },
    'dar-accesos': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorAccesos>(id, 'accesos');
        const ps = (b?.perfiles ?? []).map((x) => this.seg.perfil(x)).filter((x): x is NonNullable<typeof x> => !!x);
        if (!b || !ps.length || ps.length !== b.perfiles.length) return null;
        const actor = this.idp.personaActual()?.sub ?? '';
        const porPerfil = ps.map((p) => this.seg.revisarDestinos(p.id, b.subs, b.ambito, actor));
        const estadoDe = (k: number) => (porPerfil.some((r) => r[k]?.estado === 'dar') ? 'dar' : porPerfil.some((r) => r[k]?.estado === 'no') ? 'no' : 'ya');
        const estados = b.subs.map((_, k) => estadoDe(k));
        const dar = estados.filter((x) => x === 'dar').length;
        const accesos = porPerfil.reduce((n, r) => n + r.filter((x) => x.estado === 'dar').length, 0);
        const appDe = (clientId: string) => this.idp.cliente(clientId)?.nombre ?? 'Consola del SSO';
        const apps = [...new Set(ps.map((p) => appDe(p.app)))];
        const y = (l: string[]) => l.join(', ').replace(/, (?=[^,]*$)/, ' y ');
        const nombres = y(ps.map((p) => p.nombre));
        const varios = ps.length > 1;
        const persona = this.idp.identidad(b.subs[0])?.nombre ?? 'la persona';
        const quien = b.modo === 'grupo' && b.grupo ? `${b.grupo.tipos.map(nombreTipo).join(', ') || 'Todos los tipos'} · ${b.grupo.unidades.join(', ') || 'todas las unidades'}` : b.modo === 'una' ? persona : `${b.subs.length} personas elegidas`;
        return {
          titulo: b.modo === 'una' ? `Dar ${varios ? `${ps.length} perfiles` : ps[0].nombre} a ${persona}` : `Dar ${varios ? `${ps.length} perfiles` : ps[0].nombre} a ${dar} ${dar === 1 ? 'persona' : 'personas'}`,
          descripcion: `${apps.length === 1 ? 'Aplicativo' : 'Aplicativos'} ${y(apps)}. Todo queda en la bitácora, persona por persona.`,
          objeto: {
            titulo: varios ? nombres : `${apps[0]} · ${ps[0].nombre}`,
            subtitulo: varios ? `En ${y(apps)}` : ps[0].descripcion,
            datos: [
              ['A quién', quien],
              ...(varios ? ([['Perfiles', apps.length === 1 ? nombres : ps.map((p) => `${p.nombre} (${appDe(p.app)})`).join(', ')]] as [string, string][]) : []),
              ['Recibirán acceso', String(dar)],
              ...(varios ? ([['Accesos en total', String(accesos)]] as [string, string][]) : []),
              [varios ? 'Ya los tenían (se omiten)' : 'Ya lo tenían (se omiten)', String(estados.filter((x) => x === 'ya').length)],
              ['No pueden recibirlo', String(estados.filter((x) => x === 'no').length)],
              ['Ámbito', b.ambito === 'propia' ? (b.modo === 'una' ? ambitoDe(this.idp.identidad(b.subs[0])?.unidad ?? '') || 'Su unidad' : 'La unidad de cada persona') : b.ambito],
              ['Vence', b.hasta ? fecha(b.hasta) : 'Sin fecha de fin'],
              ['Motivo', b.motivo],
            ],
          },
          consecuencias: [
            ...(this.seg.choqueEntre(b.perfiles) ? [`No se puede guardar: no se pueden dar juntos ${this.seg.textoCombinacion(this.seg.choqueEntre(b.perfiles)!)}`] : []),
            apps.length === 1 ? 'El aplicativo aparecerá en su lanzador la próxima vez que entren.' : 'Los aplicativos aparecerán en su lanzador la próxima vez que entren.',
            ...(b.grupo?.automatica ? [`Quien se registre después en este grupo ${varios ? 'los recibirá solos' : 'lo recibirá solo'}, sin que nadie lo haga a mano.`] : []),
            ...(b.hasta ? [`El ${fecha(b.hasta)} el acceso deja de valer solo. Antes, se puede renovar.`] : []),
            'Si te equivocas, puedes quitarlo a todos de una vez desde Accesos.',
          ],
          motivo: false,
          confirmar: b.modo === 'una' ? (varios ? 'Dar accesos' : 'Dar acceso') : `Dar acceso a ${dar}`,
          tono: 'primario',
          icono: 'llave',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Dar acceso', url: '/admin/accesos/dar' }, { t: 'Confirmar' }],
          volver: volverSeguro(b.volverA) ?? (b.ficha && b.persona ? `/admin/accesos/dar?modo=una&persona=${b.persona}` : '/admin/accesos/dar'),
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorAccesos>(id, 'accesos');
        const c = this.seg.contexto(a);
        if (!b || !b.perfiles?.length || !c.permisos.has('accesos.asignar')) return false;
        return b.perfiles.every((x) => {
          const p = this.seg.perfil(x);
          return !!p && !p.privilegiado && (c.rol !== 'organizador' || this.seg.delegable(c.delegacion, p.id));
        });
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorAccesos>(id, 'accesos')!;
        const r = this.seg.darVariosAccesos(b, actor);
        this.borradores.borrar(id);
        const varios = b.perfiles.length > 1;
        const reglas = r.reglas.length ? ` (${r.reglas.length === 1 ? 'grupo' : 'grupos'} ${r.reglas.join(', ')})` : '';
        return {
          mensaje: b.ficha && b.modo === 'una' ? `Listo: ${this.idp.identidad(b.subs[0])?.nombre ?? 'la persona'} ya tiene ${varios ? `${r.dados === 1 ? 'el acceso nuevo' : `los ${r.dados} accesos nuevos`}` : 'el acceso'}.` : `Se dio acceso a ${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}${varios ? `: ${r.dados} accesos en total` : ''}${reglas}.`,
          ir: b.ficha ?? '/admin/accesos',
        };
      },
    },
    'renovar-acceso': {
      tipoRef: 'borrador',
      permiso: 'accesos.asignar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorRenovacion>(id, 'renovacion');
        const a = b ? this.seg.asignacion(b.aid) : undefined;
        const p = a ? this.persona(a.sub) : null;
        const perfil = a ? this.seg.perfil(a.perfil) : undefined;
        if (!b || !a || !p || !perfil) return null;
        return {
          titulo: `Renovar el acceso de ${p.i.nombre}`,
          descripcion: `Perfil ${perfil.nombre} en ${a.ambito}.`,
          objeto: { ...p.objeto, datos: [['Perfil', perfil.nombre], ['Ámbito', a.ambito], ['Vencía', a.hasta ? fecha(a.hasta) : 'Sin fecha de fin'], ['Vencerá', b.hasta ? fecha(b.hasta) : 'Sin fecha de fin']] },
          consecuencias: ['La persona sigue con el acceso sin cortes.', 'Queda en la bitácora con el antes, el después y el motivo.'],
          motivo: true,
          confirmar: 'Renovar acceso',
          tono: 'primario',
          icono: 'reloj',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Accesos', url: '/admin/accesos' }, { t: 'Renovar' }],
          volver: '/admin/accesos',
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorRenovacion>(id, 'renovacion');
        const x = b ? this.seg.asignacion(b.aid) : undefined;
        const i = x ? this.idp.identidad(x.sub) : undefined;
        if (!x || !i || !this.seg.puede(a, 'accesos.asignar', i)) return false;
        const c = this.seg.contexto(a);
        if (c.rol === 'organizador') return this.seg.delegable(c.delegacion, x.perfil) && x.ambito === c.unidad;
        return !this.seg.perfil(x.perfil)?.privilegiado || c.rol === 'oficial';
      },
      ejecutar: async (id, m, actor) => {
        const b = this.borradores.leer<BorradorRenovacion>(id, 'renovacion')!;
        this.seg.renovarAcceso(b.aid, b.hasta, m, actor);
        this.borradores.borrar(id);
        return { mensaje: 'Acceso renovado.', ir: '/admin/accesos' };
      },
    },
    'retirar-regla': {
      tipoRef: 'regla',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaRegla(id, false),
      autorizado: (id, a) => this.puedeRegla(id, a),
      ejecutar: async (id, m, actor) => {
        const cargo = !!this.seg.regla(id)?.cargos?.length;
        this.seg.retirarRegla(id, false, m, actor);
        return cargo ? { mensaje: 'El perfil ya no llega por el cargo. Quienes lo tenían lo conservan.', ir: '/admin/accesos/automaticos' } : { mensaje: 'El acceso al grupo ya no llega a los nuevos. Quienes lo tenían lo conservan.', ir: '/admin/accesos/automaticos' };
      },
    },
    'retirar-regla-quitar': {
      tipoRef: 'regla',
      permiso: 'accesos.asignar',
      vista: (id) => this.vistaRegla(id, true),
      autorizado: (id, a) => this.puedeRegla(id, a),
      ejecutar: async (id, m, actor) => {
        const cargo = !!this.seg.regla(id)?.cargos?.length;
        const n = this.seg.retirarRegla(id, true, m, actor);
        return { mensaje: `${cargo ? 'El perfil ya no llega por el cargo' : 'Se retiró el acceso al grupo'} y se quitó a ${n} ${n === 1 ? 'persona' : 'personas'}.`, ir: '/admin/accesos/automaticos' };
      },
    },
    'retirar-restriccion': {
      tipoRef: 'restriccion',
      permiso: 'restricciones',
      vista: (id) => {
        const r = this.seg.restricciones().find((x) => x.id === id);
        if (!r || r.estado !== 'vigente') return null;
        const [a, b] = r.perfiles.map((p) => this.seg.perfil(p)?.nombre ?? p);
        return {
          titulo: `Retirar la combinación prohibida ${r.id}`,
          descripcion: `Desde ahora se podrá tener a la vez ${a} y ${b}.`,
          objeto: { titulo: `${a} + ${b}`, subtitulo: `Creada por ${r.creadaPor} el ${fecha(r.creada)}`, datos: [['Motivo original', r.motivo]] },
          consecuencias: ['Nadie pierde ni gana accesos en este momento.', 'Desde ahora se podrán dar esos dos perfiles a la misma persona, por cualquier vía.', 'Queda registrado en la bitácora con tu motivo.'],
          motivo: true,
          confirmar: 'Retirar la regla',
          tono: 'aviso',
          icono: 'prohibido',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Combinaciones prohibidas', url: '/admin/restricciones' }, { t: r.id }],
          volver: '/admin/restricciones',
        };
      },
      autorizado: (_id, a) => this.seg.contexto(a).permisos.has('restricciones'),
      ejecutar: async (id, m, actor) => (this.seg.retirarRestriccion(id, m, actor), { mensaje: 'Se retiró la combinación prohibida.', ir: '/admin/restricciones' }),
    },
    'iniciar-revision': {
      tipoRef: 'borrador',
      permiso: 'revisiones',
      vista: (id) => {
        const b = this.borradores.leer<BorradorRevision>(id, 'revision');
        if (!b) return null;
        const yo = this.idp.personaActual()?.sub ?? '';
        const items = this.seg.planRevision(b.unidades, b.apps, yo);
        const responsables = new Set(items.map((x) => x.revisor)).size;
        const appsTxt = b.apps.length ? b.apps.map((x) => this.idp.cliente(x)?.nombre ?? 'Consola del SSO').join(', ') : 'Todos';
        return {
          titulo: `Abrir la revisión ${b.nombre}`,
          descripcion: `${items.length} accesos a cargo de ${responsables} ${responsables === 1 ? 'responsable' : 'responsables'}. Plazo: ${b.dias} días.`,
          objeto: { titulo: b.nombre, subtitulo: 'Revisión periódica de accesos', datos: [['Unidades', b.unidades.join(', ') || 'Todas'], ['Aplicativos', appsTxt], ['Accesos por revisar', String(items.length)], ['Responsables', String(responsables)], ['Plazo', fecha(this.reloj.ahora() + b.dias * 86_400_000)], ['Si nadie responde', b.siNoResponde === 'quitar' ? 'Se quita el acceso' : 'Se mantiene (queda como no revisado)']] },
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
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Por aprobar' }, { t: 'Revisión periódica', url: '/admin/revisiones' }, { t: 'Nueva', url: '/admin/revisiones/nueva' }, { t: 'Confirmar' }],
          volver: '/admin/revisiones/nueva',
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'revisiones'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorRevision>(id, 'revision')!;
        const r = this.seg.iniciarRevision(b, actor);
        this.borradores.borrar(id);
        return { mensaje: `Revisión ${r.id} abierta: ${r.items.length} accesos por revisar. Se avisó a cada responsable.`, ir: `/admin/revisiones/${this.refs.de('revision', r.id)}` };
      },
    },
    'enviar-revision': {
      tipoRef: 'borrador',
      permiso: 'revisiones.revisar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorDecisiones>(id, 'decisiones');
        const r = b ? this.seg.revision(b.rv) : undefined;
        if (!b || !r) return null;
        const vals = Object.values(b.decisiones);
        const quitar = vals.filter((v) => v === 'quitar').length;
        const mantener = vals.length - quitar;
        const yo = this.idp.personaActual()?.sub ?? '';
        const quedan = r.items.filter((it) => it.revisor === yo && this.seg.estadoItem(it) === 'pendiente').length - vals.length;
        const nombres = Object.entries(b.decisiones)
          .filter(([, v]) => v === 'quitar')
          .map(([aid]) => r.items.find((it) => it.aid === aid))
          .map((it) => (it ? `${this.idp.identidad(it.sub)?.nombre ?? it.sub} · ${this.seg.perfil(it.perfil)?.nombre ?? it.perfil}` : ''))
          .filter(Boolean);
        return {
          titulo: `Enviar tus decisiones de ${r.id}`,
          descripcion: `${r.nombre}. Mantienes ${mantener} y quitas ${quitar}.`,
          objeto: { titulo: r.nombre, subtitulo: `${r.id} · plazo ${fecha(r.limite)}`, datos: [['Se mantienen', String(mantener)], ['Se quitan', String(quitar)], ['Te quedarán por revisar', String(Math.max(0, quedan))], ...(nombres.length ? ([['A quién se le quita', nombres.slice(0, 6).join('; ') + (nombres.length > 6 ? ` y ${nombres.length - 6} más` : '')]] as [string, string][]) : [])] },
          consecuencias: [
            ...(quitar ? [`Se quita el acceso a ${quitar} ${quitar === 1 ? 'persona' : 'personas'} en cuanto confirmes. Su siguiente acción en el aplicativo se niega.`] : []),
            ...(mantener ? ['Lo que mantienes queda anotado como revisado por ti, con fecha.'] : []),
            ...(quedan > 0 ? [`Te quedan ${quedan} por revisar: puedes seguir después.`] : []),
            'Queda en la bitácora.',
          ],
          motivo: false,
          confirmar: 'Enviar decisiones',
          tono: quitar ? 'peligro' : 'primario',
          icono: 'escudo-check',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Por aprobar' }, { t: 'Revisión periódica', url: '/admin/revisiones' }, { t: r.id, url: `/admin/revisiones/${this.refs.de('revision', r.id)}` }, { t: 'Confirmar' }],
          volver: `/admin/revisiones/${this.refs.de('revision', r.id)}`,
        };
      },
      autorizado: (id, a) => {
        const b = this.borradores.leer<BorradorDecisiones>(id, 'decisiones');
        const r = b ? this.seg.revision(b.rv) : undefined;
        if (!b || !r || r.estado !== 'abierta' || !this.seg.puede(a, 'revisiones.revisar')) return false;
        const aids = Object.keys(b.decisiones);
        return aids.length > 0 && aids.every((aid) => r.items.some((it) => it.aid === aid && it.revisor === a && it.sub !== a));
      },
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorDecisiones>(id, 'decisiones')!;
        const r = this.seg.decidirRevision(b.rv, b.decisiones, actor);
        this.borradores.borrar(id);
        return { mensaje: `Listo: mantienes ${r.mantener} y quitas ${r.quitar}.`, ir: `/admin/revisiones/${this.refs.de('revision', b.rv)}` };
      },
    },
    'cerrar-revision': {
      tipoRef: 'revision',
      permiso: 'revisiones',
      vista: (id) => {
        const r = this.seg.revision(id);
        if (!r || r.estado !== 'abierta') return null;
        const est = r.items.map((it) => this.seg.estadoItem(it));
        const pend = est.filter((e) => e === 'pendiente').length;
        const quitar = r.siNoResponde === 'quitar';
        return {
          titulo: `Cerrar la revisión ${r.id}`,
          descripcion: `${r.nombre}. ${pend ? `Faltan ${pend} por revisar.` : 'Todo está revisado.'}`,
          objeto: { titulo: r.nombre, subtitulo: `Abierta por ${r.creadaPor} el ${fecha(r.creada)} · plazo ${fecha(r.limite)}`, datos: [['Se mantienen', String(est.filter((e) => e === 'mantener').length)], ['Se quitaron', String(est.filter((e) => e === 'quitar').length)], ['Sin revisar', String(pend)], ['Si nadie responde', quitar ? 'Se quita el acceso' : 'Se mantiene']] },
          consecuencias: [
            ...(pend ? [quitar ? `Se quita el acceso de los ${pend} que nadie revisó, cada uno con su registro en la bitácora.` : `Los ${pend} que nadie revisó se mantienen y quedan anotados como no revisados en el resultado.`] : []),
            'Ya nadie podrá cambiar las decisiones.',
            'El resultado queda como evidencia para auditoría.',
          ],
          motivo: true,
          confirmar: pend && quitar ? `Cerrar y quitar ${pend}` : 'Cerrar revisión',
          tono: pend && quitar ? 'peligro' : 'aviso',
          icono: 'escudo-check',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Por aprobar' }, { t: 'Revisión periódica', url: '/admin/revisiones' }, { t: r.id, url: `/admin/revisiones/${this.refs.de('revision', r.id)}` }, { t: 'Cerrar' }],
          volver: `/admin/revisiones/${this.refs.de('revision', r.id)}`,
        };
      },
      autorizado: (id, a) => this.seg.puede(a, 'revisiones') && this.seg.revision(id)?.estado === 'abierta',
      ejecutar: async (id, m, actor) => {
        const r = this.seg.cerrarRevision(id, m, actor);
        return { mensaje: `Revisión cerrada.${r.sinRespuesta ? ` ${r.sinRespuesta} sin revisar ${r.quitados ? 'se quitaron' : 'se mantienen'}.` : ''}`, ir: `/admin/revisiones/${this.refs.de('revision', id)}` };
      },
    },
    'revocar-delegacion': {
      tipoRef: 'delegacion',
      permiso: 'delegaciones',
      vista: (id) => {
        const d = this.seg.delegacion(id);
        const p = d ? this.persona(d.sub) : null;
        if (!d || !p || d.estado !== 'vigente') return null;
        return { titulo: `Quitar a ${p.i.nombre} como responsable de accesos`, descripcion: `Deja de registrar personas y dar accesos en ${d.unidad} en cuanto confirmes.`, objeto: p.objeto, consecuencias: ['Las cuentas que creó siguen activas.', 'Su historial de acciones se conserva en la bitácora.'], motivo: true, confirmar: 'Revocar', tono: 'peligro', icono: 'prohibido', migas: [...p.migas, { t: 'Revocar delegación' }], volver: p.volver };
      },
      autorizado: (id, a) => {
        const d = this.seg.delegacion(id);
        const i = d ? this.idp.identidad(d.sub) : undefined;
        return !!d && !!i && this.seg.puede(a, 'delegaciones', i);
      },
      ejecutar: async (id, motivo, actor) => {
        const d = this.seg.delegacion(id)!;
        this.seg.revocarDelegacion(id, motivo, actor);
        return { mensaje: 'Delegación revocada.', ir: `/admin/identidades/${this.refs.de('identidad', d.sub)}` };
      },
    },
    'publicar-politica': {
      tipoRef: 'borrador',
      permiso: 'politicas.publicar',
      vista: (id) => {
        const b = this.borradores.leer<BorradorPolitica>(id, 'politica');
        if (!b) return null;
        const actual = this.idp.politica(b.politica.tipo);
        const nueva: Politica = { ...b.politica, version: actual.version + 1, publicada: 0, autor: '' };
        const dif = diferencias(actual, nueva);
        const imp = this.idp.impacto(b.politica.tipo, b.politica);
        return {
          titulo: `Publicar la versión ${actual.version + 1} de ${nombreTipo(b.politica.tipo)}`,
          descripcion: `Rige desde que confirmes. La versión ${actual.version} se conserva en el historial.`,
          objeto: { titulo: nombreTipo(b.politica.tipo), subtitulo: `${imp.personasActivas} personas activas · ${imp.sesionesAbiertas} sesiones abiertas`, datos: dif.map((d) => [d.campo, `${d.antes} → ${d.despues}`] as [string, string]).concat([['Sustento', b.politica.sustento]]) },
          consecuencias: [...imp.lineas, ...(b.cerrarSesiones ? ['Se cerrarán las sesiones abiertas de este tipo de usuario.'] : [])],
          motivo: false,
          confirmar: 'Publicar versión',
          tono: 'primario',
          icono: 'ajustes',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Políticas', url: '/admin/politicas' }, { t: nombreTipo(b.politica.tipo), url: `/admin/politicas/${this.refs.de('politica', b.politica.tipo)}` }, { t: 'Publicar' }],
          volver: `/admin/politicas/${this.refs.de('politica', b.politica.tipo)}`,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'politicas.publicar'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorPolitica>(id, 'politica')!;
        const r = this.idp.publicarPolitica(b.politica, actor, b.cerrarSesiones);
        if (!r.ok) throw new Error(r.mensaje);
        this.borradores.borrar(id);
        return { mensaje: r.mensaje, ir: `/admin/politicas/${this.refs.de('politica', b.politica.tipo)}` };
      },
    },
    'guardar-aplicativo': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const c = this.borradores.leer<BorradorAplicativo>(id, 'cliente');
        if (!c) return null;
        const existe = !!this.idp.cliente(c.clientId);
        return {
          titulo: existe ? `Guardar cambios en ${c.nombre}` : `Registrar ${c.nombre}`,
          descripcion: 'Aplicativo cliente OIDC del PAE: flujo de código con PKCE obligatorio (S256) y sin pantalla de consentimiento.',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.clientId,
            datos: [
              ['Tipo', c.tipo === 'spa' ? 'Web (cliente público)' : 'Móvil (cliente público)'],
              ['Direcciones de retorno', c.uris.join(' · ')],
              ['Retorno al salir', c.urisSalida.join(' · ') || '—'],
              ['Estado', c.estado === 'activo' ? 'Activo' : 'Inactivo'],
              ...(c.responsable ? [['Unidad responsable', c.responsable] as [string, string]] : []),
              ...(c.estructura?.length ? [['Estructura', `${c.estructura.length} módulos · ${c.estructura.reduce((n, m) => n + m.opciones.length, 0)} opciones · ${rutasDe(c.estructura).length} acciones`] as [string, string]] : []),
              ...(c.perfilesNuevos?.length ? [['Perfiles', c.perfilesNuevos.map((p) => `${p.nombre} (${p.permisos.length})`).join(', ')] as [string, string]] : []),
              ...(c.perfiles?.length ? [['Perfiles', c.perfiles.join(', ')] as [string, string]] : []),
            ],
          },
          consecuencias: [
            'Solo se aceptan las direcciones de retorno registradas, comparadas de forma exacta.',
            'El aplicativo valida la credencial con el JWKS: no necesita secreto.',
            ...(c.estructura?.length ? [`Queda con ${c.estructura.length} módulos y ${c.perfilesNuevos?.length ?? 0} perfiles con sus permisos: listo para usar.`] : []),
            ...(c.perfilesNuevos?.length || c.perfiles?.length ? ['Después, en Usuarios, das estos perfiles a cada persona y el aplicativo aparece en su inicio.'] : []),
          ],
          motivo: false,
          confirmar: existe ? 'Guardar cambios' : 'Registrar aplicativo',
          tono: 'primario',
          icono: 'capas',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre }, { t: 'Confirmar' }],
          volver: existe ? `/admin/aplicativos/${this.refs.de('cliente', c.clientId)}/editar` : `/admin/aplicativos/nuevo?borrador=${id}`,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const { perfiles, tiposPerfil, estructura, perfilesNuevos, ...c } = this.borradores.leer<BorradorAplicativo>(id, 'cliente')!;
        const existia = !!this.idp.cliente(c.clientId);
        this.idp.guardarCliente(c, actor);
        if (estructura?.length) this.seg.guardarEstructura(c.clientId, estructura, [`estructura inicial con ${estructura.length} módulos y ${rutasDe(estructura).length} acciones`], actor);
        for (const p of perfilesNuevos ?? []) this.seg.guardarPerfil({ app: c.clientId, nombre: p.nombre, descripcion: `Perfil de ${p.nombre.toLowerCase()} en el aplicativo.`, tipos: p.tipos, permisos: p.permisos }, actor);
        if (perfiles?.length) this.seg.agregarPerfiles(c.clientId, perfiles, tiposPerfil ?? ['personal_pae']);
        this.borradores.borrar(id);
        const ref = this.refs.de('cliente', c.clientId);
        if (existia) return { mensaje: 'Aplicativo actualizado.', ir: `/admin/aplicativos/${ref}` };
        return estructura?.length ? { mensaje: 'Aplicativo registrado y listo para usar.', ir: `/admin/aplicativos/${ref}` } : { mensaje: 'Aplicativo registrado. Ahora arma su estructura.', ir: `/admin/aplicativos/${ref}?pestana=estructura` };
      },
    },
    'guardar-estructura': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const b = this.borradores.leer<BorradorEstructura>(id, 'estructura');
        const c = b && this.idp.cliente(b.app);
        if (!b || !c) return null;
        const ref = this.refs.de('cliente', c.clientId);
        const opciones = b.modulos.reduce((n, m) => n + m.opciones.length, 0);
        const validas = new Set(rutasDe(b.modulos));
        const pierden = this.seg.catalogo().filter((p) => p.app === b.app && (p.permisos ?? []).some((r) => !validas.has(r)));
        return {
          titulo: `Guardar la estructura de ${c.nombre}`,
          descripcion: `${b.cambios.length} ${b.cambios.length === 1 ? 'cambio' : 'cambios'} en módulos, opciones y acciones.`,
          objeto: { titulo: c.nombre, subtitulo: c.clientId, datos: [['Módulos', String(b.modulos.length)], ['Opciones', String(opciones)], ['Acciones', String(validas.size)]] },
          consecuencias: [...b.cambios.slice(0, 8).map((x) => x.charAt(0).toUpperCase() + x.slice(1) + '.'), ...(b.cambios.length > 8 ? [`Y ${b.cambios.length - 8} cambios más.`] : []), ...(pierden.length ? [`Se quitan las acciones eliminadas de: ${pierden.map((p) => p.nombre).join(', ')}.`] : []), 'Las acciones desactivadas se niegan desde la siguiente consulta del aplicativo.'],
          motivo: false,
          confirmar: 'Guardar estructura',
          tono: 'primario',
          icono: 'arbol',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre, url: `/admin/aplicativos/${ref}` }, { t: 'Confirmar' }],
          volver: `/admin/aplicativos/${ref}?pestana=estructura`,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorEstructura>(id, 'estructura')!;
        this.seg.guardarEstructura(b.app, b.modulos, b.cambios, actor);
        this.edicion.descartarEstructura(b.app);
        this.borradores.borrar(id);
        return { mensaje: 'Estructura guardada.', ir: `/admin/aplicativos/${this.refs.de('cliente', b.app)}?pestana=estructura` };
      },
    },
    'guardar-perfil': {
      tipoRef: 'borrador',
      permiso: 'aplicativos',
      vista: (id) => {
        const b = this.borradores.leer<BorradorPerfil>(id, 'perfil');
        const c = b && this.idp.cliente(b.app);
        if (!b || !c) return null;
        const ref = this.refs.de('cliente', c.clientId);
        const antes = b.id ? this.seg.perfil(b.id) : undefined;
        const previos = new Set(antes?.permisos ?? []);
        const mas = b.permisos.filter((r) => !previos.has(r));
        const menos = [...previos].filter((r) => !b.permisos.includes(r));
        const nombreRuta = (r: string) => this.seg.recurso(b.app, r).texto;
        const personas = b.id ? new Set(this.seg.estado().asignaciones.filter((a) => a.perfil === b.id).map((a) => a.sub)).size : 0;
        const lista = (rs: string[]) => rs.slice(0, 4).map(nombreRuta).join('; ') + (rs.length > 4 ? ` y ${rs.length - 4} más` : '');
        return {
          titulo: b.id ? `Guardar el perfil ${b.nombre}` : `Crear el perfil ${b.nombre}`,
          descripcion: `Perfil de ${c.nombre}.`,
          objeto: { titulo: b.nombre, subtitulo: c.nombre, datos: [['Tipos de usuario', b.tipos.map(nombreTipo).join(', ')], ['Permisos', String(b.permisos.length)], ...(b.id ? [['Personas con este perfil', String(personas)] as [string, string]] : [])] },
          consecuencias: [...(mas.length ? [`Gana ${mas.length}: ${lista(mas)}.`] : []), ...(menos.length ? [`Pierde ${menos.length}: ${lista(menos)}.`] : []), ...(b.id && personas ? [`Aplica de inmediato a ${personas} ${personas === 1 ? 'persona' : 'personas'}, sin volver a ingresar.`] : []), ...(!b.id ? ['Nadie lo tiene todavía. Después se lo das a las personas con Dar este perfil.'] : [])],
          motivo: false,
          confirmar: b.id ? 'Guardar perfil' : 'Crear perfil',
          tono: 'primario',
          icono: 'credencial',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre, url: `/admin/aplicativos/${ref}` }, { t: 'Confirmar' }],
          volver: `/admin/aplicativos/${ref}?pestana=perfiles`,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const b = this.borradores.leer<BorradorPerfil>(id, 'perfil')!;
        const pid = this.seg.guardarPerfil(b, actor);
        this.edicion.fijarPerfil(b.app, null);
        this.borradores.borrar(id);
        return { mensaje: b.id ? 'Perfil guardado.' : 'Perfil creado. Ya puedes darlo a las personas.', ir: `/admin/aplicativos/${this.refs.de('cliente', b.app)}?pestana=perfiles&perfil=${this.refs.de('perfil', pid)}` };
      },
    },
    'alternar-aplicativo': {
      tipoRef: 'cliente',
      permiso: 'aplicativos',
      vista: (id) => {
        const c = this.idp.cliente(id);
        if (!c) return null;
        const baja = c.estado === 'activo';
        const personas = new Set(this.seg.personasCon(id).map((a) => a.sub)).size;
        const conexiones = this.idp.cuentas().filter((x) => x.aplicativo === id && x.estado === 'activa');
        const pedidos = this.seg.solicitudes().filter((s) => s.estado === 'pendiente' && this.seg.perfil(s.perfil)?.app === id).length;
        const url = `/admin/aplicativos/${this.refs.de('cliente', id)}`;
        return {
          titulo: baja ? `Dar de baja ${c.nombre}` : `Activar ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.clientId,
            datos: [
              ['Personas con acceso', String(personas)],
              ['Perfiles', String(this.seg.catalogo().filter((p) => p.app === id).length)],
              ...(conexiones.length ? [['Conexiones', conexiones.map((x) => x.nombre).join(', ')] as [string, string]] : []),
              ...(pedidos ? [['Solicitudes por decidir', String(pedidos)] as [string, string]] : []),
              ...(!baja && c.baja ? [['De baja desde', fecha(c.baja)] as [string, string]] : []),
            ],
          },
          consecuencias: baja
            ? [
                personas ? `${personas === 1 ? '1 persona deja' : `${personas} personas dejan`} de poder entrar. Sus accesos no se borran.` : 'Nadie podrá entrar.',
                'No se podrán agregar módulos, perfiles ni accesos. Sí se podrá cambiar su nombre y sus datos.',
                ...(conexiones.length ? ['Sus conexiones con otros sistemas dejan de funcionar.'] : []),
                'Puedes volver a activarlo cuando quieras.',
              ]
            : [personas ? `${personas === 1 ? '1 persona vuelve' : `${personas} personas vuelven`} a entrar con los accesos que tenían.` : 'Ya se podrá entrar.', 'Se pueden agregar módulos, perfiles y accesos otra vez.'],
          motivo: false,
          confirmar: baja ? 'Dar de baja' : 'Activar',
          tono: baja ? 'peligro' : 'primario',
          icono: 'capas',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: c.nombre, url }, { t: baja ? 'Dar de baja' : 'Activar' }],
          volver: url,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'aplicativos'),
      ejecutar: async (id, _m, actor) => {
        const c = this.idp.cliente(id)!;
        const desde = c.baja;
        const baja = c.estado === 'activo';
        this.idp.alternarCliente(id, actor);
        if (baja) {
          this.edicion.descartarEstructura(id);
          this.edicion.fijarPerfil(id, null);
        } else if (desde) {
          // Quienes se registraron mientras estaba de baja reciben ahora lo que les toca por su grupo o cargo.
          for (const i of this.idp.identidades()) if (i.estado === 'activa' && i.creado >= desde) this.seg.aplicarReglas(i.sub, actor, id);
        }
        return { mensaje: baja ? `${c.nombre} quedó de baja.` : `${c.nombre} está activo otra vez.`, ir: `/admin/aplicativos/${this.refs.de('cliente', id)}` };
      },
    },
    'guardar-conexion': {
      tipoRef: 'borrador',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.borradores.leer<DatosConexion>(id, 'conexion');
        if (!c) return null;
        const antes = c.id ? this.idp.conexion(c.id) : undefined;
        const url = antes ? `/admin/aplicativos/conexiones/${this.refs.de('cuenta', antes.id)}` : '/admin/aplicativos/conexiones/nueva';
        const app = this.idp.nombreApp(c.aplicativo);
        return {
          titulo: antes ? `Guardar ${c.nombre}` : `Crear la conexión ${c.nombre}`,
          descripcion: '',
          objeto: {
            titulo: c.nombre,
            subtitulo: c.uso,
            datos: [
              ['Aplicativo', app],
              ['Se conecta a', c.destino],
              ['Datos', c.datos.join(', ')],
              ['Permiso', c.envia ? 'Lee y envía' : 'Solo lee'],
              ...(c.url ? [['Dirección', c.url] as [string, string]] : []),
              ['Clave', `${c.conClave ? 'La que escribiste' : antes ? 'La misma' : 'La crea el SSO'} · se cambia cada ${c.rotarDias} días`],
            ],
          },
          consecuencias: [
            `${app} podrá ${c.envia ? 'leer y enviar' : 'leer'} ${c.datos.join(', ').toLowerCase()} ${c.envia ? 'en' : 'de'} ${c.destino}. Nada más.`,
            antes ? 'Si cambiaste a qué se conecta, vuelve a probarla.' : 'La clave se guarda y nadie la ve.',
            ...(antes ? [] : ['Queda activa. Después pruébala desde su tarjeta.']),
          ],
          motivo: false,
          confirmar: antes ? 'Guardar' : 'Crear conexión',
          tono: 'primario',
          icono: 'servidor',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Conexiones', url: CONEXIONES }, { t: antes ? antes.nombre : 'Nueva', url }, { t: 'Confirmar' }],
          volver: `${url}?b=${id}`,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'cuentas'),
      ejecutar: async (id, _m, actor) => {
        const d = this.borradores.leer<DatosConexion>(id, 'conexion')!;
        const c = await this.idp.guardarConexion(d, actor, this.idp.clavesPorGuardar.get(id));
        this.idp.clavesPorGuardar.delete(id);
        this.borradores.borrar(id);
        return { mensaje: d.id ? `Se guardó ${c.nombre}.` : `Se creó ${c.nombre}. Pruébala para saber si responde.`, ir: CONEXIONES };
      },
    },
    'rotar-secreto': {
      tipoRef: 'cuenta',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.idp.conexion(id);
        if (!c || c.claveDada) return null;
        return {
          titulo: `Cambiar la clave de ${c.nombre}`,
          descripcion: '',
          objeto: { titulo: c.nombre, subtitulo: `Se conecta a ${c.destino ?? c.nombre}`, datos: [['Último cambio', fecha(c.ultimaRotacion)], ['Se cambia', `cada ${c.rotarDias} días`]] },
          consecuencias: ['La clave actual deja de servir.', 'La nueva se crea sola y nadie la ve.', `Vence el ${fecha(this.reloj.ahora() + c.rotarDias * DIA)}.`],
          motivo: false,
          confirmar: 'Cambiar clave',
          tono: 'primario',
          icono: 'refrescar',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Conexiones', url: CONEXIONES }, { t: 'Cambiar clave' }],
          volver: CONEXIONES,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'cuentas'),
      ejecutar: async (id, _m, actor) => {
        await this.idp.rotarSecreto(id, actor);
        // Con el secreto nuevo se prueba de una vez, para no dejarla sin saber si responde.
        const r = this.idp.conexion(id)!.estado === 'activa' ? await this.idp.probarConexion(id, actor) : null;
        return { mensaje: !r ? 'Clave cambiada.' : r.ok ? 'Clave cambiada. La conexión responde bien.' : `Clave cambiada, pero la conexión falla. ${r.detalle}`, ir: CONEXIONES };
      },
    },
    'alternar-cuenta': {
      tipoRef: 'cuenta',
      permiso: 'cuentas',
      vista: (id) => {
        const c = this.idp.conexion(id);
        if (!c) return null;
        const quitar = c.estado === 'activa';
        const app = this.idp.nombreApp(c.aplicativo);
        const destino = c.destino ?? c.nombre;
        return {
          titulo: `${quitar ? 'Desactivar' : 'Activar'} ${c.nombre}`,
          descripcion: '',
          objeto: { titulo: c.nombre, subtitulo: c.uso, datos: [['Aplicativo', app], ['Se conecta a', destino], ['Datos', (c.datos ?? []).join(', ') || '—']] },
          consecuencias: quitar
            ? [`${app} deja de ${c.envia ? 'enviar datos a' : 'recibir datos de'} ${destino}. Lo que ya recibió no se borra.`, `Las personas siguen entrando a ${app} como siempre.`, 'Puedes volver a activarla cuando quieras.']
            : [`${app} vuelve a ${c.envia ? 'enviar datos a' : 'recibir datos de'} ${destino}.`, 'Se prueba al activarla, para saber si responde.'],
          motivo: false,
          confirmar: quitar ? 'Desactivar' : 'Activar',
          tono: quitar ? 'peligro' : 'primario',
          icono: 'servidor',
          migas: [{ t: 'Administración', url: '/admin' }, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Conexiones', url: CONEXIONES }, { t: quitar ? 'Desactivar' : 'Activar' }],
          volver: CONEXIONES,
        };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'cuentas'),
      ejecutar: async (id, _m, actor) => {
        this.idp.alternarCuenta(id, actor);
        const c = this.idp.conexion(id)!;
        if (c.estado !== 'activa') return { mensaje: `${c.nombre} quedó desactivada.`, ir: CONEXIONES };
        const r = await this.idp.probarConexion(id, actor);
        return { mensaje: r.ok ? `${c.nombre} está activa y responde bien.` : `${c.nombre} está activa, pero falla. ${r.detalle}`, ir: CONEXIONES };
      },
    },
    'anular-sesion': {
      tipoRef: 'sesion',
      permiso: 'sesiones',
      vista: (sid) => {
        const s = this.idp.sesion(sid);
        const i = s ? this.idp.identidad(s.sub) : undefined;
        if (!s || !i || s.estado !== 'activa' || s.anulacionPendiente) return null;
        return { titulo: `Anular la sesión de ${i.nombre}`, descripcion: `Dispositivo: ${s.dispositivo} · ${s.ip}.`, objeto: { titulo: i.nombre, subtitulo: `${nombreTipo(i.tipo)} · ${i.unidad}`, datos: [['Inició', fechaHora(s.inicio)], ['Última actividad', fechaHora(s.ultimaActividad)], ['Aplicativos', s.clientes.map((c) => this.idp.cliente(c)?.nombre ?? c).join(', ') || 'Ninguno']] }, consecuencias: s.sinSenal ? ['El dispositivo está sin señal: la credencial sigue valiendo hasta que recupere la conexión (RQ-AUT-09).', 'La anulación queda pendiente y se aplica al reconectar.'] : ['La sesión se cierra en este momento y se avisa a sus aplicativos.', 'Sus otras sesiones no se tocan.'], motivo: true, confirmar: 'Anular sesión', tono: 'peligro', icono: 'prohibido', migas: [{ t: 'Administración', url: '/admin' }, { t: 'Sesiones activas', url: '/admin/sesiones' }, { t: 'Anular' }], volver: '/admin/sesiones' };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'sesiones'),
      ejecutar: async (sid, motivo, actor) => (this.idp.anularSesion(sid, motivo, actor), { mensaje: 'Sesión anulada.', ir: '/admin/sesiones' }),
    },
    reconectar: {
      tipoRef: 'sesion',
      permiso: 'sesiones',
      vista: (sid) => {
        const s = this.idp.sesion(sid);
        const i = s ? this.idp.identidad(s.sub) : undefined;
        if (!s || !i || !s.anulacionPendiente) return null;
        return { titulo: 'Simular que el dispositivo recupera la señal', descripcion: `${s.dispositivo} de ${i.nombre} vuelve a tener conexión.`, objeto: { titulo: i.nombre, subtitulo: s.dispositivo, datos: [['Anulación pendiente', s.motivoFin ?? '—']] }, consecuencias: ['La anulación surte efecto y la credencial deja de ser aceptada.', 'La bitácora registra el efecto.'], motivo: false, confirmar: 'Simular reconexión', tono: 'primario', icono: 'refrescar', migas: [{ t: 'Administración', url: '/admin' }, { t: 'Sesiones activas', url: '/admin/sesiones' }, { t: 'Reconexión' }], volver: '/admin/sesiones' };
      },
      autorizado: (_id, a) => this.seg.puede(a, 'sesiones'),
      ejecutar: async (sid, _m, actor) => (this.idp.simularReconexion(sid, actor), { mensaje: 'La anulación se aplicó al reconectar.', ir: '/admin/sesiones' }),
    },
    'cerrar-mi-sesion': {
      tipoRef: 'sesion',
      vista: (sid) => {
        const s = this.idp.sesion(sid);
        if (!s || s.estado !== 'activa') return null;
        return { titulo: 'Cerrar tu sesión en otro dispositivo', descripcion: `${s.dispositivo} · ${s.ip}`, objeto: { titulo: s.dispositivo, subtitulo: `Desde ${fechaHora(s.inicio)}`, datos: [['Última actividad', fechaHora(s.ultimaActividad)], ['Aplicativos', s.clientes.map((c) => this.idp.cliente(c)?.nombre ?? c).join(', ') || 'Ninguno']] }, consecuencias: ['Esa sesión se cierra en este momento.', 'Si no la reconoces, cambia tu contraseña después.'], motivo: false, confirmar: 'Cerrar esa sesión', tono: 'peligro', icono: 'salir', migas: [{ t: 'Mi cuenta', url: '/cuenta' }, { t: 'Cerrar sesión' }], volver: '/cuenta' };
      },
      autorizado: (sid, a) => this.idp.sesion(sid)?.sub === a && this.idp.sid() !== sid,
      ejecutar: async (sid, _m, actor) => (this.idp.anularSesion(sid, 'La persona la cerró desde su cuenta', actor), { mensaje: 'Sesión cerrada.', ir: '/cuenta' }),
    },
  };

  private vistaSolicitud(id: string, aprobar: boolean): VistaConfirmacion | null {
    const s = this.seg.solicitud(id);
    const p = s ? this.persona(s.sub) : null;
    const perfil = s ? this.seg.perfil(s.perfil) : undefined;
    if (!s || !p || !perfil || s.estado !== 'pendiente') return null;
    const app = this.idp.cliente(perfil.app)?.nombre ?? 'Consola del SSO';
    const quien = s.solicitante === s.sub ? 'La misma persona' : (this.idp.identidad(s.solicitante)?.nombre ?? '—');
    return {
      titulo: aprobar ? `Aprobar el acceso de ${p.i.nombre}` : `Rechazar la solicitud de ${p.i.nombre}`,
      descripcion: `Perfil ${perfil.nombre} en ${app}, ámbito ${s.ambito}.`,
      objeto: { ...p.objeto, datos: [['Solicitud', s.id], ['Pedida por', quien], ['Fecha', fechaHora(s.creada)], ['Justificación', s.justificacion]] },
      consecuencias: aprobar
        ? ['Se le da el perfil en este momento y aparece en su lanzador.', 'Quien la pidió y la persona reciben un aviso.', ...(perfil.privilegiado ? ['Es un perfil del sistema de seguridad: se le exigirá aplicación autenticadora.'] : [])]
        : ['No se le da el acceso.', 'Quien la pidió recibe el motivo.'],
      motivo: !aprobar,
      confirmar: aprobar ? 'Aprobar y dar acceso' : 'Rechazar solicitud',
      tono: aprobar ? 'primario' : 'peligro',
      icono: aprobar ? 'usuario-check' : 'prohibido',
      migas: [{ t: 'Administración', url: '/admin' }, { t: 'Solicitudes de acceso', url: '/admin/solicitudes' }, { t: aprobar ? 'Aprobar' : 'Rechazar' }],
      volver: '/admin/solicitudes',
    };
  }

  private avisarAprobadores(n: number, actor: Actor): void {
    this.seg.avisarEvento('alta_pendiente', this.seg.aprobadores(), n === 1 ? 'Un alta espera tu aprobación' : `${n} altas esperan tu aprobación`, `Las pidió ${actor.nombre}${actor.comoOrganizador ? ` (responsable de accesos de ${actor.comoOrganizador})` : ''}.`, 'info', '/admin/identidades');
  }

  def(accion: string): DefAccion | undefined {
    return this.defs[accion];
  }

  /** Atajo para armar la URL de confirmación con la referencia opaca. */
  url(accion: string, id: string, zona: 'admin' | 'cuenta' = 'admin'): string {
    const d = this.defs[accion];
    return `/${zona}/confirmar/${accion}/${this.refs.de(d?.tipoRef ?? 'borrador', id)}`;
  }

  ahora(): number {
    return this.reloj.ahora();
  }
}

/** Motivo para mostrar en un selector de personas cuando la cuenta no está activa; null si lo está. */
export function cuentaNoActiva(i: { estado: string }): string | null {
  if (i.estado === 'suspendida') return 'Su cuenta está suspendida.';
  if (i.estado === 'pendiente') return 'Su cuenta aún no está aprobada.';
  if (i.estado === 'baja') return 'Su cuenta está dada de baja.';
  return null;
}

export function estadoTexto(i: { bloqueada: boolean; estado: string }): string {
  if (i.bloqueada) return 'Bloqueada';
  return ({ activa: 'Activa', pendiente: 'Por aprobar', suspendida: 'Suspendida', baja: 'De baja' } as Record<string, string>)[i.estado] ?? i.estado;
}

export function estadoTono(i: { bloqueada: boolean; estado: string }): 'ok' | 'aviso' | 'peligro' | 'neutra' | 'info' {
  if (i.bloqueada) return 'peligro';
  return ({ activa: 'ok', pendiente: 'info', suspendida: 'aviso', baja: 'neutra' } as Record<string, 'ok' | 'aviso' | 'peligro' | 'neutra' | 'info'>)[i.estado] ?? 'neutra';
}

function esExternoTipo(t: TipoUsuarioId): boolean {
  return t === 'miembro_cgc' || t === 'proveedor';
}
