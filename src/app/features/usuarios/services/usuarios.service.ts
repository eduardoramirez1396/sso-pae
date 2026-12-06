import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { uuid } from '@core/cripto/aleatorio.util';
import { IdpStore } from '@core/estado/idp.store';
import { BuzonService } from '@core/externos/buzon.service';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { RelojService } from '@core/tiempo/reloj.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { sesionesAnuladas } from '@features/sesiones/utils/sesion.util';
import { enmascararCorreo } from '@shared/utils/enmascarar.util';
import { CambioCuenta, CuentaPersona } from '../models/cuenta-persona.model';
import { Identidad } from '../models/identidad.model';
import { DatosPersona } from '../models/persona.model';
import { TipoUsuarioId } from '../models/tipo-usuario.model';
import { cambiosCuenta, cambiosPersona } from '../utils/cambios-persona.util';
import { errorCorreoPersonal, errorFoto } from '../utils/contacto.util';
import { camposPersona, problemaPersona } from '../utils/persona.util';
import { sujetoDe } from '../utils/sujeto.util';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { CredencialesService } from './credenciales.service';
import { TiposUsuarioService } from './tipos-usuario.service';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly relojService = inject(RelojService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly idpStore = inject(IdpStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly credencialesService = inject(CredencialesService);
  private readonly notificacionesService = inject(NotificacionesService);
  private readonly sesionesService = inject(SesionesService);
  private readonly buzonService = inject(BuzonService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  async altaIdentidad(
    d: {
      persona: DatosPersona;
      modalidad?: string;
      usuario: string;
      correo: string;
      correoPersonal?: string;
      foto?: string;
      tipo: TipoUsuarioId;
      unidad: string;
      cargo: string;
    },
    actor: Actor,
    pendiente = false,
  ): Promise<{ ok: true; identidad: Identidad } | { ok: false; mensaje: string }> {
    const usuario = d.usuario.trim().toLowerCase();
    const correo = d.correo.trim().toLowerCase();
    // Se valida de nuevo aunque la pantalla ya lo haya hecho: el botón se puede encender desde F12.
    const problema = problemaPersona(d.persona, this.relojService.ahora(), (t, n) => this.consultaUsuariosService.porDocumento(t, n));
    if (problema) return { ok: false, mensaje: problema };
    const persona = camposPersona(d.persona);
    if (!/^[a-z0-9._-]{3,}$/.test(usuario)) return { ok: false, mensaje: 'El usuario solo admite letras, números, punto y guion.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return { ok: false, mensaje: 'El correo no tiene un formato válido.' };
    if (!d.unidad) return { ok: false, mensaje: 'Falta la unidad.' };
    if (!this.tiposUsuarioService.esActivo(d.tipo)) return { ok: false, mensaje: 'Ese tipo de usuario no existe o está desactivado.' };
    if (this.idpStore.valor().identidades.some((i) => i.usuario === usuario || i.correo.toLowerCase() === usuario))
      return { ok: false, mensaje: 'Ese nombre de usuario ya está en uso.' };
    if (this.consultaUsuariosService.duenoCorreo(correo)) return { ok: false, mensaje: 'Ya existe un usuario con ese correo.' };
    const correoPersonal = d.correoPersonal?.trim().toLowerCase() || undefined;
    const errPersonal = errorCorreoPersonal(
      correoPersonal ?? '',
      correo,
      correoPersonal ? this.consultaUsuariosService.duenoCorreo(correoPersonal) : undefined,
    );
    if (errPersonal) return { ok: false, mensaje: `Correo personal: ${errPersonal}` };
    if (errorFoto(d.foto)) return { ok: false, mensaje: errorFoto(d.foto) };
    const ahora = this.relojService.ahora();
    const numero = Math.max(...this.idpStore.valor().identidades.map((i) => Number(i.codigo.slice(1)) || 0)) + 1;
    const id: Identidad = {
      sub: uuid(),
      codigo: `u${numero}`,
      usuario,
      ...persona,
      nombre: persona.nombre!,
      modalidad: d.modalidad || undefined,
      correo,
      correoPersonal,
      foto: d.foto || undefined,
      tipo: d.tipo,
      unidad: d.unidad,
      cargo: d.cargo.trim().replace(/\s+/g, ' '),
      estado: pendiente ? 'pendiente' : 'activa',
      bloqueada: false,
      fallidos: 0,
      factor: null,
      exigeAutenticador: false,
      idDirectorio: this.tiposUsuarioService.esExterno(d.tipo) ? undefined : `ad-${uuid().slice(-8)}`,
      creado: ahora,
      creadoPor: actor.nombre,
      solicitadoPor: pendiente ? actor.sub : undefined,
    };
    this.idpStore.mutar((e) => e.identidades.push(id));
    if (pendiente) {
      this.bitacoraService.registrarAdmin(
        'alta',
        actor,
        `Pidió el alta de ${id.nombre} (${this.tiposUsuarioService.nombre(d.tipo)}, ${d.unidad}). Queda por aprobar: la cuenta no puede ingresar todavía.`,
        { ...sujetoDe(id), despues: 'por aprobar' },
      );
      return { ok: true, identidad: id };
    }
    await this.credencialesService.enviarBienvenida(id);
    this.bitacoraService.registrarAdmin(
      'alta',
      actor,
      `Alta de ${id.nombre} (${this.tiposUsuarioService.nombre(d.tipo)}, ${d.unidad}). Se envió el aviso de activación a ${enmascararCorreo(correo)}.`,
      sujetoDe(id),
    );
    return { ok: true, identidad: id };
  }

  async aprobarAlta(sub: string, actor: Actor): Promise<void> {
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'activa'));
    await this.credencialesService.enviarBienvenida(id);
    this.bitacoraService.registrarAdmin(
      'alta',
      actor,
      `Aprobó el alta de ${id.nombre}. Se envió el aviso de activación a ${enmascararCorreo(id.correo)}.`,
      { ...sujetoDe(id), antes: 'por aprobar', despues: 'activa' },
    );
    if (id.solicitadoPor)
      this.notificacionesService.avisar(id.solicitadoPor, 'Alta aprobada', `${actor.nombre} aprobó la cuenta de ${id.nombre}.`, 'ok');
  }

  rechazarAlta(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => {
      x.estado = 'baja';
      x.rechazada = true;
    });
    this.bitacoraService.registrarAdmin('baja', actor, `Rechazó el alta de ${id.nombre}. Motivo: ${motivo}.`, {
      ...sujetoDe(id),
      antes: 'por aprobar',
      despues: 'rechazada',
    });
    if (id.solicitadoPor)
      this.notificacionesService.avisar(
        id.solicitadoPor,
        'Alta rechazada',
        `${actor.nombre} rechazó la cuenta de ${id.nombre}. Motivo: ${motivo}.`,
        'aviso',
      );
  }

  private cambiarEstado(sub: string, cambio: (x: Identidad) => void): Identidad {
    this.idpStore.mutar((e) => cambio(e.identidades.find((i) => i.sub === sub)!));
    return this.consultaUsuariosService.identidad(sub)!;
  }

  suspender(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'suspendida'));
    const n = this.sesionesService.anularTodas(sub, `Cuenta suspendida: ${motivo}`, actor);
    this.bitacoraService.registrarAdmin('suspension', actor, `Suspendida. Motivo: ${motivo}.${sesionesAnuladas(n)}`, {
      ...sujetoDe(id),
      antes: 'activa',
      despues: 'suspendida',
    });
  }

  reactivar(sub: string, motivo: string, actor: Actor): void {
    const antes = this.consultaUsuariosService.identidad(sub)!.estado;
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'activa'));
    this.bitacoraService.registrarAdmin(
      'reactivacion',
      actor,
      antes === 'baja'
        ? `Volvió a tener cuenta: se reactivó la misma, con su usuario y su historial, sin accesos. Motivo: ${motivo}.`
        : `Reactivada. Motivo: ${motivo}.`,
      { ...sujetoDe(id), antes, despues: 'activa' },
    );
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Tu cuenta del SGI-PAE se reactivó',
      cuerpo: `Hola, ${id.nombre}.\n\nTu cuenta volvió a estar activa.`,
    });
  }

  baja(sub: string, motivo: string, actor: Actor): void {
    const antes = this.consultaUsuariosService.identidad(sub)!.estado;
    const id = this.cambiarEstado(sub, (x) => (x.estado = 'baja'));
    const n = this.sesionesService.anularTodas(sub, `Baja de la cuenta: ${motivo}`, actor);
    this.bitacoraService.registrarAdmin(
      'baja',
      actor,
      `Baja lógica: la cuenta deja de ingresar y se conserva su historial. Motivo: ${motivo}.${sesionesAnuladas(n)}`,
      { ...sujetoDe(id), antes, despues: 'baja' },
    );
  }

  desbloquear(sub: string, motivo: string, actor: Actor): void {
    const id = this.cambiarEstado(sub, (x) => {
      x.bloqueada = false;
      x.fallidos = 0;
      x.bloqueadaEn = undefined;
    });
    this.bitacoraService.registrarAdmin('desbloqueo', actor, `Cuenta desbloqueada. Motivo: ${motivo}.`, {
      ...sujetoDe(id),
      antes: 'bloqueada',
      despues: 'desbloqueada',
    });
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Tu cuenta del SGI-PAE se desbloqueó',
      cuerpo: `Hola, ${id.nombre}.\n\nEl oficial de seguridad desbloqueó tu cuenta. Ya puedes ingresar.`,
    });
    this.notificacionesService.avisar(id.sub, 'Tu cuenta se desbloqueó', `Motivo registrado: ${motivo}.`, 'ok');
  }

  editarPersona(
    sub: string,
    d: { persona: DatosPersona; correo: string; correoPersonal?: string; foto?: string; modalidad?: string },
    motivo: string,
    actor: Actor,
  ): string[] {
    const id = this.consultaUsuariosService.identidad(sub);
    if (!id) throw new Error('La cuenta ya no existe.');
    const problema = problemaPersona(d.persona, this.relojService.ahora(), (t, n) => {
      const x = this.consultaUsuariosService.porDocumento(t, n);
      return x && x.sub !== sub ? x : undefined;
    });
    if (problema) throw new Error(problema);
    const correo = d.correo.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new Error('El correo no tiene un formato válido.');
    if (this.consultaUsuariosService.duenoCorreo(correo, sub)) throw new Error('Ese correo ya lo usa otra persona.');
    const correoPersonal = d.correoPersonal?.trim().toLowerCase() || undefined;
    const errPersonal = errorCorreoPersonal(
      correoPersonal ?? '',
      correo,
      correoPersonal ? this.consultaUsuariosService.duenoCorreo(correoPersonal, sub) : undefined,
    );
    if (errPersonal) throw new Error(`Correo personal: ${errPersonal}`);
    if (errorFoto(d.foto)) throw new Error(errorFoto(d.foto));
    const foto = d.foto || undefined;
    const cambios = cambiosPersona(id, d.persona, correo, d.modalidad, { correoPersonal, foto });
    if (!cambios.length) throw new Error('No cambiaste ningún dato.');
    const antes = id.correo;
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === sub)!;
      Object.assign(
        x,
        { apellidoMaterno: undefined, nacimiento: undefined, celular: undefined, grado: undefined },
        camposPersona(d.persona),
        { correo, correoPersonal, foto, modalidad: d.modalidad || undefined },
      );
    });
    this.bitacoraService.registrarAdmin(
      'datos_persona',
      actor,
      `Corrigió ${cambios.join(', ')}. Motivo: ${motivo}.`,
      sujetoDe(this.consultaUsuariosService.identidad(sub)!),
    );
    if (antes !== correo) {
      // Se avisa también al correo anterior: si el cambio no fue un pedido suyo, lo sabrá.
      this.buzonService.enviar({
        para: antes,
        asunto: 'Cambió el correo de tu cuenta del SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nEl correo de tu cuenta se cambió a ${enmascararCorreo(correo)}. Si no lo pediste, avisa al oficial de seguridad.`,
      });
      this.buzonService.enviar({
        para: correo,
        asunto: 'Este es ahora el correo de tu cuenta del SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nDesde ahora los avisos y los enlaces para crear tu contraseña llegan a este correo.`,
      });
    }
    return cambios;
  }

  moverCuenta(sub: string, d: CuentaPersona, motivo: string, actor: Actor): { cambios: CambioCuenta[]; sesiones: number } {
    const id = this.consultaUsuariosService.identidad(sub);
    if (!id) throw new Error('La cuenta ya no existe.');
    if (id.estado === 'baja') throw new Error('La cuenta está dada de baja.');
    if (d.tipo !== id.tipo && !this.tiposUsuarioService.esActivo(d.tipo))
      throw new Error('Ese tipo de usuario no existe o está desactivado.');
    const unidad = d.unidad.trim();
    if (!unidad) throw new Error('Elige la unidad.');
    const nueva: CuentaPersona = { tipo: d.tipo, unidad, cargo: d.cargo.trim() };
    const cambios = cambiosCuenta(id, nueva, this.tiposUsuarioService.nombre);
    if (!cambios.length) return { cambios, sesiones: 0 };
    this.idpStore.mutar((e) =>
      Object.assign(
        e.identidades.find((i) => i.sub === sub)!,
        nueva,
      ),
    );
    const n =
      id.tipo !== nueva.tipo
        ? this.sesionesService.anularTodas(sub, `Cambió su tipo de usuario a ${this.tiposUsuarioService.nombre(nueva.tipo)}`, actor)
        : 0;
    this.bitacoraService.registrarAdmin(
      'datos_persona',
      actor,
      `Cambió ${cambios.map((c) => `${c.campo} de ${c.antes || 'sin dato'} a ${c.despues || 'sin dato'}`).join(', ')}. Motivo: ${motivo.trim().replace(/\.+$/, '')}.${n ? ` Se anularon ${n} sesiones porque rige otra política.` : ''}`,
      {
        ...sujetoDe(this.consultaUsuariosService.identidad(sub)!),
        antes: cambios.map((c) => c.antes || '—').join(' · '),
        despues: cambios.map((c) => c.despues || '—').join(' · '),
      },
    );
    return { cambios, sesiones: n };
  }

  fijarExigeAutenticador(sub: string, valor: boolean): void {
    this.idpStore.mutar((e) => (e.identidades.find((i) => i.sub === sub)!.exigeAutenticador = valor));
  }
}
