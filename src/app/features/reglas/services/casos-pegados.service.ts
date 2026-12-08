import { Injectable, signal } from '@angular/core';

// Los casos que se trajeron de Excel. Siguen ahí al ir a corregir la regla y volver, pero no se guardan.
@Injectable({ providedIn: 'root' })
export class CasosPegadosService {
  private readonly hojas = signal<Record<string, string[][]>>({});

  de(regla: string): string[][] | null {
    return this.hojas()[regla] ?? null;
  }

  fijar(regla: string, filas: string[][] | null): void {
    this.hojas.update(({ [regla]: _antes, ...l }) => (filas ? { ...l, [regla]: filas } : l));
  }
}
