import { Alcance } from '../models/situacion.model';

export interface DefAlcance {
  id: Alcance;
  t: string;
  ejemplo: string;
  icono: string;
  // Al activarla: qué se elige.
  pregunta: string;
  pista: string;
  // Cómo se llama en el caso que manda el sistema.
  dato: string;
  uno: string;
  varios: string;
}

// A qué le pasa: de eso depende a qué casos les cambia el resultado.
export const ALCANCES: DefAlcance[] = [
  {
    id: 'lugar',
    t: 'Un lugar',
    ejemplo: 'Lluvias, friaje, una cuarentena',
    icono: 'lluvia',
    pregunta: 'Dónde',
    pista: 'Elige las unidades territoriales',
    dato: 'Unidad territorial',
    uno: 'en ',
    varios: 'en ',
  },
  {
    id: 'lote',
    t: 'Un lote',
    ejemplo: 'Bloqueado o retirado por salubridad',
    icono: 'caja',
    pregunta: 'Qué lotes',
    pista: 'Escribe el código del lote y pulsa Enter',
    dato: 'Lote',
    uno: 'en el lote ',
    varios: 'en los lotes ',
  },
  {
    id: 'proveedor',
    t: 'Un proveedor',
    ejemplo: 'Suspendido o sin registro sanitario',
    icono: 'camion',
    pregunta: 'Qué proveedores',
    pista: 'Escribe el código del proveedor y pulsa Enter',
    dato: 'Proveedor',
    uno: 'con el proveedor ',
    varios: 'con los proveedores ',
  },
  {
    id: 'colegio',
    t: 'Un colegio',
    ejemplo: 'Sin clases, sin agua, en mudanza',
    icono: 'colegio',
    pregunta: 'Qué colegios',
    pista: 'Escribe el código del colegio y pulsa Enter',
    dato: 'Colegio',
    uno: 'en el colegio ',
    varios: 'en los colegios ',
  },
];

export const alcanceDe = (id: Alcance): DefAlcance => ALCANCES.find((a) => a.id === id) ?? ALCANCES[0];
