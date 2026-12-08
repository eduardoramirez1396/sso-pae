import { signal, WritableSignal } from '@angular/core';
import { escucharCambios, guardar, leer, PREFIJO } from './almacenamiento.util';

export class Almacen<T> {
  readonly valor: WritableSignal<T>;

  constructor(
    private readonly clave: string,
    inicial: () => T,
  ) {
    this.valor = signal(leer<T | null>(clave, null) ?? inicial());
    escucharCambios<T>(clave, (v) => this.valor.set(v ?? inicial()));
  }

  mutar(fn: (borrador: T) => void): void {
    const copia = structuredClone(this.valor());
    fn(copia);
    this.fijar(copia);
  }

  fijar(v: T): void {
    // Primero se guarda: si no hay lugar, la pantalla no muestra lo que no quedó guardado.
    guardar(this.clave, v);
    this.valor.set(v);
  }

  existe(): boolean {
    return localStorage.getItem(PREFIJO + this.clave) != null;
  }
}
