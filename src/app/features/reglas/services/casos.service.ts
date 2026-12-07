import { Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { uuid } from '@core/cripto/aleatorio.util';
import { Caso } from '../models/caso.model';

// Casos para probar una regla antes de aprobarla. No son parte de la regla: no cambian sus versiones.
@Injectable({ providedIn: 'root' })
export class CasosService {
  private readonly almacen = new Almacen<Record<string, Caso[]>>('casos', () => ({}));

  readonly todos = this.almacen.valor.asReadonly();

  de(regla: string): Caso[] {
    return this.almacen.valor()[regla] ?? [];
  }

  agregar(regla: string, copia?: Caso): Caso {
    const usados = new Set(this.de(regla).map((c) => c.nombre));
    let n = this.de(regla).length + 1;
    while (usados.has(`Caso ${n}`)) n++;
    const c: Caso = { id: uuid(), nombre: `Caso ${n}`, datos: { ...copia?.datos } };
    this.fijar(regla, [...this.de(regla), c]);
    return c;
  }

  cambiar(regla: string, id: string, cambio: Partial<Omit<Caso, 'id'>>): void {
    this.fijar(
      regla,
      this.de(regla).map((c) => (c.id === id ? { ...c, ...cambio } : c)),
    );
  }

  quitar(regla: string, id: string): void {
    this.fijar(
      regla,
      this.de(regla).filter((c) => c.id !== id),
    );
  }

  cargar(casos: Record<string, Caso[]>): void {
    this.almacen.fijar(casos);
  }

  private fijar(regla: string, l: Caso[]): void {
    this.almacen.fijar({ ...this.almacen.valor(), [regla]: l });
  }
}
