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

export function codigoNumerico(digitos = 6): string {
  const tope = 10 ** digitos;
  const limite = Math.floor(2 ** 32 / tope) * tope;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= limite);
  return String(b[0] % tope).padStart(digitos, '0');
}

export function uuid(): string {
  return crypto.randomUUID();
}
