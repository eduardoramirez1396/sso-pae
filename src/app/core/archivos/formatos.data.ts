import { FormatoArchivo } from './archivo.model';

interface Formato {
  t: string;
  extensiones: string[];
  mime: string;
  // Con qué empieza el archivo por dentro: cambiarle el nombre no basta.
  firma: string;
  // El navegador lo muestra; los demás se descargan.
  seVe: boolean;
}

export const PESO_MAXIMO = 20 * 1024 * 1024;

export const FORMATOS: Record<FormatoArchivo, Formato> = {
  pdf: { t: 'PDF', extensiones: ['pdf'], mime: 'application/pdf', firma: '%PDF-', seVe: true },
  docx: {
    t: 'Word',
    extensiones: ['docx'],
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    firma: 'PK\x03\x04',
    seVe: false,
  },
  doc: { t: 'Word', extensiones: ['doc'], mime: 'application/msword', firma: '\xd0\xcf\x11\xe0', seVe: false },
  png: { t: 'Imagen', extensiones: ['png'], mime: 'image/png', firma: '\x89PNG', seVe: true },
  jpg: { t: 'Imagen', extensiones: ['jpg', 'jpeg'], mime: 'image/jpeg', firma: '\xff\xd8\xff', seVe: true },
};

export const EXTENSIONES = Object.values(FORMATOS)
  .flatMap((f) => f.extensiones.map((e) => `.${e}`))
  .join(',');
