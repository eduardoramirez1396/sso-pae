import { Bytes } from './bytes.model';
import { b64url } from './codificacion.util';

export function aleatorio(n: number): Bytes {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

export function tokenAleatorio(n = 32): string {
  return b64url(aleatorio(n));
}

export function uuid(): string {
  return crypto.randomUUID();
}
