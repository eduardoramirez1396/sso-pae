import { DefCatalogo, TipoCatalogo } from '../models/catalogo.model';

export const CATALOGOS: DefCatalogo[] = [
  {
    id: 'modalidad',
    nombre: 'Modalidades de trabajo',
    singular: 'modalidad',
    articulo: 'la',
    donde: 'la cuenta del usuario',
    icono: 'monitor',
  },
];

export const CATALOGOS_SEMILLA: Record<TipoCatalogo, [string, string][]> = {
  modalidad: [
    ['presencial', 'Presencial'],
    ['teletrabajo', 'Teletrabajo'],
    ['virtual', 'Virtual'],
    ['mixta', 'Mixta (presencial y teletrabajo)'],
  ],
};
