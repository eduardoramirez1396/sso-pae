import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { escucharCambios, guardar, leer, pestana } from '@core/almacenamiento/almacenamiento.util';
import { EMISOR } from '@core/config/sistema.config';
import { tokenAleatorio } from '@core/cripto/aleatorio.util';
import { b64url } from '@core/cripto/codificacion.util';
import { sha256 } from '@core/cripto/hash.util';
import { decodificarJwt, verificarFirmaJwt } from '@core/cripto/jwt.util';
import { IdpStore } from '@core/estado/idp.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { LlavesFirmaService } from '@features/autenticacion/services/llaves-firma.service';
import { ServidorOidcService } from '@features/autenticacion/services/servidor-oidc.service';
import { AutorizacionService } from '@features/permisos/services/autorizacion.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { EstadoApp, PasoTraza, Pendiente, SesionApp } from '../models/oidc-cliente.model';

@Injectable({ providedIn: 'root' })
export class OidcClienteService {
  private readonly idpStore = inject(IdpStore);
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly servidorOidcService = inject(ServidorOidcService);
  private readonly autorizacionService = inject(AutorizacionService);
  private readonly llavesFirmaService = inject(LlavesFirmaService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);

  private readonly version = signal(0);

  constructor() {
    for (const c of ['sgi-web', 'portal-proveedores', 'cgc-web']) escucharCambios(`app:${c}`, () => this.version.update((v) => v + 1));
  }

  estado(clientId: string): EstadoApp {
    this.version();
    return leer<EstadoApp>(`app:${clientId}`, { traza: [] });
  }

  private fijar(clientId: string, e: EstadoApp): void {
    guardar(`app:${clientId}`, e);
    this.version.update((v) => v + 1);
  }

  private paso(clientId: string, p: Omit<PasoTraza, 't'>, reiniciar = false): void {
    const e = this.estado(clientId);
    const traza = reiniciar ? [] : e.traza;
    this.fijar(clientId, { ...e, traza: [...traza, { ...p, t: this.relojService.ahora() }] });
  }

  pausar(clientId: string, v: boolean): void {
    this.fijar(clientId, { ...this.estado(clientId), pausar: v });
  }

  sesionValida(clientId: string): SesionApp | null {
    this.relojService.ahoraSig();
    this.idpStore.valor();
    const s = this.estado(clientId).sesion;
    if (!s) return null;
    if (s.exp * 1000 <= this.relojService.ahora()) return null;
    if (!this.sesionesService.sesionVigente(s.sid)) return null;
    return s;
  }

  motivoInvalida(clientId: string): string | null {
    const s = this.estado(clientId).sesion;
    if (!s) return null;
    if (s.exp * 1000 <= this.relojService.ahora()) return 'Tu credencial venció.';
    if (!this.sesionesService.sesionVigente(s.sid))
      return 'El ingreso único avisó que tu sesión se cerró (cierre global, anulación o vencimiento).';
    return null;
  }

  async iniciar(clientId: string, prompt?: 'none'): Promise<void> {
    const verifier = tokenAleatorio(32);
    const challenge = b64url(await sha256(verifier));
    const p: Pendiente = { state: tokenAleatorio(16), nonce: tokenAleatorio(16), verifier, challenge, iniciado: this.relojService.ahora() };
    pestana.guardar(`pkce:${clientId}`, p);
    const c = this.consultaAplicativosService.cliente(clientId);
    const redirect = c?.uris[0] ?? `/app/${clientId}/callback`;
    this.paso(
      clientId,
      {
        n: 1,
        titulo: 'El aplicativo prepara PKCE',
        detalle:
          'Genera un secreto de un solo uso (code_verifier) y envía solo su huella SHA-256 (code_challenge). También un state contra falsificación y un nonce contra repetición.',
        datos: [
          ['code_verifier', `${verifier.slice(0, 12)}… (se queda en el aplicativo)`],
          ['code_challenge', challenge],
          ['método', 'S256'],
          ['state', p.state],
          ['nonce', p.nonce],
        ],
        ok: true,
      },
      true,
    );
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirect,
      scope: 'openid profile',
      state: p.state,
      nonce: p.nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(prompt ? { prompt } : {}),
    });
    const url = `/sso/authorize?${q.toString()}`;
    this.paso(clientId, {
      n: 2,
      titulo: 'Redirige al ingreso único',
      detalle: 'El navegador va al endpoint de autorización del idp con los parámetros. La contraseña nunca pasa por el aplicativo.',
      datos: [
        ['GET', `${EMISOR}/connect/authorize`],
        ['client_id', clientId],
        ['redirect_uri', redirect],
        ['scope', 'openid profile'],
      ],
      ok: true,
    });
    await this.router.navigateByUrl(url);
  }

  async callback(
    clientId: string,
    q: { code?: string; state?: string; error?: string; error_description?: string },
    nota: { sesionPrevia: boolean } | null,
  ): Promise<{ ok: boolean; mensaje: string }> {
    const p = pestana.leer<Pendiente | null>(`pkce:${clientId}`, null);
    if (q.error) {
      this.paso(clientId, {
        n: 3,
        titulo: 'El SSO devolvió un error',
        detalle: q.error_description ?? q.error,
        datos: [['error', q.error]],
        ok: false,
      });
      return { ok: false, mensaje: q.error_description ?? q.error };
    }
    if (!p || !q.state || p.state !== q.state) {
      this.paso(clientId, {
        n: 3,
        titulo: 'El state no coincide',
        detalle: 'La respuesta no corresponde a un ingreso iniciado en esta pestaña. Se descarta para evitar falsificación de peticiones.',
        ok: false,
      });
      return { ok: false, mensaje: 'La respuesta del ingreso único no corresponde a esta pestaña.' };
    }
    this.paso(clientId, {
      n: 3,
      titulo: nota?.sesionPrevia ? 'El SSO encontró tu sesión y emitió el código' : 'Ingresaste y el SSO emitió el código',
      detalle: nota?.sesionPrevia
        ? 'Ya tenías una sesión abierta en el ingreso único: no se volvió a pedir la contraseña ni el segundo factor.'
        : 'No había sesión: te autenticaste una vez y el SSO emitió el código de autorización.',
      datos: [
        ['code', `${(q.code ?? '').slice(0, 16)}…`],
        ['vigencia', '60 s, un solo uso'],
        ['state', `${q.state} ✓`],
      ],
      ok: true,
    });
    const r = await this.servidorOidcService.canjear({
      grant_type: 'authorization_code',
      code: q.code ?? '',
      redirect_uri: this.consultaAplicativosService.cliente(clientId)?.uris[0] ?? '',
      client_id: clientId,
      code_verifier: p.verifier,
    });
    pestana.borrar(`pkce:${clientId}`);
    if (!r.ok) {
      this.paso(clientId, {
        n: 4,
        titulo: 'Canje rechazado',
        detalle: r.error_description,
        datos: [['respuesta', `${r.status} ${r.error}`]],
        ok: false,
      });
      return { ok: false, mensaje: r.error_description };
    }
    this.paso(clientId, {
      n: 4,
      titulo: 'Canjea el código con el code_verifier',
      detalle:
        'El idp calcula SHA-256 del verificador y lo compara con el desafío recibido en el paso 1. Si coincide, entrega la credencial.',
      datos: [
        ['POST', `${EMISOR}/connect/token`],
        ['grant_type', 'authorization_code'],
        ['code_verifier', `${p.verifier.slice(0, 12)}…`],
        ['respuesta', `200 · expires_in ${r.expires_in} s`],
      ],
      ok: true,
    });
    const v = await this.validarCredencial(clientId, r.id_token, p.nonce);
    if (!v.ok) {
      this.paso(clientId, { n: 5, titulo: 'Credencial inválida', detalle: v.motivo, ok: false });
      return { ok: false, mensaje: v.motivo };
    }
    const c = v.carga;
    this.paso(clientId, {
      n: 5,
      titulo: 'Valida la credencial con la clave pública',
      detalle: v.jwksNuevo
        ? 'La clave no estaba en caché: pidió el JWKS una vez y lo guardó.'
        : 'Usó el JWKS en caché: validar no requiere llamar al idp.',
      datos: [
        ['firma', `ES256 · kid ${v.kid} ✓`],
        ['iss', `${String(c['iss'])} ✓`],
        ['aud', `${clientId} ✓`],
        ['exp', `${new Date(Number(c['exp']) * 1000).toLocaleString('es-PE')} ✓`],
        ['nonce', 'coincide ✓'],
      ],
      ok: true,
    });
    const ctx = await this.autorizacionService.miContexto(r.access_token);
    const sesion: SesionApp = {
      id_token: r.id_token,
      access_token: r.access_token,
      exp: Number(c['exp']),
      sid: String(c['sid']),
      sub: String(c['sub']),
      nombre: String(c['name']),
      tipo: String(c['tipo_usuario']),
      amr: (c['amr'] as string[]) ?? [],
      contexto: ctx.status === 200 ? ctx.cuerpo : undefined,
    };
    this.fijar(clientId, { ...this.estado(clientId), sesion });
    const perfiles = ctx.status === 200 ? (ctx.cuerpo.aplicativos.find((a) => a.client_id === clientId)?.perfiles ?? []) : [];
    this.paso(clientId, {
      n: 6,
      titulo: 'Pide los permisos aparte',
      detalle: 'La credencial dice quién eres. Lo que puedes hacer se consulta al seg-api, que valida la credencial sin llamar al idp.',
      datos: [
        ['GET', '/autorizacion/mi-contexto'],
        ['Authorization', `Bearer ${r.access_token.slice(0, 18)}…`],
        ['respuesta', `${ctx.status} · ${perfiles.length} ${perfiles.length === 1 ? 'perfil' : 'perfiles'} en este aplicativo`],
      ],
      ok: ctx.status === 200,
    });
    return { ok: true, mensaje: 'Ingresaste sin volver a escribir tu contraseña.' };
  }

  private async validarCredencial(
    clientId: string,
    token: string,
    nonce: string,
  ): Promise<{ ok: true; carga: Record<string, unknown>; kid: string; jwksNuevo: boolean } | { ok: false; motivo: string }> {
    const dec = decodificarJwt(token);
    if (!dec) return { ok: false, motivo: 'La credencial no tiene formato JWT.' };
    const e = this.estado(clientId);
    let claves = e.jwks?.claves ?? [];
    let jwksNuevo = false;
    if (!claves.some((k) => k.kid === dec.cabecera['kid'])) {
      claves = this.llavesFirmaService.jwks().keys;
      jwksNuevo = true;
      this.fijar(clientId, { ...this.estado(clientId), jwks: { claves, obtenido: this.relojService.ahora() } });
    }
    const f = await verificarFirmaJwt(token, claves);
    if (!f.ok) return { ok: false, motivo: f.motivo ?? 'Firma inválida.' };
    const c = dec.carga;
    if (c['iss'] !== EMISOR) return { ok: false, motivo: 'Emisor inesperado.' };
    if (c['aud'] !== clientId) return { ok: false, motivo: 'La credencial es para otro aplicativo.' };
    if (Number(c['exp']) * 1000 <= this.relojService.ahora()) return { ok: false, motivo: 'La credencial venció.' };
    if (c['nonce'] !== nonce) return { ok: false, motivo: 'El nonce no coincide.' };
    return { ok: true, carga: c, kid: f.kid ?? '', jwksNuevo };
  }

  async refrescarContexto(clientId: string): Promise<number> {
    const e = this.estado(clientId);
    if (!e.sesion) return 401;
    const r = await this.autorizacionService.miContexto(e.sesion.access_token);
    if (r.status === 200) this.fijar(clientId, { ...e, sesion: { ...e.sesion, contexto: r.cuerpo } });
    return r.status;
  }

  salirLocal(clientId: string): void {
    const e = this.estado(clientId);
    this.fijar(clientId, { ...e, sesion: undefined });
  }
}
