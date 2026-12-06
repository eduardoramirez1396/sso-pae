import { ModuloApp } from '../models/estructura.model';
import { accionesDe, contarOpciones } from './estructura.util';

export function cifras(mods: ModuloApp[]): { modulos: number; opciones: number; acciones: number } {
  return { modulos: mods.length, opciones: contarOpciones(mods), acciones: accionesDe(mods).length };
}
