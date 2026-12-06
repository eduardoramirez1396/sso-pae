/**
 * Criptografía real del navegador (WebCrypto). Nada de algoritmos propios:
 *  - contraseñas: PBKDF2 con HMAC-SHA512, 100 000 iteraciones, sal de 128 bits (lo medido en W-4);
 *  - credencial: JWT firmado con ES256 (ECDSA P-256) y verificado con la clave pública (JWKS);
 *  - PKCE: S256 = BASE64URL(SHA-256(code_verifier));
 *  - aplicación autenticadora: TOTP de RFC 6238 (HMAC-SHA1, 30 s, 6 cifras).
 */
export type Bytes = Uint8Array<ArrayBuffer>;

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

export function bytes(texto: string): Bytes {
  return codificador.encode(texto) as Bytes;
}

export function aleatorio(n: number): Bytes {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

export function b64url(entrada: Uint8Array | string): string {
  const arr = typeof entrada === 'string' ? bytes(entrada) : entrada;
  let s = '';
  for (const x of arr) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function desdeB64url(s: string): Bytes {
  let t = s.replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function textoDesdeB64url(s: string): string {
  return decodificador.decode(desdeB64url(s));
}

export async function sha256(entrada: string | Bytes): Promise<Bytes> {
  const d = await crypto.subtle.digest('SHA-256', typeof entrada === 'string' ? bytes(entrada) : entrada);
  return new Uint8Array(d);
}

export function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function tokenAleatorio(n = 32): string {
  return b64url(aleatorio(n));
}

/** Código numérico sin sesgo (muestreo por rechazo). */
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

/** Comparación en tiempo constante (para que la respuesta no delate cuántos caracteres coinciden). */
export function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- Contraseñas ----------
export const PARAMETROS_CLAVE = { algoritmo: 'PBKDF2-HMAC-SHA512', iteraciones: 100_000, salBits: 128, subclaveBits: 256 };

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

/** Hash de relleno: se calcula igual cuando la cuenta no existe, para no delatarla por el tiempo. */
export const HASH_RELLENO = 'pbkdf2-sha512$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

// ---------- TOTP ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(b: Uint8Array): string {
  let bits = 0;
  let valor = 0;
  let out = '';
  for (const x of b) {
    valor = (valor << 8) | x;
    bits += 8;
    while (bits >= 5) {
      out += B32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(valor << (5 - bits)) & 31];
  return out;
}

export function desdeBase32(s: string): Bytes {
  const limpio = s.replace(/=+$/, '').toUpperCase().replace(/\s/g, '');
  let bits = 0;
  let valor = 0;
  const out: number[] = [];
  for (const c of limpio) {
    const i = B32.indexOf(c);
    if (i < 0) continue;
    valor = (valor << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function secretoTotp(): string {
  return base32(aleatorio(20));
}

export const PASO_TOTP = 30;

export async function hotp(secreto: string, contador: number, digitos = 6): Promise<string> {
  const key = await crypto.subtle.importKey('raw', desdeBase32(secreto), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const buf = new ArrayBuffer(8);
  const v = new DataView(buf);
  v.setUint32(0, Math.floor(contador / 2 ** 32));
  v.setUint32(4, contador >>> 0);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
  const off = mac[mac.length - 1] & 0xf;
  const num = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(num % 10 ** digitos).padStart(digitos, '0');
}

export function pasoTotp(ms: number): number {
  return Math.floor(ms / 1000 / PASO_TOTP);
}

export async function totp(secreto: string, ms: number): Promise<string> {
  return hotp(secreto, pasoTotp(ms));
}

// ---------- JWT ES256 ----------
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

export async function generarParClaves(): Promise<ParClaves> {
  const par = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  return {
    publica: await crypto.subtle.exportKey('jwk', par.publicKey),
    privada: await crypto.subtle.exportKey('jwk', par.privateKey),
  };
}

const cacheClaves = new Map<string, CryptoKey>();

async function importar(jwk: JsonWebKey, uso: 'sign' | 'verify'): Promise<CryptoKey> {
  const id = `${uso}:${jwk.x}:${jwk.y}`;
  const enCache = cacheClaves.get(id);
  if (enCache) return enCache;
  const limpio: JsonWebKey = uso === 'sign' ? { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d } : { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
  const k = await crypto.subtle.importKey('jwk', limpio, { name: 'ECDSA', namedCurve: 'P-256' }, false, [uso]);
  cacheClaves.set(id, k);
  return k;
}

export async function firmarJwt(payload: object, kid: string, privada: JsonWebKey): Promise<string> {
  const cabecera = { alg: 'ES256', typ: 'JWT', kid };
  const entrada = `${b64url(JSON.stringify(cabecera))}.${b64url(JSON.stringify(payload))}`;
  const key = await importar(privada, 'sign');
  const firma = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(entrada)));
  return `${entrada}.${b64url(firma)}`;
}

export interface JwtDecodificado {
  cabecera: Record<string, unknown>;
  carga: Record<string, unknown>;
  firma: string;
}

export function decodificarJwt(token: string): JwtDecodificado | null {
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  try {
    return {
      cabecera: JSON.parse(textoDesdeB64url(partes[0])) as Record<string, unknown>,
      carga: JSON.parse(textoDesdeB64url(partes[1])) as Record<string, unknown>,
      firma: partes[2],
    };
  } catch {
    return null;
  }
}

export interface ResultadoFirma {
  ok: boolean;
  motivo?: string;
  kid?: string;
}

export async function verificarFirmaJwt(token: string, claves: Jwk[]): Promise<ResultadoFirma> {
  const partes = token.split('.');
  const dec = decodificarJwt(token);
  if (!dec || partes.length !== 3) return { ok: false, motivo: 'La credencial no tiene el formato de un JWT.' };
  const kid = String(dec.cabecera['kid'] ?? '');
  if (dec.cabecera['alg'] !== 'ES256') return { ok: false, motivo: `Algoritmo no permitido: ${String(dec.cabecera['alg'])}. Solo se acepta ES256.`, kid };
  const jwk = claves.find((c) => c.kid === kid);
  if (!jwk) return { ok: false, motivo: `La clave ${kid} no está publicada en el JWKS.`, kid };
  try {
    const key = await importar(jwk as JsonWebKey, 'verify');
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, desdeB64url(partes[2]), bytes(`${partes[0]}.${partes[1]}`));
    return ok ? { ok: true, kid } : { ok: false, motivo: 'La firma no corresponde al contenido: la credencial fue alterada.', kid };
  } catch {
    return { ok: false, motivo: 'La firma no se pudo comprobar.', kid };
  }
}

/** Reemplaza la carga de un JWT sin volver a firmarlo (para la demostración de manipulación). */
export function manipularJwt(token: string, cambios: Record<string, unknown>): string {
  const [c, p, f] = token.split('.');
  const carga = { ...(JSON.parse(textoDesdeB64url(p)) as Record<string, unknown>), ...cambios };
  return `${c}.${b64url(JSON.stringify(carga))}.${f}`;
}
