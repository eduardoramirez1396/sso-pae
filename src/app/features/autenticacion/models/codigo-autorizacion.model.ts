export interface CodigoAutorizacion {
  code: string;
  clientId: string;
  redirectUri: string;
  challenge: string;
  nonce?: string;
  sid: string;
  sub: string;
  vence: number;
  usado: boolean;
}
