import { Bytes } from './bytes.model';
import { bytes } from './codificacion.util';

export async function sha256(entrada: string | Bytes): Promise<Bytes> {
  const d = await crypto.subtle.digest('SHA-256', typeof entrada === 'string' ? bytes(entrada) : entrada);
  return new Uint8Array(d);
}
