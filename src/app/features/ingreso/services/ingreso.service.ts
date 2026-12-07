import { inject, Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { CLIENTE, EMISOR } from '@core/config/sistema.config';
import { tokenAleatorio } from '@core/cripto/aleatorio.util';
import { b64url } from '@core/cripto/codificacion.util';
import { sha256 } from '@core/cripto/hash.util';
import { Jwk } from '@core/cripto/jwt.model';
import { decodificarJwt, verificarFirmaJwt } from '@core/cripto/jwt.util';
import { IngresoPendiente, ResultadoIngreso } from '../models/sesion-motor.model';
import { PuenteSsoService } from './puente-sso.service';
import { SesionService } from './sesion.service';

type RespuestaToken =
  { ok: true; id_token: string; access_token: string; expires_in: number } | { ok: false; error: string; error_description: string };

@Injectable({ providedIn: 'root' })
export class IngresoService {
  private readonly puenteSsoService = inject(PuenteSsoService);
  private readonly sesionService = inject(SesionService);

  private readonly retorno = `${location.origin}/ingreso`;

  async iniciar(volver: string): Promise<void> {
    await this.puenteSsoService.conectar();
    const p: IngresoPendiente = { state: tokenAleatorio(16), nonce: tokenAleatorio(16), verifier: tokenAleatorio(32), volver };
    pestana.guardar('ingreso', p);
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENTE,
      redirect_uri: this.retorno,
      scope: 'openid profile',
      state: p.state,
      nonce: p.nonce,
      code_challenge: b64url(await sha256(p.verifier)),
      code_challenge_method: 'S256',
    });
    location.replace(`${this.puenteSsoService.sso}/sso/authorize?${q}`);
  }

  async recibir(q: { code?: string; state?: string; error?: string; error_description?: string }): Promise<ResultadoIngreso> {
    const p = pestana.leer<IngresoPendiente | null>('ingreso', null);
    pestana.borrar('ingreso');
    if (q.error) return { tipo: 'error', mensaje: q.error_description ?? 'El ingreso único no aceptó la solicitud.' };
    if (!p || !q.code || q.state !== p.state) return { tipo: 'error', mensaje: 'Este ingreso ya se usó o no empezó en esta pestaña.' };
    const r = await this.puenteSsoService.pedir<RespuestaToken>('token', {
      grant_type: 'authorization_code',
      code: q.code,
      redirect_uri: this.retorno,
      client_id: CLIENTE,
      code_verifier: p.verifier,
    });
    if (!r.ok) return { tipo: 'error', mensaje: r.error_description };
    const carga = await this.validar(r.id_token, p.nonce);
    if (!carga) return { tipo: 'error', mensaje: 'La credencial del ingreso único no es válida.' };
    const c = await this.sesionService.contexto(r.access_token, true);
    if (c.tipo === 'cerrada') return { tipo: 'error', mensaje: 'Tu sesión se cerró antes de entrar.' };
    if (c.tipo !== 'ok') return c;
    this.sesionService.fijar({
      access_token: r.access_token,
      sid: String(carga['sid']),
      sub: String(carga['sub']),
      nombre: String(carga['name']),
      perfil: c.perfil,
    });
    return { tipo: 'ok', volver: p.volver };
  }

  // Se comprueba aquí, con la clave pública del SSO: firma, emisor, destinatario, vencimiento y nonce.
  private async validar(token: string, nonce: string): Promise<Record<string, unknown> | null> {
    const { keys } = await this.puenteSsoService.pedir<{ keys: Jwk[] }>('jwks');
    const carga = decodificarJwt(token)?.carga;
    if (!carga || !(await verificarFirmaJwt(token, keys)).ok) return null;
    const bien =
      carga['iss'] === EMISOR && carga['aud'] === CLIENTE && Number(carga['exp']) * 1000 > Date.now() && carga['nonce'] === nonce;
    return bien ? carga : null;
  }

  salir(): void {
    this.sesionService.fijar(null);
    const q = new URLSearchParams({ client_id: CLIENTE, post_logout_redirect_uri: `${location.origin}/salida` });
    location.assign(`${this.puenteSsoService.sso}/sso/salir?${q}`);
  }

  irASistemas(): void {
    location.assign(`${this.puenteSsoService.sso}/sistemas`);
  }

  elegirPerfil(): void {
    location.replace(`${this.puenteSsoService.sso}/perfil?sistema=${CLIENTE}`);
  }
}
