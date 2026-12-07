import { Bytes } from './bytes.model';

const codificador = new TextEncoder();

const decodificador = new TextDecoder();

export function bytes(texto: string): Bytes {
  return codificador.encode(texto) as Bytes;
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
