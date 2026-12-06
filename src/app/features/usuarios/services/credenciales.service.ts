import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { PARAMETROS } from '@core/config/sistema.config';
import { tokenAleatorio } from '@core/cripto/aleatorio.util';
import { hex } from '@core/cripto/codificacion.util';
import { hashClave, sha256 } from '@core/cripto/hash.util';
import { IdpStore } from '@core/estado/idp.store';
import { BuzonService } from '@core/externos/buzon.service';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { sesionesAnuladas } from '@features/sesiones/utils/sesion.util';
import { enmascararCorreo } from '@shared/utils/enmascarar.util';
import { EstadoClave } from '../models/estado-clave.model';
import { Identidad } from '../models/identidad.model';
import { sujetoDe } from '../utils/sujeto.util';
import { ConsultaUsuariosService } from './consulta-usuarios.service';
import { TiposUsuarioService } from './tipos-usuario.service';

@Injectable({ providedIn: 'root' })
export class CredencialesService {
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly idpStore = inject(IdpStore);
  private readonly buzonService = inject(BuzonService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly notificacionesService = inject(NotificacionesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  estadoClave(i: Identidad): EstadoClave {
    if (this.politicasService.viaIngreso(i) === 'directorio') return { tipo: 'red' };
    if (i.claveHash && i.debeCambiarClave)
      return {
        tipo: (i.claveTemporalVence ?? 0) > this.relojService.ahora() ? 'temporal' : 'temporal_vencida',
        vence: i.claveTemporalVence,
      };
    if (i.claveHash) return { tipo: 'creada', cambiada: i.claveCambiada };
    const enlaces = this.idpStore.valor().enlaces.filter((e) => e.sub === i.sub && !e.usado);
    const ultimo = enlaces.sort((a, b) => b.vence - a.vence)[0];
    const origen = ultimo?.tipo === 'activar' || !ultimo ? 'activar' : 'reinicio';
    if (ultimo && ultimo.vence > this.relojService.ahora()) return { tipo: 'pendiente', origen, vence: ultimo.vence };
    return { tipo: 'vencida', origen, vence: ultimo?.vence };
  }

  modoClave(i: Identidad): 'red' | 'documento' | 'enlace' {
    if (this.politicasService.viaIngreso(i) === 'directorio') return 'red';
    return this.politicasService.politica(i.tipo).primeraClave === 'documento' && !!i.numeroDocumento ? 'documento' : 'enlace';
  }

  private async claveTemporal(id: Identidad): Promise<number> {
    const claveHash = await hashClave(id.numeroDocumento!);
    const vence = this.relojService.ahora() + PARAMETROS.claveTemporalHoras * 60 * MIN;
    this.idpStore.mutar((e) => {
      for (const x of e.enlaces) if (x.sub === id.sub && !x.usado) x.usado = true;
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.debeCambiarClave = true;
      x.claveTemporalVence = vence;
    });
    return vence;
  }

  async enviarBienvenida(id: Identidad): Promise<void> {
    const ahora = this.relojService.ahora();
    const correo = id.correo;
    const d = id;
    const pol = this.politicasService.politica(d.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio) {
      this.buzonService.enviar({
        para: correo,
        asunto: 'Bienvenida al SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nYa tienes acceso al SGI-PAE. Ingresa con tu usuario y contraseña de red.`,
      });
    } else if (this.modoClave(id) === 'documento') {
      await this.claveTemporal(id);
      this.buzonService.enviar({
        para: correo,
        asunto: 'Tu cuenta del SGI-PAE está lista',
        cuerpo: `Hola, ${id.nombre}.\n\nSe creó tu cuenta del SGI-PAE (${this.tiposUsuarioService.nombre(d.tipo)}). Ingresa con tu usuario ${id.usuario} y, como primera contraseña, tu número de documento. Al ingresar te pediremos cambiarla.\n\nEsa contraseña temporal vence en ${PARAMETROS.claveTemporalHoras} horas. Nadie del equipo te pedirá tu contraseña.`,
      });
    } else {
      const token = tokenAleatorio(32);
      const hash = hex(await sha256(token));
      this.idpStore.mutar((e) => {
        for (const x of e.enlaces) if (x.sub === id.sub && !x.usado) x.usado = true;
        e.enlaces.push({ hash, sub: id.sub, tipo: 'activar', vence: ahora + PARAMETROS.enlaceActivarHoras * 60 * MIN, usado: false });
      });
      this.buzonService.enviar({
        para: correo,
        asunto: 'Activa tu cuenta del SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nSe creó tu cuenta del SGI-PAE (${this.tiposUsuarioService.nombre(d.tipo)}). Para activarla, crea tu contraseña con el enlace. Vence en ${PARAMETROS.enlaceActivarHoras} horas y sirve una sola vez.`,
        enlace: `/sso/restablecer?t=${token}`,
      });
    }
  }

  // El administrador nunca ve ni escribe la contraseña de otra persona.
  async reiniciarClave(sub: string, motivo: string, actor: Actor, desbloquear: boolean): Promise<void> {
    const id = this.consultaUsuariosService.identidad(sub);
    if (!id || id.estado !== 'activa') throw new Error('Solo se reinicia la contraseña de una cuenta activa.');
    if (this.politicasService.viaIngreso(id) === 'directorio')
      throw new Error('Ingresa con su cuenta de red: esa contraseña la cambia la mesa de ayuda de la UTI.');
    const documento = this.modoClave(id) === 'documento';
    const token = tokenAleatorio(32);
    const hash = hex(await sha256(token));
    const ahora = this.relojService.ahora();
    const estabaBloqueada = id.bloqueada;
    if (documento) await this.claveTemporal(id);
    this.idpStore.mutar((e) => {
      for (const x of e.enlaces) if (x.sub === sub && !x.usado) x.usado = true;
      if (!documento)
        e.enlaces.push({
          hash,
          sub,
          tipo: 'recuperar',
          vence: ahora + PARAMETROS.enlaceActivarHoras * 60 * MIN,
          usado: false,
          origen: 'admin',
        });
      const x = e.identidades.find((i) => i.sub === sub)!;
      if (!documento) {
        x.claveHash = undefined;
        x.debeCambiarClave = undefined;
        x.claveTemporalVence = undefined;
      }
      if (desbloquear && x.bloqueada) {
        x.bloqueada = false;
        x.bloqueadaEn = undefined;
      }
      if (!x.bloqueada) x.fallidos = 0;
    });
    const n = this.sesionesService.anularTodas(sub, `Contraseña reiniciada: ${motivo}`, actor);
    const como = documento
      ? `volvió a ser su número de documento, como contraseña temporal que debe cambiar al ingresar (vence en ${PARAMETROS.claveTemporalHoras} h)`
      : `se envió un enlace de un solo uso a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceActivarHoras} h)`;
    this.bitacoraService.registrarAdmin(
      'reinicio_clave',
      actor,
      `Reinició la contraseña: la anterior dejó de servir y ${como}. Motivo: ${motivo}.${sesionesAnuladas(n)}`,
      sujetoDe(id),
    );
    if (desbloquear && estabaBloqueada)
      this.bitacoraService.registrarAdmin('desbloqueo', actor, `Cuenta desbloqueada al reiniciar la contraseña. Motivo: ${motivo}.`, {
        ...sujetoDe(id),
        antes: 'bloqueada',
        despues: 'desbloqueada',
      });
    if (documento) {
      this.buzonService.enviar({
        para: id.correo,
        asunto: 'Se reinició tu contraseña del SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu contraseña a tu pedido. Ingresa con tu número de documento como contraseña temporal: al ingresar te pediremos crear una nueva. Vence en ${PARAMETROS.claveTemporalHoras} horas.\n\nSi no lo pediste, avisa al oficial de seguridad.`,
      });
      this.notificacionesService.avisar(sub, 'Se reinició tu contraseña', 'Ingresa con tu número de documento y crea una nueva.', 'aviso');
      return;
    }
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Crea tu contraseña nueva del SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu contraseña a tu pedido. La anterior ya no sirve. Crea la nueva con el enlace: vence en ${PARAMETROS.enlaceActivarHoras} horas y sirve una sola vez.\n\nNadie del equipo conoce tu contraseña ni te la pedirá. Si no lo pediste, avisa al oficial de seguridad.`,
      enlace: `/sso/restablecer?t=${token}`,
    });
    this.notificacionesService.avisar(sub, 'Se reinició tu contraseña', 'Revisa tu correo: llegó el enlace para crear la nueva.', 'aviso');
  }

  async reenviarActivacion(sub: string, actor: Actor): Promise<void> {
    const id = this.consultaUsuariosService.identidad(sub);
    if (!id || id.estado !== 'activa' || id.claveHash || this.politicasService.viaIngreso(id) === 'directorio')
      throw new Error('Esta cuenta no está esperando su activación.');
    await this.enviarBienvenida(id);
    this.bitacoraService.registrarAdmin(
      'alta',
      actor,
      `Reenvió el enlace de activación a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceActivarHoras} h). El enlace anterior dejó de servir.`,
      sujetoDe(id),
    );
  }

  reiniciarFactor(sub: string, motivo: string, actor: Actor): void {
    const id = this.consultaUsuariosService.identidad(sub);
    if (!id || !id.totp) throw new Error('Esta persona no tiene una aplicación autenticadora registrada.');
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === sub)!;
      x.totp = undefined;
      x.totpUltimoPaso = undefined;
    });
    const n = this.sesionesService.anularTodas(sub, `Doble factor reiniciado: ${motivo}`, actor);
    this.bitacoraService.registrarAdmin(
      'reinicio_factor',
      actor,
      `Reinició la aplicación autenticadora: la anterior deja de servir y al ingresar registrará la nueva. Motivo: ${motivo}.${sesionesAnuladas(n)}`,
      sujetoDe(id),
    );
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Registra de nuevo tu aplicación autenticadora',
      cuerpo: `Hola, ${id.nombre}.\n\nSe reinició tu doble factor. Los códigos de tu celular anterior ya no sirven. La próxima vez que ingreses te pediremos registrar la aplicación en tu celular nuevo. Si no lo pediste, avisa al oficial de seguridad.`,
    });
  }
}
