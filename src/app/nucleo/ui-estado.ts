import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { pestana } from './persistencia';
import { tokenAleatorio, uuid } from './cripto';
import { Tono } from './modelo';
import { Bitacora } from './externos';
import { IP_LOCAL } from './idp';

/**
 * Referencias opacas para la URL. Nunca se pone el identificador real en la dirección:
 * se usa un token aleatorio que solo vale en esta pestaña (mapa de referencias indirectas).
 * Si alguien escribe o altera la referencia, no se resuelve y queda en la bitácora.
 */
export type TipoRef = 'identidad' | 'sesion' | 'cuenta' | 'clave' | 'cliente' | 'delegacion' | 'evento' | 'asignacion' | 'borrador' | 'politica' | 'perfil' | 'solicitud' | 'unidad' | 'regla' | 'revision' | 'restriccion';

@Injectable({ providedIn: 'root' })
export class Refs {
  private readonly bitacora = inject(Bitacora);
  private readonly router = inject(Router);
  private mapa = pestana.leer<Record<string, { tipo: TipoRef; id: string }>>('refs', {});
  private inverso = new Map<string, string>(Object.entries(this.mapa).map(([k, v]) => [`${v.tipo}:${v.id}`, k]));

  de(tipo: TipoRef, id: string): string {
    const clave = `${tipo}:${id}`;
    const existente = this.inverso.get(clave);
    if (existente) return existente;
    const token = tokenAleatorio(12);
    this.mapa[token] = { tipo, id };
    this.inverso.set(clave, token);
    pestana.guardar('refs', this.mapa);
    return token;
  }

  resolver(tipo: TipoRef, token: string | undefined | null): string | null {
    if (!token) return null;
    const r = this.mapa[token];
    return r && r.tipo === tipo ? r.id : null;
  }

  /** Para referencias que no se resuelven: bitácora y pantalla de acceso denegado. */
  rechazar(token: string | undefined | null, actor: { nombre: string; sub: string } | null): void {
    this.bitacora.registrar({ tipo: 'acceso_denegado', actor: actor?.nombre ?? '(sin sesión)', actorSub: actor?.sub, ip: IP_LOCAL, detalle: `Referencia no válida en la dirección (${String(token ?? '').slice(0, 24)}): posible manipulación de la URL.`, resultado: 'denegado' });
    void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'referencia' } });
  }
}

export interface Miga {
  t: string;
  url?: string;
}

export interface Aviso {
  id: string;
  texto: string;
  detalle?: string;
  tono: Tono;
}

export interface ItemMenu {
  id: string;
  etiqueta: string;
  icono?: string;
  tono?: 'peligro' | 'normal';
  deshabilitado?: boolean;
  ayuda?: string;
}

/** Estado de la interfaz: migas de pan, avisos emergentes y el menú contextual compartido. */
@Injectable({ providedIn: 'root' })
export class Interfaz {
  readonly migas = signal<Miga[]>([]);
  readonly titulo = signal('');
  readonly avisos = signal<Aviso[]>([]);
  /** Pide abrir la confirmación de Cerrar sesión en todo en el menú de la cuenta. */
  readonly pedirSalida = signal(0);
  readonly menu = signal<{ x: number; y: number; items: ItemMenu[]; titulo?: string; elegir: (id: string) => void; origen?: HTMLElement | null } | null>(null);

  fijar(titulo: string, migas: Miga[]): void {
    this.titulo.set(titulo);
    this.migas.set(migas);
    document.title = `${titulo} · SGI-PAE`;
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

  abrirMenu(x: number, y: number, items: ItemMenu[], elegir: (id: string) => void, titulo?: string, origen?: HTMLElement | null): void {
    this.menu.set({ x, y, items, elegir, titulo, origen });
  }

  cerrarMenu(): void {
    const m = this.menu();
    this.menu.set(null);
    m?.origen?.focus();
  }
}

/** Borradores de formularios que esperan su pantalla de confirmación (viven en esta pestaña). */
@Injectable({ providedIn: 'root' })
export class Borradores {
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
