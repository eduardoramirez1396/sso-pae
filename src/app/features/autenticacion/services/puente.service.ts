import { inject, Injectable } from '@angular/core';
import { esExterna } from '@core/navegacion/ir-a.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { AutorizacionService } from '@features/permisos/services/autorizacion.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { LlavesFirmaService } from './llaves-firma.service';
import { ServidorOidcService } from './servidor-oidc.service';

const CANAL = 'sgi-sso';

interface Pedido {
  canal: string;
  id: string;
  op: string;
  datos: Record<string, unknown>;
}

// Con servidor, un sistema externo llamaría por HTTP a /connect/token, /.well-known/jwks.json y /autorizacion/mi-contexto.
// En el prototipo esas llamadas llegan por postMessage a un iframe oculto, y solo desde direcciones registradas.
@Injectable({ providedIn: 'root' })
export class PuenteService {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly servidorOidcService = inject(ServidorOidcService);
  private readonly llavesFirmaService = inject(LlavesFirmaService);
  private readonly autorizacionService = inject(AutorizacionService);
  private readonly sesionesService = inject(SesionesService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly tiposUnidadService = inject(TiposUnidadService);

  iniciar(): void {
    if (window.parent === window) return;
    window.addEventListener('message', (e: MessageEvent<Pedido>) => {
      if (e.source !== window.parent || e.data?.canal !== CANAL || !e.data.id || !this.sistemasDe(e.origin).length) return;
      void this.atender(e.origin, e.data).then((respuesta) =>
        window.parent.postMessage({ canal: CANAL, id: e.data.id, respuesta }, e.origin),
      );
    });
    window.parent.postMessage({ canal: CANAL, listo: true }, '*');
  }

  private sistemasDe(origen: string): string[] {
    return this.consultaAplicativosService
      .clientes()
      .filter((c) => c.estado === 'activo' && c.uris.some((u) => esExterna(u) && new URL(u).origin === origen))
      .map((c) => c.clientId);
  }

  private async atender(origen: string, { op, datos }: Pedido): Promise<unknown> {
    const texto = (k: string) => String(datos?.[k] ?? '');
    switch (op) {
      case 'token':
        if (!this.sistemasDe(origen).includes(texto('client_id')))
          return { ok: false, status: 400, error: 'invalid_client', error_description: 'El aplicativo no corresponde a esta dirección.' };
        return this.servidorOidcService.canjear({
          grant_type: texto('grant_type'),
          code: texto('code'),
          redirect_uri: texto('redirect_uri'),
          client_id: texto('client_id'),
          code_verifier: texto('code_verifier'),
        });
      case 'jwks':
        return { keys: this.llavesFirmaService.jwks().keys };
      case 'contexto':
        if (datos?.['activo'] === true) this.sesionesService.tocarActividad();
        return this.autorizacionService.miContexto(texto('access_token'));
      case 'catalogos':
        return (await this.autorizacionService.miContexto(texto('access_token'))).status === 200 ? this.catalogos(origen) : null;
      default:
        return null;
    }
  }

  private catalogos(origen: string) {
    const propios = this.sistemasDe(origen);
    return {
      sistemas: [
        { id: 'consola', nombre: 'Ingreso único (SSO)' },
        ...this.consultaAplicativosService
          .clientes()
          .filter((c) => c.estado === 'activo' && !propios.includes(c.clientId))
          .map((c) => ({ id: c.clientId, nombre: c.nombre })),
      ],
      unidades: this.unidadesService
        .unidadesActivas()
        .filter((u) => !this.tiposUnidadService.esExterna(u))
        .map((u) => ({ nombre: u.nombre, grupo: this.tiposUnidadService.nombreTipo(u.tipo), territorial: u.tipo === 'ut' })),
    };
  }
}
