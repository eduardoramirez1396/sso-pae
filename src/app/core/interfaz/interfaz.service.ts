import { Injectable, signal } from '@angular/core';
import { Tono } from '@shared/models/tono.model';
import { uuid } from '../cripto/aleatorio.util';
import { Miga } from '../navegacion/miga.model';
import { Aviso, ItemMenu } from './interfaz.model';

@Injectable({ providedIn: 'root' })
export class InterfazService {
  readonly migas = signal<Miga[]>([]);
  readonly titulo = signal('');
  readonly avisos = signal<Aviso[]>([]);
  readonly pedirSalida = signal(0);
  readonly menu = signal<{
    x: number;
    y: number;
    items: ItemMenu[];
    titulo?: string;
    // También recibe lo que se escribió en el buscador.
    elegir: (id: string, escrito: string) => void;
    origen?: HTMLElement | null;
  } | null>(null);

  fijar(titulo: string, migas: Miga[]): void {
    this.titulo.set(titulo);
    this.migas.set(migas);
    document.title = `${titulo} · Motor de reglas`;
  }

  confirmarSalida(): void {
    this.pedirSalida.update((n) => n + 1);
  }

  avisar(texto: string, tono: Tono = 'ok', detalle?: string): void {
    const a: Aviso = { id: uuid(), texto, tono, detalle };
    this.avisos.update((l) => [...l.slice(-3), a]);
    setTimeout(() => this.cerrarAviso(a.id), tono === 'peligro' ? 7000 : 4500);
  }

  cerrarAviso(id: string): void {
    this.avisos.update((l) => l.filter((x) => x.id !== id));
  }

  abrirMenu(
    x: number,
    y: number,
    items: ItemMenu[],
    elegir: (id: string, escrito: string) => void,
    titulo?: string,
    origen?: HTMLElement | null,
  ): void {
    this.menu.set({ x, y, items, elegir, titulo, origen });
  }

  cerrarMenu(): void {
    const m = this.menu();
    this.menu.set(null);
    m?.origen?.focus();
  }
}
