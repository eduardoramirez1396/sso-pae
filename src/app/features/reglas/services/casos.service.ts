import { inject, Injectable, signal } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Caso } from '../models/caso.model';

const conValor = (d: Record<string, string>) =>
  JSON.stringify(
    Object.entries(d)
      .filter(([, v]) => v)
      .sort(),
  );
const mismos = (a: Record<string, string>, b: Record<string, string>) => conValor(a) === conValor(b);

// Casos para probar una regla antes de aprobarla. No son parte de la regla: no cambian sus versiones.
@Injectable({ providedIn: 'root' })
export class CasosService {
  private readonly sesionService = inject(SesionService);

  private readonly almacen = new Almacen<Record<string, Caso[]>>('casos', () => ({}));

  // Quien solo consulta puede probar lo que quiera, pero no cambia los casos de los demás.
  private readonly soloAqui = signal<Record<string, Caso[]>>({});

  readonly todos = this.almacen.valor.asReadonly();

  de(regla: string): Caso[] {
    return (this.guarda() ? undefined : this.soloAqui()[regla]) ?? this.almacen.valor()[regla] ?? [];
  }

  agregar(regla: string, copia?: Pick<Caso, 'datos'>, nombre = ''): Caso {
    const usados = new Set(this.de(regla).map((c) => c.nombre));
    let n = this.de(regla).length + 1;
    while (usados.has(`Caso ${n}`)) n++;
    const c: Caso = { id: uuid(), nombre: nombre || `Caso ${n}`, datos: { ...copia?.datos } };
    this.fijar(regla, [...this.de(regla), c]);
    return c;
  }

  // El que ya tiene esos datos, o uno nuevo.
  conDatos(regla: string, datos: Record<string, string>, nombre: string): Caso {
    const ya = this.de(regla).find((c) => mismos(c.datos, datos));
    return ya ?? this.agregar(regla, { datos }, nombre.slice(0, 40));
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
    if (this.guarda()) this.almacen.fijar({ ...this.almacen.valor(), [regla]: l });
    else this.soloAqui.update((x) => ({ ...x, [regla]: l }));
  }

  private guarda(): boolean {
    return this.sesionService.puede('REG/REG/MOD');
  }
}
