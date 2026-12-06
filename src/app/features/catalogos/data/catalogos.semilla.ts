import { TIPOS_DOCUMENTO } from '@features/usuarios/data/persona.data';
import { DefCatalogo, TipoCatalogo } from '../models/catalogo.model';

export const CATALOGOS: DefCatalogo[] = [
  {
    id: 'documento',
    nombre: 'Tipos de documento',
    singular: 'tipo de documento',
    articulo: 'el',
    donde: 'los datos personales del usuario',
    icono: 'credencial',
  },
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
  documento: TIPOS_DOCUMENTO.map((t) => [t.id, t.nombre]),
  modalidad: [
    ['presencial', 'Presencial'],
    ['teletrabajo', 'Teletrabajo'],
    ['virtual', 'Virtual'],
    ['mixta', 'Mixta (presencial y teletrabajo)'],
  ],
};
