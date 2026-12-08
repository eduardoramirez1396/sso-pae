import { computed, inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { uuid } from '@core/cripto/aleatorio.util';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { Categoria } from '../models/categoria.model';

const igual = (a: string, b: string) => sinTildes(textoCatalogo(a)) === sinTildes(textoCatalogo(b));

// Una sola lista para todos los procesos: Calidad no se crea dos veces.
@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly almacen = new Almacen<Categoria[]>('categorias', () => []);

  readonly lista = computed(() => [...this.almacen.valor()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));

  categoria(id: string): Categoria | undefined {
    return this.lista().find((c) => c.id === id);
  }

  llamada(nombre: string): Categoria | undefined {
    return this.lista().find((c) => igual(c.nombre, nombre));
  }

  // Devuelve los nombres como están en el catálogo y agrega los que faltan.
  asegurar(nombres: string[]): string[] {
    const l = nombres.map(textoCatalogo).filter(Boolean);
    return [...new Set(l.map((n) => (this.llamada(n) ?? this.sumar(n)).nombre))];
  }

  fijar(l: Categoria[]): void {
    this.almacen.fijar(l);
  }

  private sumar(nombre: string): Categoria {
    const c = { id: uuid(), nombre };
    this.almacen.fijar([...this.almacen.valor(), c]);
    this.bitacoraService.registrar({ accion: 'crear', objeto: nombre, url: `/categorias/${c.id}`, detalle: 'Creó la categoría.' });
    return c;
  }
}
