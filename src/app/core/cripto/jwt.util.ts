import { b64url, bytes, desdeB64url, textoDesdeB64url } from './codificacion.util';
import { Jwk, JwtDecodificado, ParClaves, ResultadoFirma } from './jwt.model';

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
  const limpio: JsonWebKey =
    uso === 'sign' ? { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d } : { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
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

export async function verificarFirmaJwt(token: string, claves: Jwk[]): Promise<ResultadoFirma> {
  const partes = token.split('.');
  const dec = decodificarJwt(token);
  if (!dec || partes.length !== 3) return { ok: false, motivo: 'La credencial no tiene el formato de un JWT.' };
  const kid = String(dec.cabecera['kid'] ?? '');
  if (dec.cabecera['alg'] !== 'ES256')
    return { ok: false, motivo: `Algoritmo no permitido: ${String(dec.cabecera['alg'])}. Solo se acepta ES256.`, kid };
  const jwk = claves.find((c) => c.kid === kid);
  if (!jwk) return { ok: false, motivo: `La clave ${kid} no está publicada en el JWKS.`, kid };
  try {
    const key = await importar(jwk as JsonWebKey, 'verify');
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      desdeB64url(partes[2]),
      bytes(`${partes[0]}.${partes[1]}`),
    );
    return ok ? { ok: true, kid } : { ok: false, motivo: 'La firma no corresponde al contenido: la credencial fue alterada.', kid };
  } catch {
    return { ok: false, motivo: 'La firma no se pudo comprobar.', kid };
  }
}
