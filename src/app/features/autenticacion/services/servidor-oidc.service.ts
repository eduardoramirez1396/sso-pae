import { inject, Injectable } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AUDIENCIA_API, EMISOR, IP_LOCAL, PARAMETROS } from '@core/config/sistema.config';
import { tokenAleatorio, uuid } from '@core/cripto/aleatorio.util';
import { b64url } from '@core/cripto/codificacion.util';
import { sha256 } from '@core/cripto/hash.util';
import { firmarJwt } from '@core/cripto/jwt.util';
import { IdpStore } from '@core/estado/idp.store';
import { fechaHora } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { exigeFactor } from '@features/politicas/utils/politica.util';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { ResAutorizar, ResToken } from '../models/oidc.model';
import { LlavesFirmaService } from './llaves-firma.service';

@Injectable({ providedIn: 'root' })
export class ServidorOidcService {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly idpStore = inject(IdpStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly llavesFirmaService = inject(LlavesFirmaService);

  async autorizar(p: Record<string, string>): Promise<ResAutorizar> {
    const c = p['client_id'] ? this.consultaAplicativosService.cliente(p['client_id']) : undefined;
    if (!c)
      return {
        tipo: 'error',
        titulo: 'Aplicativo desconocido',
        mensaje: `El aplicativo ${p['client_id'] ?? ''} no está registrado en el ingreso único.`,
        codigo: 'invalid_client',
      };
    if (c.estado !== 'activo')
      return {
        tipo: 'error',
        titulo: 'Aplicativo desactivado',
        mensaje: `${c.nombre} está desactivado en el ingreso único. Consulta con la UTI.`,
        codigo: 'unauthorized_client',
      };
    if (!p['redirect_uri'] || !c.uris.includes(p['redirect_uri']))
      return {
        tipo: 'error',
        titulo: 'Dirección de retorno no registrada',
        mensaje: 'La dirección a la que el aplicativo pide volver no está registrada. Por seguridad, no te redirigimos.',
        codigo: 'invalid_request',
      };
    const volver = (error: string, descripcion: string): ResAutorizar => ({
      tipo: 'redirigir',
      url: `${p['redirect_uri']}?error=${error}&error_description=${encodeURIComponent(descripcion)}&state=${encodeURIComponent(p['state'] ?? '')}`,
    });
    if (!p['code_challenge'] || p['code_challenge_method'] !== 'S256')
      return {
        tipo: 'error',
        titulo: 'Falta el desafío PKCE',
        mensaje:
          'El aplicativo no envió el code_challenge con el método S256. Sin PKCE no se emite el código. (Respuesta 400, mostrada aquí sin redirigir.)',
        codigo: 'invalid_request',
      };
    if (p['response_type'] !== 'code') return volver('unsupported_response_type', 'Solo se admite response_type=code.');
    if (!(p['scope'] ?? '').split(' ').includes('openid')) return volver('invalid_scope', 'Falta el alcance openid.');

    this.sesionesService.revisarVencimiento();
    let s = this.sesionesService.sesionActual();
    if (s) {
      const id = this.consultaUsuariosService.identidad(s.sub);
      if (!id || id.estado !== 'activa' || id.bloqueada) {
        this.sesionesService.finalizarSesion(s.sid, 'anulada', 'La cuenta ya no está activa', { nombre: 'Sistema', sub: '' });
        s = null;
      } else if (exigeFactor(this.politicasService.politica(id.tipo)) && !s.amr.includes('otp')) {
        this.sesionesService.finalizarSesion(s.sid, 'cerrada', 'La política ahora exige doble factor', { nombre: 'Sistema', sub: '' });
        return { tipo: 'ingreso', motivo: 'Tu tipo de usuario ahora exige doble factor. Vuelve a ingresar.' };
      }
    }
    if (!s) return p['prompt'] === 'none' ? volver('login_required', 'No hay una sesión abierta.') : { tipo: 'ingreso' };

    const code = tokenAleatorio(32);
    const ahora = this.relojService.ahora();
    const sid = s.sid;
    this.idpStore.mutar((e) => {
      e.codigos = e.codigos.filter((x) => x.vence > ahora && !x.usado);
      e.codigos.push({
        code,
        clientId: c.clientId,
        redirectUri: p['redirect_uri'],
        challenge: p['code_challenge'],
        nonce: p['nonce'],
        sid,
        sub: s!.sub,
        vence: ahora + PARAMETROS.codigoAutorizacionSeg * 1000,
        usado: false,
      });
      const x = e.sesiones.find((y) => y.sid === sid)!;
      if (!x.clientes.includes(c.clientId)) x.clientes.push(c.clientId);
      x.ultimaActividad = ahora;
    });
    const id = this.consultaUsuariosService.identidad(s.sub)!;
    this.bitacoraService.registrar({
      tipo: 'acceso_aplicativo',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      aplicativo: c.nombre,
      ip: IP_LOCAL,
      dispositivo: s.dispositivo,
      detalle: `Entró a ${c.nombre} con su sesión abierta (ingreso único): no se volvió a pedir la contraseña.`,
      resultado: 'ok',
    });
    return { tipo: 'redirigir', url: `${p['redirect_uri']}?code=${code}&state=${encodeURIComponent(p['state'] ?? '')}`, code, sid };
  }

  async canjear(p: {
    grant_type: string;
    code: string;
    redirect_uri: string;
    client_id: string;
    code_verifier: string;
  }): Promise<ResToken> {
    const error = (e: string, d: string): ResToken => ({ ok: false, status: 400, error: e, error_description: d });
    if (p.grant_type !== 'authorization_code') return error('unsupported_grant_type', 'Solo se admite authorization_code.');
    const rec = this.idpStore.valor().codigos.find((c) => c.code === p.code);
    const ahora = this.relojService.ahora();
    if (!rec) return error('invalid_grant', 'El código no existe o ya se usó: sirve una sola vez.');
    if (rec.usado) {
      this.bitacoraService.registrar({
        tipo: 'credencial_rechazada',
        actor: p.client_id,
        detalle: 'Intento de reutilizar un código de autorización ya canjeado.',
        resultado: 'denegado',
      });
      return error('invalid_grant', 'El código ya se usó: sirve una sola vez.');
    }
    this.idpStore.mutar((e) => (e.codigos.find((c) => c.code === p.code)!.usado = true));
    if (ahora > rec.vence) return error('invalid_grant', `El código venció (dura ${PARAMETROS.codigoAutorizacionSeg} segundos).`);
    if (rec.clientId !== p.client_id || rec.redirectUri !== p.redirect_uri)
      return error('invalid_grant', 'El código no corresponde a este aplicativo o a esta dirección de retorno.');
    const calculado = b64url(await sha256(p.code_verifier ?? ''));
    if (calculado !== rec.challenge) {
      this.bitacoraService.registrar({
        tipo: 'credencial_rechazada',
        actor: p.client_id,
        sujetoSub: rec.sub,
        detalle: 'Canje rechazado: el code_verifier no corresponde al code_challenge (PKCE).',
        resultado: 'denegado',
      });
      return error('invalid_grant', 'El code_verifier no corresponde al code_challenge (PKCE).');
    }
    const s = this.sesionesService.sesion(rec.sid);
    const id = this.consultaUsuariosService.identidad(rec.sub);
    if (!s || !id || !this.sesionesService.sesionVigente(s.sid))
      return error('invalid_grant', 'La sesión del ingreso único ya no está activa.');
    const t = await this.emitirTokens(id, s, p.client_id, rec.nonce);
    const c = this.consultaAplicativosService.cliente(p.client_id);
    this.bitacoraService.registrar({
      tipo: 'credencial_emitida',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      aplicativo: c?.nombre,
      ip: IP_LOCAL,
      detalle: `Credencial emitida para ${c?.nombre ?? p.client_id}. Vence ${fechaHora(t.exp * 1000)}. Firmada con la clave ${t.kid}.`,
      resultado: 'ok',
    });
    return {
      ok: true,
      id_token: t.id_token,
      access_token: t.access_token,
      token_type: 'Bearer',
      expires_in: t.exp - Math.floor(ahora / 1000),
      scope: 'openid profile',
    };
  }

  private async emitirTokens(id: Identidad, s: Sesion, clientId: string, nonce?: string) {
    const clave = this.llavesFirmaService.claveActiva();
    const iat = Math.floor(this.relojService.ahora() / 1000);
    const exp = Math.floor(s.venceMax / 1000);
    const comun = {
      iss: EMISOR,
      sub: id.sub,
      iat,
      exp,
      auth_time: Math.floor(s.inicio / 1000),
      sid: s.sid,
      amr: s.amr,
      tipo_usuario: id.tipo,
    };
    const id_token = await firmarJwt(
      { ...comun, aud: clientId, azp: clientId, name: id.nombre, ...(nonce ? { nonce } : {}) },
      clave.kid,
      clave.privada!,
    );
    const access_token = await firmarJwt(
      { ...comun, aud: [AUDIENCIA_API], client_id: clientId, scope: 'openid profile', jti: uuid() },
      clave.kid,
      clave.privada!,
    );
    return { id_token, access_token, exp, kid: clave.kid };
  }
}
