import { computed, Injectable, signal } from '@angular/core';
import { escucharCambios, guardar, leer } from '../almacenamiento/almacenamiento.util';

@Injectable({ providedIn: 'root' })
export class RelojService {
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
