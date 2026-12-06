export interface Jwk {
  kty: string;
  crv: string;
  x: string;
  y: string;
  kid: string;
  use: string;
  alg: string;
}

export interface ParClaves {
  publica: JsonWebKey;
  privada: JsonWebKey;
}

export interface JwtDecodificado {
  cabecera: Record<string, unknown>;
  carga: Record<string, unknown>;
  firma: string;
}

export interface ResultadoFirma {
  ok: boolean;
  motivo?: string;
  kid?: string;
}
