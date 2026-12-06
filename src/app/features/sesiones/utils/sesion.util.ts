import { guardar, leer } from '@core/almacenamiento/almacenamiento.util';
import { uuid } from '@core/cripto/aleatorio.util';
import { MetodoIngreso } from '@features/politicas/models/politica.model';
import { Sesion } from '../models/sesion.model';

export function describirAmr(amr: string[], via: MetodoIngreso = 'cuenta_pae'): string {
  const base = via === 'directorio' ? 'contraseña de red (directorio)' : 'contraseña';
  return amr.includes('otp') ? `${base} y segundo factor` : `${base}, sin segundo factor`;
}

export function dispositivoActual(): { nombre: string; tipo: Sesion['tipoDispositivo'] } {
  const ua = navigator.userAgent;
  const nav = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Navegador';
  const so = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'otro sistema';
  const movil = /iPhone|Android|Mobile/.test(ua) || window.matchMedia('(max-width: 640px)').matches;
  return { nombre: `${nav} · ${so} (este navegador)`, tipo: movil ? 'movil' : 'escritorio' };
}

export function sesionesAnuladas(n: number): string {
  return n ? ` ${n === 1 ? 'Se anuló 1 sesión' : `Se anularon ${n} sesiones`}.` : '';
}

export function identificarNavegador(): string {
  const guardado = leer<string | null>('navegador', null);
  if (guardado) return guardado;
  const nuevo = uuid();
  guardar('navegador', nuevo);
  return nuevo;
}
