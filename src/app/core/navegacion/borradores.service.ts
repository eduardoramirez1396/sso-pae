import { Injectable } from '@angular/core';
import { pestana } from '../almacenamiento/almacenamiento.util';
import { uuid } from '../cripto/aleatorio.util';

@Injectable({ providedIn: 'root' })
export class BorradoresService {
  private datos = pestana.leer<Record<string, { tipo: string; valor: unknown }>>('borradores', {});

  guardar(tipo: string, valor: unknown): string {
    const id = uuid();
    this.datos[id] = { tipo, valor };
    pestana.guardar('borradores', this.datos);
    return id;
  }

  leer<T>(id: string, tipo: string): T | null {
    const d = this.datos[id];
    return d && d.tipo === tipo ? (d.valor as T) : null;
  }

  borrar(id: string): void {
    delete this.datos[id];
    pestana.guardar('borradores', this.datos);
  }
}
