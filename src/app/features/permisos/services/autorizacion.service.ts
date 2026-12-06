import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AUDIENCIA_API, EMISOR, IP_LOCAL } from '@core/config/sistema.config';
import { Jwk } from '@core/cripto/jwt.model';
import { decodificarJwt, verificarFirmaJwt } from '@core/cripto/jwt.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { EstructurasService } from '@features/aplicativos/services/estructuras.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { LlavesFirmaService } from '@features/autenticacion/services/llaves-firma.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { exigeFactor } from '@features/politicas/utils/politica.util';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Evaluacion, MiContexto, PasoDecision, RespuestaApi } from '../models/permiso.model';
import { PermisosService } from './permisos.service';

@Injectable({ providedIn: 'root' })
export class AutorizacionService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly permisosService = inject(PermisosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly llavesFirmaService = inject(LlavesFirmaService);
  private readonly relojService = inject(RelojService);
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly politicasService = inject(PoliticasService);

  private jwksCache: Jwk[] = [];

  evaluar(sub: string, app: string, ruta: string, actor: Actor): Evaluacion {
    const pasos: PasoDecision[] = [];
    const fin = (permitido: boolean, otorgan: string[] = []): Evaluacion => {
      const id = this.consultaUsuariosService.identidad(sub);
      this.bitacoraService.registrar({
        tipo: 'autorizacion',
        actor: actor.nombre,
        actorSub: actor.sub,
        sujeto: id?.nombre,
        sujetoSub: sub,
        unidad: id?.unidad,
        aplicativo: app,
        ip: IP_LOCAL,
        detalle: `Evaluó si puede ${this.estructurasService.recurso(app, ruta).texto}: ${permitido ? 'PERMITIDO' : 'DENEGADO'}.`,
        resultado: permitido ? 'ok' : 'denegado',
      });
      return { permitido, pasos, otorgan };
    };
    const id = this.consultaUsuariosService.identidad(sub);
    const activa = !!id && id.estado === 'activa' && !id.bloqueada;
    pasos.push({ n: 1, texto: activa ? 'Cuenta activa.' : 'La cuenta no está activa.', ok: activa });
    if (!activa) return fin(false);
    const cli = this.consultaAplicativosService.cliente(app);
    const appOk = !!cli && cli.estado === 'activo';
    pasos.push({ n: 2, texto: appOk ? `Aplicativo ${cli!.nombre} activo.` : 'El aplicativo está desactivado.', ok: appOk });
    if (!appOk) return fin(false);
    const r = this.estructurasService.recurso(app, ruta);
    pasos.push({
      n: 3,
      texto: r.activo ? `Acción ${r.texto} activa en el catálogo.` : `La acción ${r.texto} no existe o está inactiva.`,
      ok: r.activo,
    });
    if (!r.activo) return fin(false);
    const ops = this.permisosService.opciones(sub, app);
    pasos.push({
      n: 4,
      texto: ops.length
        ? `Tiene ${ops.length} ${ops.length === 1 ? 'perfil' : 'perfiles'} en el aplicativo.`
        : 'No tiene perfiles en este aplicativo.',
      ok: ops.length > 0,
    });
    if (!ops.length) return fin(false);
    const otorgan = ops
      .filter((o) => this.perfilesService.perfil(o.perfil)?.permisos?.includes(ruta))
      .map((o) => `${o.nombre} · ${o.ambito}`);
    pasos.push({
      n: 5,
      texto: otorgan.length ? `Lo otorga: ${otorgan.join(', ')}.` : 'Ninguno de sus perfiles incluye esta acción.',
      ok: otorgan.length > 0,
    });
    return fin(otorgan.length > 0, otorgan);
  }

  private async validar(
    token: string,
    audiencia = AUDIENCIA_API,
  ): Promise<{ ok: true; carga: Record<string, unknown> } | { ok: false; motivo: string }> {
    const dec = decodificarJwt(token);
    if (!dec) return { ok: false, motivo: 'La credencial no tiene formato JWT.' };
    if (!this.jwksCache.length || !this.jwksCache.some((k) => k.kid === dec.cabecera['kid']))
      this.jwksCache = this.llavesFirmaService.jwks().keys;
    const firma = await verificarFirmaJwt(token, this.jwksCache);
    if (!firma.ok) return { ok: false, motivo: firma.motivo ?? 'Firma inválida.' };
    const c = dec.carga;
    if (c['iss'] !== EMISOR) return { ok: false, motivo: 'El emisor no es el idp del SGI-PAE.' };
    const aud = Array.isArray(c['aud']) ? (c['aud'] as string[]) : [String(c['aud'])];
    if (!aud.includes(audiencia)) return { ok: false, motivo: `La credencial no es para ${audiencia}.` };
    if (Number(c['exp']) * 1000 <= this.relojService.ahora()) return { ok: false, motivo: 'La credencial venció.' };
    if (c['sid'] && !this.sesionesService.sesionVigente(String(c['sid'])))
      return { ok: false, motivo: 'La sesión de la credencial fue cerrada o anulada (lista de anulaciones del idp).' };
    return { ok: true, carga: c };
  }

  private rechazo(motivo: string, token: string): { status: 401; cuerpo: { error: string; error_description: string } } {
    const sub = String(decodificarJwt(token)?.carga['sub'] ?? '');
    const id = sub ? this.consultaUsuariosService.identidad(sub) : undefined;
    this.bitacoraService.registrar({
      tipo: 'credencial_rechazada',
      actor: id?.nombre ?? '(desconocido)',
      actorSub: id?.sub,
      sujeto: id?.nombre,
      sujetoSub: id?.sub,
      unidad: id?.unidad,
      ip: IP_LOCAL,
      detalle: `seg-api respondió 401: ${motivo}`,
      resultado: 'denegado',
    });
    return { status: 401, cuerpo: { error: 'invalid_token', error_description: motivo } };
  }

  async miContexto(token: string): Promise<RespuestaApi<MiContexto>> {
    const v = await this.validar(token);
    if (!v.ok) return this.rechazo(v.motivo, token);
    const sub = String(v.carga['sub']);
    const c = this.permisosService.contexto(sub);
    return {
      status: 200,
      cuerpo: {
        sub,
        tipo_usuario: String(v.carga['tipo_usuario']),
        aplicativos: this.consultaAccesosService
          .appsDe(sub)
          .filter((a) => a.app !== 'consola')
          .map((a) => ({
            client_id: a.app,
            perfil_activo: this.permisosService.opcionActiva(sub, a.app, String(v.carga['sid'] ?? ''))?.clave ?? null,
            perfiles: this.consultaAccesosService
              .asignacionesDe(sub)
              .filter((x) => this.perfilesService.perfil(x.perfil)?.app === a.app)
              .map((x) => ({
                asignacion: x.id,
                codigo: x.perfil,
                nombre: this.perfilesService.perfil(x.perfil)?.nombre ?? x.perfil,
                ambito: x.ambito,
                permisos: this.perfilesService.perfil(x.perfil)?.permisos ?? [],
              })),
          })),
        consola: { rol: c.rol, unidad: c.unidad },
        generado: new Date(this.relojService.ahora()).toISOString(),
      },
    };
  }

  async decidir(token: string, app: string, ruta?: string): Promise<{ permitido: boolean; pasos: PasoDecision[]; status: number }> {
    const pasos: PasoDecision[] = [];
    const v = await this.validar(token);
    pasos.push({
      n: 1,
      texto: v.ok ? 'Credencial válida: firma, emisor, audiencia, vencimiento y sesión.' : `Credencial rechazada: ${v.motivo}`,
      ok: v.ok,
    });
    if (!v.ok) {
      this.rechazo(v.motivo, token);
      return { permitido: false, pasos, status: 401 };
    }
    const sub = String(v.carga['sub']);
    const sid = String(v.carga['sid'] ?? '');
    const id = this.consultaUsuariosService.identidad(sub);
    const activa = !!id && id.estado === 'activa' && !id.bloqueada;
    pasos.push({ n: 2, texto: activa ? 'Cuenta activa.' : 'La cuenta no está activa.', ok: activa });
    if (!activa || !id) return { permitido: false, pasos, status: 403 };
    const pol = this.politicasService.politica(id.tipo);
    const amr = (v.carga['amr'] as string[]) ?? [];
    const factorOk = !exigeFactor(pol) || amr.includes('otp');
    pasos.push({
      n: 3,
      texto: factorOk
        ? `Doble factor conforme a la política (amr: ${amr.join(' + ')}).`
        : 'La política exige doble factor y esta sesión entró sin él.',
      ok: factorOk,
    });
    if (!factorOk) return { permitido: false, pasos, status: 403 };
    const op = this.permisosService.opcionActiva(sub, app, sid);
    const varios = this.permisosService.opciones(sub, app).length;
    pasos.push({
      n: 4,
      texto: op
        ? `Trabaja como ${op.nombre} en ${op.ambito}.`
        : varios
          ? 'Tiene varios perfiles y aún no eligió con cuál trabajar.'
          : 'No tiene ningún perfil vigente en este aplicativo.',
      ok: !!op,
    });
    if (!op) return { permitido: false, pasos, status: 403 };
    if (!ruta) return { permitido: true, pasos, status: 200 };
    const r = this.estructurasService.recurso(app, ruta);
    pasos.push({ n: 5, texto: r.activo ? `${r.texto} está activa.` : `${r.texto} no existe o está inactiva.`, ok: r.activo });
    const incluye = r.activo && !!this.perfilesService.perfil(op.perfil)?.permisos?.includes(ruta);
    const otro =
      !incluye && r.activo
        ? this.permisosService
            .opciones(sub, app)
            .find((o) => o.clave !== op.clave && this.perfilesService.perfil(o.perfil)?.permisos?.includes(ruta))
        : undefined;
    if (r.activo)
      pasos.push({
        n: 6,
        texto: incluye
          ? `Su perfil ${op.nombre} la incluye.`
          : `Su perfil ${op.nombre} no la incluye.${otro ? ` Sí la tiene como ${otro.nombre} · ${otro.ambito}: puede volver a entrar con ese perfil.` : ''}`,
        ok: incluye,
      });
    this.bitacoraService.registrar({
      tipo: 'autorizacion',
      actor: id.nombre,
      actorSub: sub,
      sujeto: id.nombre,
      sujetoSub: sub,
      unidad: id.unidad,
      aplicativo: app,
      ip: IP_LOCAL,
      detalle: `Intentó ${r.texto} como ${op.nombre} · ${op.ambito}: ${incluye ? 'PERMITIDO' : 'DENEGADO'}.`,
      resultado: incluye ? 'ok' : 'denegado',
    });
    return { permitido: incluye, pasos, status: incluye ? 200 : 403 };
  }

  async elegirConToken(token: string, app: string, clave: string): Promise<boolean> {
    const v = await this.validar(token);
    if (!v.ok) {
      this.rechazo(v.motivo, token);
      return false;
    }
    const sub = String(v.carga['sub']);
    const id = this.consultaUsuariosService.identidad(sub);
    return !!this.permisosService.elegir(sub, app, clave, String(v.carga['sid'] ?? ''), { nombre: id?.nombre ?? sub, sub });
  }
}
