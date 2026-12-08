import { Archivo, ArchivoElegido } from '@core/archivos/archivo.model';
import { Marca } from '@features/reglas/models/regla.model';

export type EstadoNorma = 'vigente' | 'revisar' | 'derogada';

export interface DatosNorma {
  tipo: string;
  numero: string;
  nombre: string;
  enlace: string;
  // Palabras que, si aparecen en una regla o un proceso, la vuelven recomendable.
  palabras: string[];
  estado: EstadoNorma;
  // La norma que la reemplaza, si ya no rige.
  reemplazo: string;
}

export interface ArchivoNorma extends Archivo {
  version: number;
  subido: Marca;
  // Por qué se cambió el anterior.
  motivo: string;
}

export interface ArchivoNuevo extends ArchivoElegido {
  motivo: string;
}

export interface Norma extends DatosNorma {
  id: string;
  // El último es el que vale. Los anteriores no se borran.
  archivos?: ArchivoNorma[];
  // Cómo se citaba antes de corregirla: las versiones publicadas se quedan con ese texto.
  antes?: string[];
}

// Una línea del sustento: una norma del catálogo con su artículo, o un texto suelto.
export interface Respaldo {
  norma?: string;
  texto: string;
  parte: string;
}

export interface Recomendada extends Respaldo {
  porque: string;
}
