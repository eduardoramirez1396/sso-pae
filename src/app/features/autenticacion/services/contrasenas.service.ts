import { inject, Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL, PARAMETROS, RUTA_SISTEMAS } from '@core/config/sistema.config';
import { tokenAleatorio } from '@core/cripto/aleatorio.util';
import { hex } from '@core/cripto/codificacion.util';
import { hashClave, sha256, verificarClave } from '@core/cripto/hash.util';
import { IdpStore } from '@core/estado/idp.store';
import { BuzonService } from '@core/externos/buzon.service';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { dispositivoActual } from '@features/sesiones/utils/sesion.util';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { enmascarar, enmascararCorreo } from '@shared/utils/enmascarar.util';
import { AperturaSesionService } from './apertura-sesion.service';
import { IntentosFallidosService } from './intentos-fallidos.service';
import { SegundoFactorService } from './segundo-factor.service';

@Injectable({ providedIn: 'root' })
export class ContrasenasService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly politicasService = inject(PoliticasService);
  private readonly buzonService = inject(BuzonService);
  private readonly idpStore = inject(IdpStore);
  private readonly relojService = inject(RelojService);
  private readonly sesionesService = inject(SesionesService);
  private readonly intentosFallidosService = inject(IntentosFallidosService);
  private readonly segundoFactorService = inject(SegundoFactorService);
  private readonly aperturaSesionService = inject(AperturaSesionService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  reglasClave(clave: string, id?: Identidad): { ok: boolean; texto: string }[] {
    const comunes = ['contraseña', 'password', '123456789012', 'qwertyuiopas', 'pae2026pae2026', 'sgipae2026!!'];
    return [
      { ok: clave.length >= PARAMETROS.claveMinima, texto: `Al menos ${PARAMETROS.claveMinima} caracteres` },
      { ok: /[a-záéíóúñ]/i.test(clave) && /\d/.test(clave), texto: 'Letras y números' },
      { ok: !id || !clave.toLowerCase().includes(id.usuario.split('.')[0]), texto: 'No contiene tu nombre de usuario' },
      ...(id?.numeroDocumento
        ? [{ ok: !clave.toUpperCase().includes(id.numeroDocumento), texto: 'No contiene tu número de documento' }]
        : []),
      { ok: !comunes.includes(clave.toLowerCase()), texto: 'No es una contraseña conocida' },
    ];
  }

  async solicitarRecuperacion(identificador: string): Promise<void> {
    const id = this.consultaUsuariosService.porUsuario(identificador);
    if (!id || id.estado !== 'activa') {
      this.bitacoraService.registrar({
        tipo: 'recuperacion',
        actor: '(sin sesión)',
        ip: IP_LOCAL,
        detalle: `Pedido de recuperación para un identificador no habilitado (${enmascarar(identificador.trim())}). No se envió nada.`,
        resultado: 'fallido',
      });
      return;
    }
    const pol = this.politicasService.politica(id.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio && !this.tiposUsuarioService.esExterno(id.tipo)) {
      this.buzonService.enviar({
        para: id.correo,
        asunto: 'Recuperación de acceso al SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nIngresas con tu cuenta de red. Su contraseña la gestiona la mesa de ayuda de la UTI: el SGI-PAE no la guarda ni la puede cambiar.`,
      });
      this.bitacoraService.registrar({
        tipo: 'recuperacion',
        actor: '(sin sesión)',
        sujeto: id.nombre,
        sujetoSub: id.sub,
        unidad: id.unidad,
        ip: IP_LOCAL,
        detalle: 'Ingresa por directorio: se le indicó acudir a la mesa de ayuda.',
        resultado: 'ok',
      });
      return;
    }
    const token = tokenAleatorio(32);
    const hash = hex(await sha256(token));
    this.idpStore.mutar((e) =>
      e.enlaces.push({
        hash,
        sub: id.sub,
        tipo: 'recuperar',
        vence: this.relojService.ahora() + PARAMETROS.enlaceRecuperarMin * MIN,
        usado: false,
        origen: 'persona',
      }),
    );
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Recupera tu acceso al SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nPara crear una contraseña nueva, abre el enlace. Vence en ${PARAMETROS.enlaceRecuperarMin} minutos y sirve una sola vez.\n\nAl ingresar se te pedirá igual tu segundo factor. Si tu cuenta está bloqueada, el desbloqueo lo hace el oficial de seguridad.`,
      enlace: `/sso/restablecer?t=${token}`,
    });
    this.bitacoraService.registrar({
      tipo: 'recuperacion',
      actor: '(sin sesión)',
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      detalle: `Enlace de recuperación enviado a ${enmascararCorreo(id.correo)} (vence en ${PARAMETROS.enlaceRecuperarMin} min).`,
      resultado: 'ok',
    });
  }

  async revisarEnlace(token: string): Promise<{ ok: boolean; tipo?: 'recuperar' | 'activar'; persona?: Identidad }> {
    const hash = hex(await sha256(token));
    const e = this.idpStore.valor().enlaces.find((x) => x.hash === hash);
    if (!e || e.usado || this.relojService.ahora() > e.vence) return { ok: false };
    return { ok: true, tipo: e.tipo, persona: this.consultaUsuariosService.identidad(e.sub) };
  }

  async restablecer(token: string, nueva: string): Promise<{ ok: boolean; mensaje: string }> {
    const hash = hex(await sha256(token));
    const enlace = this.idpStore.valor().enlaces.find((x) => x.hash === hash);
    if (!enlace || enlace.usado || this.relojService.ahora() > enlace.vence)
      return { ok: false, mensaje: 'El enlace no es válido o ya venció. Pide uno nuevo.' };
    const id = this.consultaUsuariosService.identidad(enlace.sub)!;
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña no cumple las reglas.' };
    const claveHash = await hashClave(nueva);
    this.idpStore.mutar((e) => {
      e.enlaces.find((x) => x.hash === hash)!.usado = true;
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = this.relojService.ahora();
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
      if (!x.bloqueada) x.fallidos = 0;
    });
    for (const s of this.idpStore.valor().sesiones.filter((x) => x.sub === id.sub && x.estado === 'activa'))
      this.sesionesService.finalizarSesion(s.sid, 'anulada', 'Cambio de contraseña', { nombre: 'Sistema', sub: '' });
    const activar = enlace.tipo === 'activar';
    if (id.bloqueada) {
      this.bitacoraService.registrar({
        tipo: 'cambio_clave',
        actor: id.nombre,
        actorSub: id.sub,
        sujeto: id.nombre,
        sujetoSub: id.sub,
        unidad: id.unidad,
        ip: IP_LOCAL,
        detalle: 'Creó una contraseña nueva con el enlace. Su cuenta sigue bloqueada hasta que el oficial la desbloquee.',
        resultado: 'ok',
      });
      this.buzonService.enviar({
        para: id.correo,
        asunto: 'Guardaste tu contraseña nueva del SGI-PAE',
        cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña nueva quedó guardada, pero tu cuenta sigue bloqueada. Pide el desbloqueo al oficial de seguridad: ya no necesitas otra contraseña.`,
      });
      return {
        ok: true,
        mensaje:
          'Tu contraseña nueva quedó guardada, pero tu cuenta sigue bloqueada. Pide el desbloqueo al oficial de seguridad: no necesitas otra contraseña.',
      };
    }
    this.bitacoraService.registrar({
      tipo: 'cambio_clave',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      detalle: activar
        ? 'Activó su cuenta y creó su contraseña.'
        : 'Creó una contraseña nueva con el enlace de recuperación. Sus sesiones abiertas se anularon.',
      resultado: 'ok',
    });
    this.buzonService.enviar({
      para: id.correo,
      asunto: activar ? 'Tu cuenta del SGI-PAE está activa' : 'Cambiaste tu contraseña del SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\n${activar ? 'Tu cuenta quedó activa.' : 'Tu contraseña se cambió.'} Si no fuiste tú, avisa al oficial de seguridad.`,
    });
    return {
      ok: true,
      mensaje: activar ? 'Tu cuenta está activa. Ya puedes ingresar.' : 'Listo. Ya puedes ingresar con tu contraseña nueva.',
    };
  }

  async cambiarClave(actual: string, nueva: string): Promise<{ ok: boolean; mensaje: string }> {
    const s = this.sesionesService.sesionActual();
    const id = this.sesionesService.personaActual();
    if (!s || !id) return { ok: false, mensaje: 'Tu sesión ya no está activa.' };
    const pol = this.politicasService.politica(id.tipo);
    if (pol.metodoIngreso === 'directorio' && id.idDirectorio)
      return { ok: false, mensaje: 'Ingresas con tu cuenta de red: la contraseña se cambia con la mesa de ayuda.' };
    if (!id.claveHash || !(await verificarClave(actual, id.claveHash))) {
      const r = this.intentosFallidosService.registrarFallo(id, 'Contraseña actual incorrecta al intentar cambiarla');
      if (r.bloqueada) {
        this.sesionesService.finalizarSesion(s.sid, 'anulada', 'Cuenta bloqueada por intentos fallidos', { nombre: 'Sistema', sub: '' });
        return { ok: false, mensaje: 'Tu cuenta se bloqueó por seguridad.' };
      }
      return { ok: false, mensaje: `La contraseña actual no es correcta. Te quedan ${r.restantes} intentos.` };
    }
    if (actual === nueva) return { ok: false, mensaje: 'La contraseña nueva debe ser distinta de la actual.' };
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña nueva no cumple las reglas.' };
    const claveHash = await hashClave(nueva);
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = this.relojService.ahora();
      x.fallidos = 0;
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
    });
    const otras = this.idpStore.valor().sesiones.filter((x) => x.sub === id.sub && x.estado === 'activa' && x.sid !== s.sid);
    for (const o of otras)
      this.sesionesService.finalizarSesion(o.sid, 'anulada', 'Cambio de contraseña', { nombre: id.nombre, sub: id.sub });
    this.bitacoraService.registrar({
      tipo: 'cambio_clave',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      dispositivo: s.dispositivo,
      detalle: `Cambió su contraseña. ${otras.length ? `Se anularon ${otras.length} sesiones en otros dispositivos.` : 'No tenía otras sesiones abiertas.'}`,
      resultado: 'ok',
    });
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Cambiaste tu contraseña del SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña se cambió desde ${s.dispositivo}. Si no fuiste tú, avisa al oficial de seguridad.`,
    });
    return { ok: true, mensaje: 'Tu contraseña se cambió.' };
  }

  async cambiarClaveInicial(
    txId: string,
    nueva: string,
  ): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string; reiniciar?: boolean }> {
    const tx = this.segundoFactorService.tx(txId);
    const ahora = this.relojService.ahora();
    if (!tx || !tx.cambiarClave || tx.vence < ahora)
      return { ok: false, mensaje: 'Pasó mucho tiempo. Vuelve a ingresar.', reiniciar: true };
    const id = this.consultaUsuariosService.identidad(tx.sub);
    if (!id || id.estado !== 'activa' || id.bloqueada)
      return { ok: false, mensaje: 'Tu cuenta no está disponible. Vuelve a ingresar.', reiniciar: true };
    if (this.reglasClave(nueva, id).some((r) => !r.ok)) return { ok: false, mensaje: 'La contraseña nueva no cumple las reglas.' };
    if (id.claveHash && (await verificarClave(nueva, id.claveHash)))
      return { ok: false, mensaje: 'Debe ser distinta de tu contraseña temporal.' };
    const claveHash = await hashClave(nueva);
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.claveHash = claveHash;
      x.claveCambiada = ahora;
      x.debeCambiarClave = undefined;
      x.claveTemporalVence = undefined;
      x.fallidos = 0;
      e.txs = e.txs.filter((t) => t.id !== txId);
    });
    pestana.borrar('tx');
    this.bitacoraService.registrar({
      tipo: 'cambio_clave',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      dispositivo: dispositivoActual().nombre,
      detalle: 'Cambió su contraseña temporal en su primer ingreso, como pide la política.',
      resultado: 'ok',
    });
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Creaste tu contraseña del SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nTu contraseña temporal ya no sirve: desde ahora ingresas con la que acabas de crear. Si no fuiste tú, avisa al oficial de seguridad.`,
    });
    const r = this.aperturaSesionService.completar(
      this.consultaUsuariosService.identidad(id.sub)!,
      tx.amr ?? ['pwd'],
      tx.via,
      tx.continuar,
    );
    return { ok: true, destino: r.tipo === 'listo' ? r.destino : RUTA_SISTEMAS };
  }
}
