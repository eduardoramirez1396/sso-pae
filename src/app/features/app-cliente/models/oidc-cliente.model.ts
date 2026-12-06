import { Jwk } from '@core/cripto/jwt.model';
import { MiContexto } from '@features/permisos/models/permiso.model';

export interface PasoTraza {
  n: number;
  titulo: string;
  detalle: string;
  datos?: [string, string][];
  ok: boolean;
  t: number;
}

export interface SesionApp {
  id_token: string;
  access_token: string;
  exp: number;
  sid: string;
  sub: string;
  nombre: string;
  tipo: string;
  amr: string[];
  contexto?: MiContexto;
}

export interface EstadoApp {
  sesion?: SesionApp;
  jwks?: { claves: Jwk[]; obtenido: number };
  traza: PasoTraza[];
  pausar?: boolean;
}

export interface Pendiente {
  state: string;
  nonce: string;
  verifier: string;
  challenge: string;
  iniciado: number;
}
