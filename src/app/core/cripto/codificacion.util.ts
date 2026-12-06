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

export function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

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
