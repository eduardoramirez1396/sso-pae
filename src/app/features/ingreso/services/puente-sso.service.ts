import { Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { SSO_LOCAL } from '@core/config/sistema.config';
import { uuid } from '@core/cripto/aleatorio.util';

const CANAL = 'sgi-sso';
const ESPERA_CONEXION = 15_000;
const ESPERA_RESPUESTA = 8_000;

export type OperacionSso = 'token' | 'jwks' | 'contexto' | 'catalogos';

interface MensajeSso {
  canal: string;
  listo?: boolean;
  id?: string;
  respuesta?: unknown;
}

const esLocal = (url: URL) => url.protocol === 'http:' && url.hostname === 'localhost';

function direccion(): string {
  const pedida = new URLSearchParams(location.search).get('iss') ?? pestana.leer('sso', '');
  try {
    const url = new URL(pedida);
    if (!esLocal(url)) return SSO_LOCAL;
    pestana.guardar('sso', url.origin);
    return url.origin;
  } catch {
    return SSO_LOCAL;
  }
}

// Hace de llamada HTTP al ingreso único mientras no haya servidor: un iframe oculto del SSO que responde por postMessage.
@Injectable({ providedIn: 'root' })
export class PuenteSsoService {
  readonly sso = direccion();

  private iframe?: HTMLIFrameElement;
  private conexion?: Promise<void>;
  private readonly pendientes = new Map<string, (r: unknown) => void>();
  private alConectar?: () => void;

  constructor() {
    window.addEventListener('message', (e: MessageEvent<MensajeSso>) => {
      if (e.origin !== this.sso || e.source !== this.iframe?.contentWindow || e.data?.canal !== CANAL) return;
      if (e.data.listo) this.alConectar?.();
      if (e.data.id) {
        this.pendientes.get(e.data.id)?.(e.data.respuesta);
        this.pendientes.delete(e.data.id);
      }
    });
  }

  conectar(): Promise<void> {
    this.conexion ??= new Promise<void>((si, no) => {
      const iframe = document.createElement('iframe');
      const fallo = setTimeout(() => {
        iframe.remove();
        this.conexion = undefined;
        no(new Error('El ingreso único no responde.'));
      }, ESPERA_CONEXION);
      this.alConectar = () => {
        clearTimeout(fallo);
        si();
      };
      iframe.hidden = true;
      iframe.title = 'Conexión con el ingreso único';
      iframe.src = `${this.sso}/sso/puente`;
      this.iframe = iframe;
      document.body.append(iframe);
    });
    return this.conexion;
  }

  async pedir<T>(op: OperacionSso, datos: object = {}): Promise<T> {
    await this.conectar();
    const id = uuid();
    return new Promise<T>((si, no) => {
      const fallo = setTimeout(() => {
        this.pendientes.delete(id);
        no(new Error('El ingreso único no responde.'));
      }, ESPERA_RESPUESTA);
      this.pendientes.set(id, (r) => {
        clearTimeout(fallo);
        si(r as T);
      });
      this.iframe?.contentWindow?.postMessage({ canal: CANAL, id, op, datos }, this.sso);
    });
  }
}
