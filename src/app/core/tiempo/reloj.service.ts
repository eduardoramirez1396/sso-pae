import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class RelojService {
  private readonly real = signal(Date.now());
  readonly ahoraSig = this.real.asReadonly();

  constructor() {
    setInterval(() => this.real.set(Date.now()), 1000);
  }

  ahora(): number {
    return Date.now();
  }
}
