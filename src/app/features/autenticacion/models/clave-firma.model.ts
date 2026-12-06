export interface ClaveFirma {
  kid: string;
  alg: 'ES256';
  creada: number;
  estado: 'activa' | 'publicada' | 'retirada';
  publica: JsonWebKey;
  privada?: JsonWebKey;
  retirada?: number;
}
