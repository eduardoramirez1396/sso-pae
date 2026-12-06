import { aleatorio } from './aleatorio.util';
import { base32, desdeBase32 } from './codificacion.util';

export function secretoTotp(): string {
  return base32(aleatorio(20));
}

export const PASO_TOTP = 30;

async function hotp(secreto: string, contador: number, digitos = 6): Promise<string> {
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
