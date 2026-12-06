import { signal } from '@angular/core';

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
    if (!o || !permitido) return;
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

  marca(clave: string): string {
    const d = this.destino();
    return this.origen() === clave ? 'arrastrando' : d?.clave === clave ? (d.antes ? 'soltar-antes' : 'soltar-despues') : '';
  }
}
