import { aleatorio } from './aleatorio.util';
import { Bytes } from './bytes.model';
import { b64url, bytes, desdeB64url, hex } from './codificacion.util';

export async function sha256(entrada: string | Bytes): Promise<Bytes> {
  const d = await crypto.subtle.digest('SHA-256', typeof entrada === 'string' ? bytes(entrada) : entrada);
  return new Uint8Array(d);
}

// Comparación en tiempo constante: la respuesta no delata cuántos caracteres coinciden.
function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const PARAMETROS_CLAVE = { algoritmo: 'PBKDF2-HMAC-SHA512', iteraciones: 100_000, salBits: 128, subclaveBits: 256 };

async function derivar(clave: string, sal: Bytes, iteraciones: number): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', bytes(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: sal, iterations: iteraciones }, k, 256);
  return new Uint8Array(bits);
}

export async function hashClave(clave: string): Promise<string> {
  const sal = aleatorio(16);
  const sub = await derivar(clave, sal, PARAMETROS_CLAVE.iteraciones);
  return `pbkdf2-sha512$${PARAMETROS_CLAVE.iteraciones}$${b64url(sal)}$${b64url(sub)}`;
}

export async function verificarClave(clave: string, guardado: string): Promise<boolean> {
  const [, it, sal, sub] = guardado.split('$');
  if (!it || !sal || !sub) return false;
  const calc = await derivar(clave, desdeB64url(sal), Number(it));
  return iguales(b64url(calc), sub);
}

// Se calcula también cuando la cuenta no existe, para no delatarla por el tiempo de respuesta.
export const HASH_RELLENO = 'pbkdf2-sha512$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export async function huellaSecreto(secreto: string): Promise<string> {
  return hex(await sha256(secreto)).slice(0, 16);
}
