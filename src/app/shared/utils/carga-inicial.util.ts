import { signal } from '@angular/core';

export function cargaInicial(ms = 1700) {
  const listo = signal(false);
  setTimeout(() => listo.set(true), ms);
  return listo.asReadonly();
}
