import { ModuloApp } from '../models/estructura.model';
import { rutasDe } from './estructura.util';

export function cifras(mods: ModuloApp[]): { modulos: number; opciones: number; acciones: number } {
  return { modulos: mods.length, opciones: mods.reduce((n, m) => n + m.opciones.length, 0), acciones: rutasDe(mods).length };
}
