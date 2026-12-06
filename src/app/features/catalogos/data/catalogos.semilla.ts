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
  {
    id: 'grado',
    nombre: 'Grados académicos',
    singular: 'grado académico',
    articulo: 'el',
    donde: 'los datos del usuario',
    icono: 'documento',
  },
];

export const CATALOGOS_SEMILLA: Record<TipoCatalogo, [string, string][]> = {
  modalidad: [
    ['presencial', 'Presencial'],
    ['teletrabajo', 'Teletrabajo'],
    ['virtual', 'Virtual'],
    ['mixta', 'Mixta (presencial y teletrabajo)'],
  ],
  grado: [
    ['secundaria', 'Secundaria completa'],
    ['tecnico', 'Técnico'],
    ['bachiller', 'Bachiller'],
    ['titulado', 'Título profesional'],
    ['maestria', 'Maestría'],
    ['doctorado', 'Doctorado'],
  ],
};
