import { signal } from '@angular/core';

/** Mueve el elemento de la posición i justo antes o justo después del elemento j. */
export function reordenar<T>(l: readonly T[], i: number, j: number, antes: boolean): T[] {
  const r = [...l];
  if (i === j || i < 0 || j < 0 || i >= l.length || j >= l.length) return r;
  const [x] = r.splice(i, 1);
  const k = (j > i ? j - 1 : j) + (antes ? 0 : 1);
  r.splice(k, 0, x);
  return r;
}

/**
 * Arrastrar y soltar del navegador para cambiar el orden de una lista. Marca dónde caerá
 * (antes o después del elemento que está debajo del mouse) y solo acepta destinos permitidos.
 * Para quien no usa mouse, cada lista también tiene botones de subir y bajar.
 */
export class Arrastre {
  readonly origen = signal<string | null>(null);
  readonly destino = signal<{ clave: string; antes: boolean } | null>(null);

  inicio(e: DragEvent, clave: string): void {
    this.origen.set(clave);
    if (e.dataTransfer) {
      e.dataTransfer.setData('text/plain', clave);
      e.dataTransfer.effectAllowed = 'move';
    }
  }
  sobre(e: DragEvent, clave: string, permitido = true): void {
    const o = this.origen();
    if (!o || !permitido) return; // sin preventDefault el navegador no deja soltar aquí
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    if (o === clave) return this.destino.set(null);
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const antes = e.clientY < r.top + r.height / 2;
    const d = this.destino();
    if (!d || d.clave !== clave || d.antes !== antes) this.destino.set({ clave, antes });
  }
  soltar(e: DragEvent): { origen: string; destino: string; antes: boolean } | null {
    e.preventDefault();
    const o = this.origen();
    const d = this.destino();
    this.fin();
    return o && d && o !== d.clave ? { origen: o, destino: d.clave, antes: d.antes } : null;
  }
  fin(): void {
    this.origen.set(null);
    this.destino.set(null);
  }
  /** Clase para pintar la línea donde caerá. */
  marca(clave: string): string {
    const d = this.destino();
    return this.origen() === clave ? 'arrastrando' : d?.clave === clave ? (d.antes ? 'soltar-antes' : 'soltar-despues') : '';
  }
}
