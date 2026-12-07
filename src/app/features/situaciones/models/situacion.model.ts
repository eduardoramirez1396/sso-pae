import { Marca } from '@features/reglas/models/regla.model';

// Cada vez que se activó: dónde, desde cuándo, hasta cuándo y quién.
export interface Activacion {
  id: string;
  ambitos: string[];
  desde: string;
  // Vacío: hasta que alguien la termine.
  hasta: string;
  sustento: string;
  activada: Marca;
  terminada?: Marca & { motivo: string };
}

// Algo que cambia las reglas por un tiempo: fenómeno de El Niño, una emergencia sanitaria.
export interface Situacion {
  id: string;
  nombre: string;
  descripcion: string;
  activaciones: Activacion[];
}
