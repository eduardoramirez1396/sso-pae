import { UnidadSso } from '../models/catalogos.model';

// Responden por los procesos de ejemplo y el ingreso único todavía no las tiene registradas.
export const UNIDADES_SEDE: UnidadSso[] = ['Unidad de Compras', 'Unidad de Operaciones', 'Unidad de Supervisión'].map((u) => ({
  nombre: `Sede central · ${u}`,
  grupo: 'Oficina de la sede',
  territorial: false,
}));
