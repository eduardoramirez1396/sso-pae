import { Identidad } from '../models/identidad.model';

export function sujetoDe(id: Identidad): { sujeto: string; sujetoSub: string; unidad: string } {
  return { sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad };
}
