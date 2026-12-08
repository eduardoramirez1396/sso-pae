export type FormatoArchivo = 'pdf' | 'docx' | 'doc' | 'png' | 'jpg';

export interface Archivo {
  id: string;
  nombre: string;
  formato: FormatoArchivo;
  peso: number;
  // Dos archivos con la misma huella son el mismo, aunque tengan otro nombre.
  huella: string;
}

// Elegido en la pantalla, todavía sin guardar.
export interface ArchivoElegido {
  archivo: Archivo;
  contenido: Blob;
}
