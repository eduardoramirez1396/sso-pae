export interface Proceso {
  codigo: string;
  nombre: string;
  descripcion: string;
  icono: string;
  // Lo que toman por defecto las reglas nuevas de este proceso.
  dueno: string;
  sistemas: string[];
  sustento: string;
  // Para agrupar sus reglas.
  categorias: string[];
  activo: boolean;
}

export type DatosProceso = Omit<Proceso, 'codigo' | 'activo'>;
