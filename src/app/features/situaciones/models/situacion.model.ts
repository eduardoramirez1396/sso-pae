import { Marca } from '@features/reglas/models/regla.model';

export type Alcance = 'lugar' | 'lote' | 'proveedor' | 'colegio';

// Cada vez que se activó: en qué lugar o lote, desde cuándo, hasta cuándo y quién.
export interface Activacion {
  id: string;
  // Unidades territoriales o códigos, según a qué afecta la situación.
  ambitos: string[];
  desde: string;
  // Vacío: hasta que alguien la termine.
  hasta: string;
  sustento: string;
  activada: Marca;
  terminada?: Marca & { motivo: string };
}

// Algo que cambia las reglas por un tiempo: fenómeno de El Niño, un lote bloqueado.
export interface Situacion {
  id: string;
  nombre: string;
  descripcion: string;
  alcance: Alcance;
  activaciones: Activacion[];
}
