import { Injectable, signal } from '@angular/core';
import { PiezaJalada } from './jalar.model';

export interface Zona {
  acepta: (p: PiezaJalada) => boolean;
  recibe: (p: PiezaJalada, x: number, y: number) => void;
}

// Une a la pieza que se jala con los lugares donde se puede soltar.
@Injectable({ providedIn: 'root' })
export class JalarService {
  private readonly zonas = new WeakMap<Element, Zona>();

  readonly pieza = signal<PiezaJalada | null>(null);
  readonly encima = signal<Element | null>(null);

  registrar(el: Element, z: Zona): void {
    this.zonas.set(el, z);
  }

  acepta(el: Element): boolean {
    const p = this.pieza();
    return !!p && !!this.zonas.get(el)?.acepta(p);
  }

  mover(x: number, y: number): void {
    let el = document.elementFromPoint(x, y)?.closest('[data-suelta]') ?? null;
    while (el && !this.acepta(el)) el = el.parentElement?.closest('[data-suelta]') ?? null;
    if (el !== this.encima()) this.encima.set(el);
  }

  soltar(x: number, y: number): void {
    const p = this.pieza();
    const el = this.encima();
    this.cancelar();
    if (p && el) this.zonas.get(el)?.recibe(p, x, y);
  }

  cancelar(): void {
    this.pieza.set(null);
    this.encima.set(null);
  }
}
