import { Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { Lienzo } from '../models/lienzo.model';
import { Punto } from '../utils/lienzo.util';

const VACIO: Lienzo = { lugares: {}, traidas: [] };

// Solo guarda dónde está cada regla en el lienzo. Moverla de lugar no la cambia.
@Injectable({ providedIn: 'root' })
export class LienzosService {
  private readonly almacen = new Almacen<Record<string, Lienzo>>('lienzos', () => ({}));

  de(proceso: string): Lienzo {
    return this.almacen.valor()[proceso] ?? VACIO;
  }

  poner(proceso: string, lugares: Record<string, Punto>): void {
    const l = this.de(proceso);
    this.fijar(proceso, { ...l, lugares: { ...l.lugares, ...lugares } });
  }

  soltar(proceso: string, regla: string): void {
    const l = this.de(proceso);
    this.fijar(proceso, { ...l, lugares: Object.fromEntries(Object.entries(l.lugares).filter(([c]) => c !== regla)) });
  }

  ordenar(proceso: string): void {
    this.fijar(proceso, { ...this.de(proceso), lugares: {} });
  }

  traer(proceso: string, regla: string): void {
    const l = this.de(proceso);
    if (!l.traidas.includes(regla)) this.fijar(proceso, { ...l, traidas: [...l.traidas, regla] });
  }

  sacar(proceso: string, regla: string): void {
    const l = this.de(proceso);
    this.fijar(proceso, { ...l, traidas: l.traidas.filter((x) => x !== regla) });
  }

  private fijar(proceso: string, l: Lienzo): void {
    this.almacen.fijar({ ...this.almacen.valor(), [proceso]: l });
  }
}
