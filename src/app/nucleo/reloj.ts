import { computed, Injectable, signal } from '@angular/core';
import { escucharCambios, guardar, leer } from './persistencia';

/**
 * Reloj simulado. Permite adelantar el tiempo para mostrar códigos que vencen, sesiones por
 * vencer o vencidas, y cuentas sin uso. El servidor y el teléfono de la demo usan este reloj.
 */
@Injectable({ providedIn: 'root' })
export class Reloj {
  private readonly desfase = signal<number>(leer('reloj', 0));
  private readonly real = signal(Date.now());

  readonly ahoraSig = computed(() => this.real() + this.desfase());
  readonly desfaseMin = computed(() => Math.round(this.desfase() / 60000));

  constructor() {
    setInterval(() => this.real.set(Date.now()), 1000);
    escucharCambios<number>('reloj', (v) => this.desfase.set(v ?? 0));
  }

  ahora(): number {
    return Date.now() + this.desfase();
  }

  adelantar(minutos: number): void {
    this.desfase.update((d) => d + minutos * 60000);
    guardar('reloj', this.desfase());
    this.real.set(Date.now());
  }

  reiniciar(): void {
    this.desfase.set(0);
    guardar('reloj', 0);
    this.real.set(Date.now());
  }
}

export const MIN = 60_000;
export const DIA = 86_400_000;

// Hora de 24 h: 14:05 en lugar de 2:05 p. m. (más clara en una bitácora y sin el punto final que choca con el texto).
export function fechaHora(ms: number | undefined): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' }).format(ms);
}

export function fecha(ms: number | undefined): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(ms);
}

export function hora(ms: number | undefined): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('es-PE', { timeStyle: 'medium', hourCycle: 'h23' }).format(ms);
}

/** 2 h 15 min, 4 min 05 s, 35 s. */
export function duracion(ms: number): string {
  if (ms <= 0) return '0 s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${String(seg).padStart(2, '0')} s`;
  return `${seg} s`;
}

/** hace 3 min, hace 2 d. */
export function hace(ms: number | undefined, ahora: number): string {
  if (!ms) return 'nunca';
  const dif = Math.max(0, ahora - ms);
  const m = Math.floor(dif / MIN);
  if (m < 1) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}

/** AAAA-MM-DD en la hora local (toISOString usa UTC y puede correr el día). */
export function isoLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
