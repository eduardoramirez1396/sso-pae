import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';

export interface CategoriaEditada {
  // Cómo se llamaba antes. Sin esto, es nueva.
  de?: string;
  nombre: string;
}

const igual = (a: string, b: string) => sinTildes(textoCatalogo(a)) === sinTildes(textoCatalogo(b));

export function errorCategoria(l: CategoriaEditada[], k: number): string {
  const { nombre, de } = l[k];
  // La que se dejó vacía sin haberla usado nunca no se guarda.
  if (!nombre.trim() && !de) return '';
  if (nombre.trim().length < 3) return 'Escribe al menos 3 letras.';
  return l.some((c, i) => i < k && igual(c.nombre, nombre)) ? 'Ya está en la lista.' : '';
}

export function categoriasListas(l: CategoriaEditada[]): string[] {
  return l.map((c) => textoCatalogo(c.nombre)).filter(Boolean);
}
