import { Alcance, FrasesAlcance } from '../models/alcance.model';

// Es el único que no se escribe: se elige de las unidades territoriales.
export const LUGAR = 'lugar';

// Con los que empieza el catálogo.
export const ALCANCES: Alcance[] = [
  { id: LUGAR, nombre: 'Lugar', ejemplo: 'Lluvias, friaje, huaico', icono: 'lluvia' },
  { id: 'lote', nombre: 'Lote', ejemplo: 'Vencido o bloqueado', icono: 'caja' },
  { id: 'proveedor', nombre: 'Proveedor', ejemplo: 'Suspendido, sin permiso', icono: 'camion' },
  { id: 'colegio', nombre: 'Colegio', ejemplo: 'Sin clases, sin agua', icono: 'colegio' },
];

export const FRASES: Record<string, FrasesAlcance> = {
  [LUGAR]: { pregunta: 'Dónde', pista: 'Elige las unidades territoriales', dato: 'Unidad territorial', uno: 'en ', varios: 'en ' },
  lote: {
    pregunta: 'Qué lotes',
    pista: 'Escribe el código del lote y pulsa Enter',
    dato: 'Lote',
    uno: 'en el lote ',
    varios: 'en los lotes ',
  },
  proveedor: {
    pregunta: 'Qué proveedores',
    pista: 'Escribe el código del proveedor y pulsa Enter',
    dato: 'Proveedor',
    uno: 'con el proveedor ',
    varios: 'con los proveedores ',
  },
  colegio: {
    pregunta: 'Qué colegios',
    pista: 'Escribe el código del colegio y pulsa Enter',
    dato: 'Colegio',
    uno: 'en el colegio ',
    varios: 'en los colegios ',
  },
};
